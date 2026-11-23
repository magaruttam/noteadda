from datetime import datetime, timezone
from sqlalchemy import and_, desc, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.modules.chat.models import (
    Conversation,
    ConversationMember,
    ConversationType,
    MemberRole,
    Message,
    MessageType,
)
from app.modules.users.models import User


class ChatRepository:
    """Data access layer for conversations, members, and messages."""

    async def search_users(
        self,
        db: AsyncSession,
        *,
        current_user_id: int,
        query: str = "",
        limit: int = 15,
    ) -> list[User]:
        conditions = [
            User.id != current_user_id,
            User.is_active.is_(True),
        ]
        cleaned = query.strip()
        if not cleaned:
            return []
        pattern = f"%{cleaned}%"
        conditions.append(
            or_(
                User.username.ilike(pattern),
                User.full_name.ilike(pattern),
                User.email.ilike(pattern),
            )
        )

        stmt = (
            select(User)
            .where(*conditions)
            .order_by(User.full_name.asc(), User.username.asc())
            .limit(limit)
        )
        result = await db.execute(stmt)
        return list(result.scalars().all())

    async def get_conversation_by_id(
        self,
        db: AsyncSession,
        conversation_id: int,
    ) -> Conversation | None:
        stmt = (
            select(Conversation)
            .options(
                selectinload(Conversation.members).selectinload(ConversationMember.user)
            )
            .where(Conversation.id == conversation_id)
        )
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_private_by_direct_key(
        self,
        db: AsyncSession,
        direct_key: str,
    ) -> Conversation | None:
        stmt = (
            select(Conversation)
            .options(
                selectinload(Conversation.members).selectinload(ConversationMember.user)
            )
            .where(
                Conversation.type == ConversationType.PRIVATE,
                Conversation.direct_key == direct_key,
            )
        )
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    async def find_existing_private_conversation(
        self,
        db: AsyncSession,
        user1_id: int,
        user2_id: int,
        direct_key: str,
    ) -> Conversation | None:
        # 1. Fast path via deterministic direct_key
        conv = await self.get_private_by_direct_key(db, direct_key)
        if conv:
            return conv

        # 2. Fallback membership intersection query if direct_key was not set
        m1 = ConversationMember.__table__.alias("m1")
        m2 = ConversationMember.__table__.alias("m2")
        stmt = (
            select(Conversation)
            .join(m1, and_(m1.c.conversation_id == Conversation.id, m1.c.user_id == user1_id))
            .join(m2, and_(m2.c.conversation_id == Conversation.id, m2.c.user_id == user2_id))
            .options(
                selectinload(Conversation.members).selectinload(ConversationMember.user)
            )
            .where(Conversation.type == ConversationType.PRIVATE)
            .limit(1)
        )
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_member(
        self,
        db: AsyncSession,
        conversation_id: int,
        user_id: int,
    ) -> ConversationMember | None:
        stmt = select(ConversationMember).where(
            ConversationMember.conversation_id == conversation_id,
            ConversationMember.user_id == user_id,
        )
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_member_user_ids(
        self,
        db: AsyncSession,
        conversation_id: int,
    ) -> list[int]:
        stmt = select(ConversationMember.user_id).where(
            ConversationMember.conversation_id == conversation_id
        )
        result = await db.execute(stmt)
        return list(result.scalars().all())

    async def create_conversation(
        self,
        db: AsyncSession,
        *,
        conv_type: ConversationType,
        title: str | None,
        direct_key: str | None,
        member_roles: list[tuple[int, MemberRole]],
    ) -> Conversation:
        now = datetime.now(timezone.utc)
        conversation = Conversation(
            title=title,
            type=conv_type,
            direct_key=direct_key,
        )
        db.add(conversation)
        await db.flush()

        for uid, role in member_roles:
            db.add(
                ConversationMember(
                    conversation_id=conversation.id,
                    user_id=uid,
                    role=role,
                    joined_at=now,
                    last_read_at=now,
                )
            )

        await db.flush()
        loaded = await self.get_conversation_by_id(db, conversation.id)
        assert loaded is not None
        return loaded

    async def add_members(
        self,
        db: AsyncSession,
        conversation_id: int,
        user_ids: list[int],
    ) -> list[ConversationMember]:
        existing_ids = set(await self.get_member_user_ids(db, conversation_id))
        now = datetime.now(timezone.utc)
        added: list[ConversationMember] = []

        for uid in set(user_ids):
            if uid in existing_ids:
                continue
            member = ConversationMember(
                conversation_id=conversation_id,
                user_id=uid,
                role=MemberRole.MEMBER,
                joined_at=now,
            )
            db.add(member)
            added.append(member)

        if added:
            await db.flush()
        return added

    async def list_user_conversations(
        self,
        db: AsyncSession,
        user_id: int,
    ) -> list[Conversation]:
        stmt = (
            select(Conversation)
            .join(
                ConversationMember,
                and_(
                    ConversationMember.conversation_id == Conversation.id,
                    ConversationMember.user_id == user_id,
                ),
            )
            .options(
                selectinload(Conversation.members).selectinload(ConversationMember.user)
            )
            .order_by(
                desc(func.coalesce(Conversation.last_message_at, Conversation.created_at)),
                desc(Conversation.id),
            )
        )
        result = await db.execute(stmt)
        return list(result.scalars().unique().all())

    async def get_last_message(
        self,
        db: AsyncSession,
        conversation_id: int,
    ) -> Message | None:
        stmt = (
            select(Message)
            .options(selectinload(Message.sender))
            .where(
                Message.conversation_id == conversation_id,
                Message.deleted_at.is_(None),
            )
            .order_by(desc(Message.created_at), desc(Message.id))
            .limit(1)
        )
        result = await db.execute(stmt)
        return result.scalar_one_or_none()

    async def count_unread_messages(
        self,
        db: AsyncSession,
        conversation_id: int,
        user_id: int,
        last_read_at: datetime | None,
    ) -> int:
        conditions = [
            Message.conversation_id == conversation_id,
            Message.sender_id != user_id,
            Message.deleted_at.is_(None),
        ]
        if last_read_at is not None:
            conditions.append(Message.created_at > last_read_at)

        stmt = select(func.count(Message.id)).where(*conditions)
        result = await db.execute(stmt)
        return int(result.scalar_one() or 0)

    async def create_message(
        self,
        db: AsyncSession,
        *,
        conversation_id: int,
        sender_id: int,
        content: str | None,
        message_type: MessageType,
        attachment_url: str | None = None,
    ) -> Message:
        now = datetime.now(timezone.utc)
        message = Message(
            conversation_id=conversation_id,
            sender_id=sender_id,
            content=content,
            message_type=message_type,
            attachment_url=attachment_url,
            created_at=now,
        )
        db.add(message)

        # Update conversation last_message_at and sender's last_read_at
        conv = await db.get(Conversation, conversation_id)
        if conv:
            conv.last_message_at = now

        member = await self.get_member(db, conversation_id, sender_id)
        if member:
            member.last_read_at = now

        await db.flush()

        stmt = (
            select(Message)
            .options(selectinload(Message.sender))
            .where(Message.id == message.id)
        )
        result = await db.execute(stmt)
        loaded = result.scalar_one()
        return loaded

    async def list_messages(
        self,
        db: AsyncSession,
        conversation_id: int,
        *,
        limit: int = 50,
        offset: int = 0,
    ) -> tuple[list[Message], int]:
        base_filter = and_(
            Message.conversation_id == conversation_id,
            Message.deleted_at.is_(None),
        )

        count_stmt = select(func.count(Message.id)).where(base_filter)
        total = int((await db.execute(count_stmt)).scalar_one() or 0)

        # Fetch the requested window (most recent messages if offset=0, or standard pagination)
        # Returned in chronological order (oldest -> newest within the page)
        sub_stmt = (
            select(Message)
            .options(selectinload(Message.sender))
            .where(base_filter)
            .order_by(desc(Message.created_at), desc(Message.id))
            .limit(limit)
            .offset(offset)
        )
        result = await db.execute(sub_stmt)
        items = list(result.scalars().all())
        items.reverse()
        return items, total

    async def mark_conversation_read(
        self,
        db: AsyncSession,
        conversation_id: int,
        user_id: int,
    ) -> datetime | None:
        member = await self.get_member(db, conversation_id, user_id)
        if not member:
            return None
        now = datetime.now(timezone.utc)
        member.last_read_at = now
        await db.flush()
        return now


chat_repository = ChatRepository()
