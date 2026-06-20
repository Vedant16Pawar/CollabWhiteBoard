import uuid
from datetime import datetime, timezone

from sqlalchemy import Column, String, DateTime, ForeignKey, JSON

from src.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _uuid() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id: str = Column(String, primary_key=True, default=_uuid)
    username: str = Column(String, unique=True, index=True, nullable=False)
    password_hash: str = Column(String, nullable=False)
    created_at: datetime = Column(DateTime, default=_utcnow)


class Board(Base):
    __tablename__ = "boards"

    id: str = Column(String, primary_key=True, default=_uuid)
    name: str = Column(String, nullable=False)
    owner_id: str = Column(String, ForeignKey("users.id"), nullable=False)
    created_at: datetime = Column(DateTime, default=_utcnow)
    updated_at: datetime = Column(DateTime, default=_utcnow, onupdate=_utcnow)


class BoardShape(Base):
    __tablename__ = "board_shapes"

    id: str = Column(String, primary_key=True)
    board_id: str = Column(
        String,
        ForeignKey("boards.id", ondelete="CASCADE"),
        primary_key=True,
        nullable=False,
        index=True,
    )
    shape_data: dict = Column(JSON, nullable=False)
    created_at: datetime = Column(DateTime, default=_utcnow)
    updated_at: datetime = Column(DateTime, default=_utcnow, onupdate=_utcnow)
