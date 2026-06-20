import json
import logging
import asyncio
from datetime import datetime, timezone
from typing import Dict, Set, Optional

from fastapi import WebSocket, WebSocketDisconnect
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from src.redis_manager import RedisPubSubManager
from src.schemas import WebSocketEvent
from src.database import async_session
from src.models import BoardShape

logger = logging.getLogger("collab")


class ConnectionManager:
    def __init__(self, pubsub_manager: RedisPubSubManager):
        self.pubsub_manager = pubsub_manager
        # Map room_id -> set of active WebSockets
        self.active_connections: Dict[str, Set[WebSocket]] = {}
        # Map room_id -> asyncio.Task running Redis subscription
        self.redis_tasks: Dict[str, asyncio.Task] = {}

    async def connect(self, websocket: WebSocket, room_id: str):
        await websocket.accept()
        if room_id not in self.active_connections:
            self.active_connections[room_id] = set()
        self.active_connections[room_id].add(websocket)
        logger.info(f"Client connected to room {room_id}. Total local clients: {len(self.active_connections[room_id])}")

        # Send persisted shapes so the new client sees existing board state
        await self.send_initial_state(websocket, room_id)

        # Start Redis listener task if Redis is active and no listener is running for this room
        if self.pubsub_manager.is_connected and room_id not in self.redis_tasks:
            task = asyncio.create_task(self.listen_to_room_redis(room_id))
            self.redis_tasks[room_id] = task
            logger.info(f"Started Redis listener task for room {room_id}")

    async def disconnect(self, websocket: WebSocket, room_id: str):
        if room_id in self.active_connections:
            self.active_connections[room_id].remove(websocket)
            logger.info(f"Client disconnected from room {room_id}. Remaining local clients: {len(self.active_connections[room_id])}")
            if not self.active_connections[room_id]:
                del self.active_connections[room_id]
                # Clean up Redis listener if no local clients remain in this room
                if room_id in self.redis_tasks:
                    task = self.redis_tasks[room_id]
                    task.cancel()
                    del self.redis_tasks[room_id]
                    logger.info(f"Stopped Redis listener task for room {room_id}")

    async def broadcast_local(self, room_id: str, message: str, exclude: Optional[WebSocket] = None):
        if room_id in self.active_connections:
            send_tasks = []
            for connection in self.active_connections[room_id]:
                if connection != exclude:
                    send_tasks.append(connection.send_text(message))
            if send_tasks:
                await asyncio.gather(*send_tasks, return_exceptions=True)

    async def handle_message(self, room_id: str, client_msg: str, sender_ws: WebSocket):
        try:
            data = json.loads(client_msg)
            # Validate payload using Pydantic schema
            event = WebSocketEvent(**data)
            validated_msg = event.model_dump_json(by_alias=True)

            if self.pubsub_manager.is_connected:
                # Publish to Redis channel to sync across all instances
                await self.pubsub_manager.publish(room_id, validated_msg)
            else:
                # Fallback: broadcast directly to other local clients
                await self.broadcast_local(room_id, validated_msg, exclude=sender_ws)

            # Persist shape mutations to the database in the background
            event_type = event.event
            if event_type == "SHAPE_ADD":
                asyncio.create_task(self.save_shape(room_id, event.payload, event.payload.get("id")))
            elif event_type == "SHAPE_MOVE":
                asyncio.create_task(self.update_shape_db(room_id, event.payload, event.payload.get("id")))
            elif event_type == "SHAPE_DELETE":
                shape_id = event.payload.get("id")
                if shape_id:
                    asyncio.create_task(self.delete_shape_db(room_id, shape_id))
        except Exception as e:
            logger.warning(f"Error handling message in room {room_id}: {e}. Msg snippet: {client_msg[:100]}")

    # ---- Persistence helpers ----

    async def save_shape(self, board_id: str, shape_data: dict, shape_id: Optional[str]) -> None:
        """Upsert a shape into the database."""
        if not shape_id:
            logger.warning(f"save_shape called without shape_id for board {board_id}")
            return
        try:
            async with async_session() as session:
                result = await session.execute(
                    select(BoardShape).where(BoardShape.id == shape_id, BoardShape.board_id == board_id)
                )
                existing = result.scalar_one_or_none()
                if existing:
                    existing.shape_data = shape_data
                    existing.updated_at = datetime.now(timezone.utc)
                else:
                    new_shape = BoardShape(id=shape_id, board_id=board_id, shape_data=shape_data)
                    session.add(new_shape)
                await session.commit()
        except IntegrityError:
            logger.debug(f"Skipping shape save for anonymous room {board_id}")
        except Exception as e:
            logger.error(f"Failed to save shape {shape_id} in board {board_id}: {e}")

    async def update_shape_db(self, board_id: str, payload: dict, shape_id: Optional[str]) -> None:
        """Update an existing shape's data in the database with changes."""
        if not shape_id:
            logger.warning(f"update_shape_db called without shape_id for board {board_id}")
            return
        changes = payload.get("changes", {})
        try:
            async with async_session() as session:
                result = await session.execute(
                    select(BoardShape).where(BoardShape.id == shape_id, BoardShape.board_id == board_id)
                )
                existing = result.scalar_one_or_none()
                if existing:
                    # Merge changes into shape_data
                    updated_data = dict(existing.shape_data)
                    for key, val in changes.items():
                        if key == "attrs":
                            existing_attrs = dict(updated_data.get("attrs", {}))
                            if isinstance(val, dict):
                                existing_attrs.update(val)
                            updated_data["attrs"] = existing_attrs
                        else:
                            updated_data[key] = val
                    existing.shape_data = updated_data
                    existing.updated_at = datetime.now(timezone.utc)
                    await session.commit()
                else:
                    logger.debug(f"Shape {shape_id} not found in board {board_id} for update")
        except IntegrityError:
            logger.debug(f"Skipping shape update for anonymous room {board_id}")
        except Exception as e:
            logger.error(f"Failed to update shape {shape_id} in board {board_id}: {e}")

    async def delete_shape_db(self, board_id: str, shape_id: str) -> None:
        """Delete a shape from the database."""
        try:
            async with async_session() as session:
                result = await session.execute(
                    select(BoardShape).where(BoardShape.id == shape_id, BoardShape.board_id == board_id)
                )
                shape = result.scalar_one_or_none()
                if shape:
                    await session.delete(shape)
                    await session.commit()
        except IntegrityError:
            logger.debug(f"Skipping shape delete for anonymous room {board_id}")
        except Exception as e:
            logger.error(f"Failed to delete shape {shape_id} from board {board_id}: {e}")

    async def send_initial_state(self, websocket: WebSocket, room_id: str) -> None:
        """Load all shapes from the DB and send a BOARD_STATE event to the new client."""
        try:
            async with async_session() as session:
                result = await session.execute(
                    select(BoardShape).where(BoardShape.board_id == room_id)
                )
                shapes = result.scalars().all()

            if shapes:
                state_event = {
                    "event": "BOARD_STATE",
                    "roomId": room_id,
                    "userId": "server",
                    "payload": {"shapes": [s.shape_data for s in shapes]},
                }
                await websocket.send_text(json.dumps(state_event))
                logger.info(f"Sent initial state ({len(shapes)} shapes) to client in room {room_id}")
        except Exception as e:
            logger.error(f"Failed to send initial state for room {room_id}: {e}")

    async def listen_to_room_redis(self, room_id: str):
        pubsub = await self.pubsub_manager.get_pubsub()
        if not pubsub:
            logger.warning(f"Redis pubsub unavailable for room {room_id}")
            return
        try:
            await pubsub.subscribe(room_id)
            async for message in pubsub.listen():
                if message["type"] == "message":
                    data = message["data"]
                    # Forward Redis message to all local room connections
                    await self.broadcast_local(room_id, data)
        except asyncio.CancelledError:
            logger.info(f"Redis subscription cancelled for room {room_id}")
        except Exception as e:
            logger.error(f"Error in Redis listener loop for room {room_id}: {e}")
            # Mark disconnected so future messages fallback locally
            self.pubsub_manager.is_connected = False
            self.pubsub_manager.redis = None
        finally:
            try:
                await pubsub.unsubscribe(room_id)
            except Exception:
                pass
