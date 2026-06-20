from datetime import datetime
from typing import Any, Dict, Literal

from pydantic import BaseModel, Field


class WebSocketEvent(BaseModel):
    event: Literal[
        "SHAPE_ADD", "SHAPE_MOVE", "SHAPE_DELETE",
        "CURSOR_MOVE", "CURSOR_REMOVE", "BOARD_STATE",
    ]
    roomId: str = Field(..., alias="roomId")
    userId: str = Field(..., alias="userId")
    payload: Dict[str, Any]

    class Config:
        populate_by_name = True


# ---------- Auth ----------

class AuthRequest(BaseModel):
    username: str
    password: str


class UserResponse(BaseModel):
    id: str
    username: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


# ---------- Boards ----------

class BoardCreate(BaseModel):
    name: str


class BoardResponse(BaseModel):
    id: str
    name: str
    owner_id: str
    created_at: datetime
    updated_at: datetime


class BoardDetailResponse(BoardResponse):
    shapes: list[dict]
