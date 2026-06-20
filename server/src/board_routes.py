import uuid as _uuid

from fastapi import APIRouter, Body, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.auth import get_current_user
from src.database import get_db
from src.models import Board, BoardShape
from src.schemas import BoardCreate, BoardResponse, BoardDetailResponse

router = APIRouter(prefix="/api/boards", tags=["boards"])


@router.post("", response_model=BoardResponse, status_code=status.HTTP_201_CREATED)
async def create_board(
    body: BoardCreate,
    current_user: dict = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> BoardResponse:
    """Create a new board owned by the current user."""
    board = Board(name=body.name, owner_id=current_user["id"])
    db.add(board)
    await db.commit()
    await db.refresh(board)
    return BoardResponse(
        id=board.id,
        name=board.name,
        owner_id=board.owner_id,
        created_at=board.created_at,
        updated_at=board.updated_at,
    )


@router.get("", response_model=list[BoardResponse])
async def list_boards(
    current_user: dict = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[BoardResponse]:
    """List all boards owned by the current user."""
    result = await db.execute(
        select(Board).where(Board.owner_id == current_user["id"]).order_by(Board.updated_at.desc())
    )
    boards = result.scalars().all()
    return [
        BoardResponse(
            id=b.id, name=b.name, owner_id=b.owner_id,
            created_at=b.created_at, updated_at=b.updated_at,
        )
        for b in boards
    ]


@router.get("/{board_id}", response_model=BoardDetailResponse)
async def get_board(
    board_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> BoardDetailResponse:
    """Get a board with all its shapes."""
    result = await db.execute(select(Board).where(Board.id == board_id))
    board = result.scalar_one_or_none()
    if board is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Board not found")

    shapes_result = await db.execute(
        select(BoardShape).where(BoardShape.board_id == board_id)
    )
    shapes = shapes_result.scalars().all()

    return BoardDetailResponse(
        id=board.id,
        name=board.name,
        owner_id=board.owner_id,
        created_at=board.created_at,
        updated_at=board.updated_at,
        shapes=[s.shape_data for s in shapes],
    )


@router.put("/{board_id}/shapes")
async def save_board_shapes(
    board_id: str,
    shapes: list[dict] = Body(...),
    current_user: dict = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Bulk-replace all shapes for a board. Used by the Save button."""
    result = await db.execute(select(Board).where(Board.id == board_id))
    board = result.scalar_one_or_none()
    if board is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Board not found")

    # Delete existing shapes
    existing = await db.execute(select(BoardShape).where(BoardShape.board_id == board_id))
    for shape in existing.scalars().all():
        await db.delete(shape)

    # Insert new shapes
    for shape_data in shapes:
        shape_id = shape_data.get("id", str(_uuid.uuid4()))
        new_shape = BoardShape(id=shape_id, board_id=board_id, shape_data=shape_data)
        db.add(new_shape)

    await db.commit()
    return {"saved": len(shapes)}


@router.patch("/{board_id}", response_model=BoardResponse)
async def rename_board(
    board_id: str,
    body: BoardCreate,
    current_user: dict = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> BoardResponse:
    """Rename a board."""
    result = await db.execute(select(Board).where(Board.id == board_id))
    board = result.scalar_one_or_none()
    if board is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Board not found")
    if board.owner_id != current_user["id"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the owner can rename this board")

    board.name = body.name
    await db.commit()
    await db.refresh(board)
    return BoardResponse(
        id=board.id, name=board.name, owner_id=board.owner_id,
        created_at=board.created_at, updated_at=board.updated_at,
    )


@router.delete("/{board_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_board(
    board_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    """Delete a board (owner only)."""
    result = await db.execute(select(Board).where(Board.id == board_id))
    board = result.scalar_one_or_none()
    if board is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Board not found")
    if board.owner_id != current_user["id"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the owner can delete this board")

    # Delete associated shapes first, then the board
    shapes_result = await db.execute(select(BoardShape).where(BoardShape.board_id == board_id))
    for shape in shapes_result.scalars().all():
        await db.delete(shape)
    await db.delete(board)
    await db.commit()
