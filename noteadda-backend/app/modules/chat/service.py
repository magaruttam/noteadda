from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.chat.models import (
    Conversation,
    ConversationMember,
    ConversationType,
    MemberRole,
    Message,
)
from app.modules.chat.repository import chat_repository
from app.modules.chat.schemas import (
    ChatUserSummary,
    ConversationMemberResponse,
    ConversationMembersAdd,
    ConversationResponse,
    GroupConversationCreate,
    MessageCreate,
    MessageResponse,
    PaginatedMessagesResponse,
    PrivateConversationCreate,
)
from app.modules.chat.ws_manager import ws_manager
from app.modules.users.models import User


class ChatService:
    """Business logic for private chats, group chats, and messaging."""

    @staticmethod
    def build_direct_key(user1_id: int, user2_id: int) -> str:
        low, high = (user1_id, user2_id) if user1_id < user2_id else (user2_id, user1_id)
        return f"{low}:{high}"

    def _serialize_user(self, user: User) -> ChatUserSummary:
        return ChatUserSummary(
            id=user.id,
            username=user.username,
            full_name=user.full_name,
            profile_image_key=user.profile_image_key,
            is_online=ws_manager.is_user_online(user.id),
        )

    async def search_users_for_chat(
        self,
        db: AsyncSession,
        current_user: User,
        query: str = "",
        limit: int = 15,
    ) -> list[ChatUserSummary]:
        users = await chat_repository.search_users(
            db,
            current_user_id=current_user.id,
            query=query,
            limit=limit,
        )
        return [self._serialize_user(u) for u in users]

    def serialize_message(self, message: Message) -> MessageResponse:
        sender_summary = self._serialize_user(message.sender) if message.sender else None
        return MessageResponse(
            id=message.id,
            conversation_id=message.conversation_id,
            sender_id=message.sender_id,
            content=message.content,
            message_type=message.message_type,
            attachment_url=message.attachment_url,
            created_at=message.created_at,
            updated_at=message.updated_at,
            deleted_at=message.deleted_at,
            sender=sender_summary,
        )

    async def serialize_conversation(
        self,
        db: AsyncSession,
        conversation: Conversation,
        current_user_id: int,
    ) -> ConversationResponse:
        current_member: ConversationMember | None = None
        member_responses: list[ConversationMemberResponse] = []

        for m in conversation.members:
            if m.user_id == current_user_id:
                current_member = m
            member_responses.append(
                ConversationMemberResponse(
                    id=m.id,
                    conversation_id=m.conversation_id,
                    user_id=m.user_id,
                    role=m.role,
                    joined_at=m.joined_at,
                    last_read_at=m.last_read_at,
                    user=self._serialize_user(m.user),
                )
            )

        last_msg = await chat_repository.get_last_message(db, conversation.id)
        unread_count = await chat_repository.count_unread_messages(
            db,
            conversation.id,
            current_user_id,
            current_member.last_read_at if current_member else None,
        )

        return ConversationResponse(
            id=conversation.id,
            title=conversation.title,
            type=conversation.type,
            last_message_at=conversation.last_message_at,
            created_at=conversation.created_at,
            updated_at=conversation.updated_at,
            unread_count=unread_count,
            last_message=self.serialize_message(last_msg) if last_msg else None,
            members=member_responses,
        )

    async def _validate_users_exist(
        self,
        db: AsyncSession,
        user_ids: set[int],
    ) -> None:
        if not user_ids:
            return
        stmt = select(User.id).where(User.id.in_(user_ids), User.is_active.is_(True))
        result = await db.execute(stmt)
        found_ids = set(result.scalars().all())
        missing = user_ids - found_ids
        if missing:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"User(s) not found or inactive: {sorted(missing)}",
            )

    async def ensure_membership(
        self,
        db: AsyncSession,
        conversation_id: int,
        user_id: int,
    ) -> ConversationMember:
        member = await chat_repository.get_member(db, conversation_id, user_id)
        if not member:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not a member of this conversation",
            )
        return member

    async def get_or_create_private_conversation(
        self,
        db: AsyncSession,
        current_user: User,
        payload: PrivateConversationCreate,
    ) -> ConversationResponse:
        if payload.recipient_id == current_user.id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot create a private conversation with yourself",
            )

        await self._validate_users_exist(db, {payload.recipient_id})

        direct_key = self.build_direct_key(current_user.id, payload.recipient_id)
        existing = await chat_repository.find_existing_private_conversation(
            db,
            current_user.id,
            payload.recipient_id,
            direct_key,
        )
        if existing:
            return await self.serialize_conversation(db, existing, current_user.id)

        conversation = await chat_repository.create_conversation(
            db,
            conv_type=ConversationType.PRIVATE,
            title=None,
            direct_key=direct_key,
            member_roles=[
                (current_user.id, MemberRole.MEMBER),
                (payload.recipient_id, MemberRole.MEMBER),
            ],
        )
        return await self.serialize_conversation(db, conversation, current_user.id)

    async def create_group_conversation(
        self,
        db: AsyncSession,
        current_user: User,
        payload: GroupConversationCreate,
    ) -> ConversationResponse:
        other_member_ids = {uid for uid in payload.member_ids if uid != current_user.id}
        await self._validate_users_exist(db, other_member_ids)

        member_roles: list[tuple[int, MemberRole]] = [
            (current_user.id, MemberRole.ADMIN),
            *((uid, MemberRole.MEMBER) for uid in sorted(other_member_ids)),
        ]

        conversation = await chat_repository.create_conversation(
            db,
            conv_type=ConversationType.GROUP,
            title=payload.title.strip(),
            direct_key=None,
            member_roles=member_roles,
        )
        return await self.serialize_conversation(db, conversation, current_user.id)

    async def list_my_conversations(
        self,
        db: AsyncSession,
        current_user: User,
    ) -> list[ConversationResponse]:
        conversations = await chat_repository.list_user_conversations(db, current_user.id)
        responses: list[ConversationResponse] = []
        for conv in conversations:
            responses.append(
                await self.serialize_conversation(db, conv, current_user.id)
            )
        return responses

    async def get_conversation_detail(
        self,
        db: AsyncSession,
        conversation_id: int,
        current_user: User,
    ) -> ConversationResponse:
        conversation = await chat_repository.get_conversation_by_id(db, conversation_id)
        if not conversation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Conversation not found",
            )
        await self.ensure_membership(db, conversation_id, current_user.id)
        return await self.serialize_conversation(db, conversation, current_user.id)

    async def add_group_members(
        self,
        db: AsyncSession,
        conversation_id: int,
        current_user: User,
        payload: ConversationMembersAdd,
    ) -> ConversationResponse:
        conversation = await chat_repository.get_conversation_by_id(db, conversation_id)
        if not conversation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Conversation not found",
            )
        if conversation.type != ConversationType.GROUP:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Members can only be added to group conversations",
            )

        await self.ensure_membership(db, conversation_id, current_user.id)
        target_ids = {uid for uid in payload.user_ids if uid > 0}
        await self._validate_users_exist(db, target_ids)

        await chat_repository.add_members(db, conversation_id, sorted(target_ids))
        updated = await chat_repository.get_conversation_by_id(db, conversation_id)
        assert updated is not None
        return await self.serialize_conversation(db, updated, current_user.id)

    async def get_messages(
        self,
        db: AsyncSession,
        conversation_id: int,
        current_user: User,
        *,
        limit: int = 50,
        offset: int = 0,
    ) -> PaginatedMessagesResponse:
        conversation = await chat_repository.get_conversation_by_id(db, conversation_id)
        if not conversation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Conversation not found",
            )
        await self.ensure_membership(db, conversation_id, current_user.id)

        messages, total = await chat_repository.list_messages(
            db,
            conversation_id,
            limit=limit,
            offset=offset,
        )
        items = [self.serialize_message(m) for m in messages]
        return PaginatedMessagesResponse(
            items=items,
            total=total,
            limit=limit,
            offset=offset,
            has_more=(offset + len(items)) < total,
        )

    async def send_message(
        self,
        db: AsyncSession,
        conversation_id: int,
        sender: User,
        payload: MessageCreate,
    ) -> tuple[MessageResponse, list[int]]:
        conversation = await chat_repository.get_conversation_by_id(db, conversation_id)
        if not conversation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Conversation not found",
            )
        await self.ensure_membership(db, conversation_id, sender.id)

        message = await chat_repository.create_message(
            db,
            conversation_id=conversation_id,
            sender_id=sender.id,
            content=payload.content,
            message_type=payload.message_type,
            attachment_url=payload.attachment_url,
        )
        member_ids = [m.user_id for m in conversation.members]
        return self.serialize_message(message), member_ids

    async def mark_read(
        self,
        db: AsyncSession,
        conversation_id: int,
        current_user: User,
    ) -> tuple[str, list[int]]:
        conversation = await chat_repository.get_conversation_by_id(db, conversation_id)
        if not conversation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Conversation not found",
            )
        await self.ensure_membership(db, conversation_id, current_user.id)
        read_at = await chat_repository.mark_conversation_read(
            db,
            conversation_id,
            current_user.id,
        )
        member_ids = [m.user_id for m in conversation.members]
        return (read_at.isoformat() if read_at else ""), member_ids


chat_service = ChatService()
