import logging
import json
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Query
from fastapi.middleware.cors import CORSMiddleware

from src import config
from src.redis_manager import RedisPubSubManager
from src.websocket import ConnectionManager
from src.database import init_db
from src.auth import get_ws_user
from src.auth_routes import router as auth_router
from src.board_routes import router as board_router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("collab")

pubsub_manager = RedisPubSubManager(config.REDIS_URL)
manager = ConnectionManager(pubsub_manager)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Initialise database, then connect to Redis Pub/Sub
    await init_db()
    logger.info("Database initialised.")
    await pubsub_manager.connect()
    yield
    # Shutdown: No resources to explicitly release


app = FastAPI(title="CollabWhiteBoard Sync Backend", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routers
app.include_router(auth_router)
app.include_router(board_router)


@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "redis_connected": pubsub_manager.is_connected
    }


@app.websocket("/ws/{room_id}")
async def websocket_endpoint(
    websocket: WebSocket,
    room_id: str,
    token: Optional[str] = Query(default=None),
    userId: Optional[str] = Query(default=None),
):
    # Resolve user identity: prefer JWT token, fall back to userId query param
    if token:
        ws_user = get_ws_user(token)
        user_id = ws_user["id"] if ws_user else (userId or "anonymous")
    else:
        user_id = userId or "anonymous"

    await manager.connect(websocket, room_id)
    try:
        while True:
            data = await websocket.receive_text()
            await manager.handle_message(room_id, data, websocket)
    except WebSocketDisconnect:
        await manager.disconnect(websocket, room_id)
        # Broadcast client disconnection so others remove their cursor instantly
        disconnect_event = {
            "event": "CURSOR_REMOVE",
            "roomId": room_id,
            "userId": user_id,
            "payload": {}
        }
        msg_str = json.dumps(disconnect_event)
        if pubsub_manager.is_connected:
            await pubsub_manager.publish(room_id, msg_str)
        else:
            await manager.broadcast_local(room_id, msg_str)
