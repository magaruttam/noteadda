from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field, computed_field, model_validator

from app.modules.chat.models import ConversationType, MemberRole, MessageType
from app.storage.service import storage_service


class PrivateConversationCreate(BaseModel):
    recipient_id: int = Field(gt=0, description="User ID of the other participant")


class GroupConversationCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255, description="Group chat title")
    member_ids: list[int] = Field(
        default_factory=list,
        description="Initial member user IDs (creator is added automatically as admin)",
    )


class ConversationMembersAdd(BaseModel):
    user_ids: list[int] = Field(min_length=1, description="User IDs to add to the group")


class MessageCreate(BaseModel):
    content: str | None = Field(default=None, max_length=10000)
    message_type: MessageType = Field(default=MessageType.TEXT)
    attachment_url: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def validate_message_payload(self) -> "MessageCreate":
        cleaned_content = (self.content or "").strip()
        cleaned_attachment = (self.attachment_url or "").strip()

        if not cleaned_content and not cleaned_attachment:
            raise ValueError("Either content or attachment_url must be provided")

        if self.message_type == MessageType.TEXT and not cleaned_content:
            raise ValueError("Text messages must include non-empty content")

        self.content = cleaned_content if cleaned_content else None
        self.attachment_url = cleaned_attachment if cleaned_attachment else None
        return self


class ChatUserSummary(BaseModel):
    id: int
    username: str
    full_name: str | None = None
    profile_image_key: str | None = None
    is_online: bool = False

    @computed_field
    @property
    def profile_image_url(self) -> str | None:
        if not self.profile_image_key:
            return None
        return storage_service.get_public_url(self.profile_image_key)

    model_config = ConfigDict(from_attributes=True)


class ConversationMemberResponse(BaseModel):
    id: int
    conversation_id: int
    user_id: int
    role: MemberRole
    joined_at: datetime
    last_read_at: datetime | None = None
    user: ChatUserSummary

    model_config = ConfigDict(from_attributes=True)


class MessageResponse(BaseModel):
    id: int
    conversation_id: int
    sender_id: int
    content: str | None = None
    message_type: MessageType
    attachment_url: str | None = None
    created_at: datetime
    updated_at: datetime | None = None
    deleted_at: datetime | None = None
    sender: ChatUserSummary | None = None

    model_config = ConfigDict(from_attributes=True)


class ConversationResponse(BaseModel):
    id: int
    title: str | None = None
    type: ConversationType
    last_message_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
    unread_count: int = 0
    last_message: MessageResponse | None = None
    members: list[ConversationMemberResponse] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class PaginatedMessagesResponse(BaseModel):
    items: list[MessageResponse]
    total: int
    limit: int
    offset: int
    has_more: bool
