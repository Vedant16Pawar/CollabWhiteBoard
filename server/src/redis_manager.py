import asyncio
import logging
from typing import Optional
import redis.asyncio as aioredis

logger = logging.getLogger("collab")

class RedisPubSubManager:
    def __init__(self, redis_url: str):
        self.redis_url = redis_url
        self.redis: Optional[aioredis.Redis] = None
        self.is_connected = False

    async def connect(self) -> bool:
        try:
            self.redis = aioredis.from_url(
                self.redis_url,
                decode_responses=True,
                health_check_interval=30,
                retry_on_timeout=True
            )
            await self.redis.ping()
            self.is_connected = True
            logger.info("Connected to Redis successfully.")
            return True
        except Exception as e:
            self.is_connected = False
            self.redis = None
            logger.warning(f"Redis connection failed: {e}. Falling back to local in-memory synchronization.")
            return False

    async def publish(self, room_id: str, message: str):
        if self.is_connected and self.redis:
            try:
                await self.redis.publish(room_id, message)
            except Exception as e:
                logger.error(f"Redis publish failed: {e}. Reverting to local fallback.")
                self.is_connected = False
                self.redis = None

    async def get_pubsub(self) -> Optional[aioredis.client.PubSub]:
        if self.is_connected and self.redis:
            try:
                return self.redis.pubsub()
            except Exception as e:
                logger.error(f"Failed to get Redis pubsub: {e}")
                self.is_connected = False
                self.redis = None
        return None
