export type ConversationType = 'private' | 'group';
export type MemberRole = 'admin' | 'member';
export type MessageType = 'text' | 'image' | 'file';

export interface ChatUserApiSummary {
  id: number;
  username: string;
  full_name: string | null;
  profile_image_key: string | null;
  profile_image_url: string | null;
  is_online: boolean;
}

export interface ConversationMemberApiResponse {
  id: number;
  conversation_id: number;
  user_id: number;
  role: MemberRole;
  joined_at: string;
  last_read_at: string | null;
  user: ChatUserApiSummary;
}

export interface MessageApiResponse {
  id: number;
  conversation_id: number;
  sender_id: number;
  content: string | null;
  message_type: MessageType;
  attachment_url: string | null;
  created_at: string;
  updated_at: string | null;
  deleted_at: string | null;
  sender: ChatUserApiSummary | null;
}

export interface ConversationApiResponse {
  id: number;
  title: string | null;
  type: ConversationType;
  last_message_at: string | null;
  created_at: string;
  updated_at: string;
  unread_count: number;
  last_message: MessageApiResponse | null;
  members: ConversationMemberApiResponse[];
}

export interface PaginatedMessagesApiResponse {
  items: MessageApiResponse[];
  total: number;
  limit: number;
  offset: number;
  has_more: boolean;
}

export interface WebSocketEventPayload {
  event: 'connected' | 'new_message' | 'conversation_read' | 'pong' | 'error';
  data?: any;
  detail?: string;
}

export interface ChatAttachment {
  name: string;
  url: string;
  type: MessageType;
}

export interface ChatMessage {
  id: number;
  conversationId: number;
  senderId: number;
  sender: 'me' | 'them';
  senderName?: string;
  text: string;
  createdAt: string;
  timestamp: string;
  status: 'sent' | 'read';
  attachment?: ChatAttachment;
  dateGroup?: string;
}

export interface ChatConversation {
  id: number;
  type: ConversationType;
  participant: {
    id: number;
    name: string;
    username: string;
    avatarUrl?: string;
    avatarColor: string;
    online: boolean;
    lastSeen?: string;
  };
  otherLastReadAt: string | null;
  unreadCount: number;
  lastMessageTime: string;
  lastMessagePreview: string;
  lastMessageSender: 'me' | 'them' | null;
  messagesLoaded: boolean;
  messages: ChatMessage[];
}

const AVATAR_PALETTE = [
  'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300',
  'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
  'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300',
  'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
  'bg-cyan-100 text-cyan-700 dark:bg-cyan-500/20 dark:text-cyan-300',
  'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-500/20 dark:text-fuchsia-300',
];

export function getAvatarColor(id: number): string {
  return AVATAR_PALETTE[Math.abs(id) % AVATAR_PALETTE.length];
}

export function formatRelativeTime(isoDate: string | null): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';

  const diffSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSeconds < 45) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function formatMessageTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function formatDateGroupLabel(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Today';

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const msgDayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((todayStart - msgDayStart) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}
