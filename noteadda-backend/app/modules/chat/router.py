from typing import Any
from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    WebSocket,
    WebSocketDisconnect,
    status,
)
from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.dependencies import get_current_user
from app.core.security import decode_access_token
from app.database.session import async_session_maker, get_db
from app.modules.chat.models import MessageType
from app.modules.chat.schemas import (
    ChatUserSummary,
    ConversationMembersAdd,
    ConversationResponse,
    GroupConversationCreate,
    MessageCreate,
    MessageResponse,
    PaginatedMessagesResponse,
    PrivateConversationCreate,
)
from app.modules.chat.service import chat_service
from app.modules.chat.ws_manager import ws_manager
from app.modules.users.models import User
from app.modules.users.service import user_service

router = APIRouter()


def _is_allowed_ws_origin(websocket: WebSocket) -> bool:
    """Validate the WebSocket Origin header against allowed CORS origins (CSRF protection)."""
    origin = websocket.headers.get("origin")
    if not origin:
        return True
    return origin in settings.BACKEND_CORS_ORIGINS


async def _authenticate_websocket(websocket: WebSocket) -> User | None:
    """Extract and validate JWT from HttpOnly cookie or Authorization Bearer header."""
    if not _is_allowed_ws_origin(websocket):
        return None

    token = websocket.cookies.get(settings.ACCESS_TOKEN_COOKIE_NAME)
    if not token:
        auth_header = websocket.headers.get("authorization", "")
        if auth_header.lower().startswith("bearer "):
            token = auth_header.split(" ", 1)[1].strip()

    if not token:
        return None

    payload = decode_access_token(token)
    if not payload:
        return None

    sub = payload.get("sub")
    if not sub:
        return None

    try:
        user_id = int(sub)
    except ValueError:
        return None

    async with async_session_maker() as db:
        user = await user_service.get_by_id(db, user_id=user_id)
        if not user or not user.is_active:
            return None
        return user


@router.get(
    "/users",
    response_model=list[ChatUserSummary],
)
async def search_users_to_chat(
    q: str = Query(default="", max_length=100, description="Search by name, username, or email"),
    limit: int = Query(default=15, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ChatUserSummary]:
    """Search users by name or username to start a conversation."""
    return await chat_service.search_users_for_chat(
        db,
        current_user,
        query=q,
        limit=limit,
    )


@router.post(
    "/conversations/private",
    response_model=ConversationResponse,
    status_code=status.HTTP_200_OK,
)
async def create_or_get_private_conversation(
    payload: PrivateConversationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ConversationResponse:
    """Start a private conversation with another user, or return the existing one."""
    return await chat_service.get_or_create_private_conversation(db, current_user, payload)


@router.post(
    "/conversations/group",
    response_model=ConversationResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_group_conversation(
    payload: GroupConversationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ConversationResponse:
    """Create a new group conversation and add initial members."""
    return await chat_service.create_group_conversation(db, current_user, payload)


@router.get(
    "/conversations",
    response_model=list[ConversationResponse],
)
async def list_my_conversations(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ConversationResponse]:
    """List all conversations that the authenticated user participates in."""
    return await chat_service.list_my_conversations(db, current_user)


@router.get(
    "/conversations/{conversation_id}",
    response_model=ConversationResponse,
)
async def get_conversation_details(
    conversation_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ConversationResponse:
    """Get details and member list for a specific conversation."""
    return await chat_service.get_conversation_detail(db, conversation_id, current_user)


@router.post(
    "/conversations/{conversation_id}/members",
    response_model=ConversationResponse,
)
async def add_members_to_group(
    conversation_id: int,
    payload: ConversationMembersAdd,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ConversationResponse:
    """Add new members to an existing group conversation."""
    return await chat_service.add_group_members(
        db,
        conversation_id,
        current_user,
        payload,
    )


@router.get(
    "/conversations/{conversation_id}/messages",
    response_model=PaginatedMessagesResponse,
)
async def get_conversation_messages(
    conversation_id: int,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PaginatedMessagesResponse:
    """Get paginated message history for a conversation in chronological order."""
    return await chat_service.get_messages(
        db,
        conversation_id,
        current_user,
        limit=limit,
        offset=offset,
    )


@router.post(
    "/conversations/{conversation_id}/messages",
    response_model=MessageResponse,
    status_code=status.HTTP_201_CREATED,
)
async def send_message_http(
    conversation_id: int,
    payload: MessageCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MessageResponse:
    """Send a message via HTTP, persist to database, and broadcast over WebSockets."""
    message_response, member_ids = await chat_service.send_message(
        db,
        conversation_id,
        current_user,
        payload,
    )
    await db.commit()

    await ws_manager.broadcast_to_users(
        member_ids,
        {
            "event": "new_message",
            "data": message_response.model_dump(mode="json"),
        },
    )
    return message_response


@router.patch(
    "/conversations/{conversation_id}/read",
    status_code=status.HTTP_200_OK,
)
async def mark_conversation_read(
    conversation_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, Any]:
    """Mark all messages in a conversation as read up to the current timestamp."""
    last_read_at, member_ids = await chat_service.mark_read(
        db,
        conversation_id,
        current_user,
    )
    await db.commit()

    event_payload = {
        "conversation_id": conversation_id,
        "user_id": current_user.id,
        "last_read_at": last_read_at,
    }
    await ws_manager.broadcast_to_users(
        member_ids,
        {
            "event": "conversation_read",
            "data": event_payload,
        },
    )
    return event_payload


@router.websocket("/ws")
async def chat_websocket_endpoint(websocket: WebSocket) -> None:
    """
    Real-time WebSocket endpoint for chat.
    Connect with `/api/v1/chat/ws` (authenticated via HttpOnly cookie or Authorization header).
    """
    user = await _authenticate_websocket(websocket)
    if not user:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    await ws_manager.connect(user.id, websocket)

    try:
        await websocket.send_json(
            {
                "event": "connected",
                "data": {
                    "user_id": user.id,
                    "username": user.username,
                },
            }
        )

        while True:
            raw_data = await websocket.receive_json()
            if not isinstance(raw_data, dict):
                await websocket.send_json(
                    {"event": "error", "detail": "Payload must be a JSON object"}
                )
                continue

            action = raw_data.get("action")

            if action == "ping":
                await websocket.send_json({"event": "pong"})
                continue

            if action == "send_message":
                conversation_id = raw_data.get("conversation_id")
                if not isinstance(conversation_id, int) or conversation_id <= 0:
                    await websocket.send_json(
                        {"event": "error", "detail": "Valid conversation_id is required"}
                    )
                    continue

                try:
                    msg_payload = MessageCreate(
                        content=raw_data.get("content"),
                        message_type=raw_data.get("message_type") or MessageType.TEXT,
                        attachment_url=raw_data.get("attachment_url"),
                    )
                except (ValidationError, ValueError) as exc:
                    await websocket.send_json(
                        {"event": "error", "detail": str(exc)}
                    )
                    continue

                async with async_session_maker() as db:
                    try:
                        message_response, member_ids = await chat_service.send_message(
                            db,
                            conversation_id,
                            user,
                            msg_payload,
                        )
                        await db.commit()
                    except HTTPException as exc:
                        await db.rollback()
                        await websocket.send_json(
                            {"event": "error", "detail": exc.detail}
                        )
                        continue
                    except Exception:
                        await db.rollback()
                        await websocket.send_json(
                            {"event": "error", "detail": "Failed to save message"}
                        )
                        continue

                await ws_manager.broadcast_to_users(
                    member_ids,
                    {
                        "event": "new_message",
                        "data": message_response.model_dump(mode="json"),
                    },
                )
                continue

            if action == "mark_read":
                conversation_id = raw_data.get("conversation_id")
                if not isinstance(conversation_id, int) or conversation_id <= 0:
                    await websocket.send_json(
                        {"event": "error", "detail": "Valid conversation_id is required"}
                    )
                    continue

                async with async_session_maker() as db:
                    try:
                        last_read_at, member_ids = await chat_service.mark_read(
                            db,
                            conversation_id,
                            user,
                        )
                        await db.commit()
                    except HTTPException as exc:
                        await db.rollback()
                        await websocket.send_json(
                            {"event": "error", "detail": exc.detail}
                        )
                        continue

                await ws_manager.broadcast_to_users(
                    member_ids,
                    {
                        "event": "conversation_read",
                        "data": {
                            "conversation_id": conversation_id,
                            "user_id": user.id,
                            "last_read_at": last_read_at,
                        },
                    },
                )
                continue

            await websocket.send_json(
                {
                    "event": "error",
                    "detail": f"Unsupported action '{action}'. Use 'send_message', 'mark_read', or 'ping'.",
                }
            )

    except WebSocketDisconnect:
        ws_manager.disconnect(user.id, websocket)
    except Exception:
        ws_manager.disconnect(user.id, websocket)
