import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../../core/services/auth.service';
import { ChatService } from '../../../../core/services/chat.service';
import { SiteHeaderComponent } from '../../../../shared/components/site-header/site-header';
import {
  ChatConversation,
  ChatMessage,
  ChatUserApiSummary,
  ConversationApiResponse,
  MessageApiResponse,
  WebSocketEventPayload,
  formatDateGroupLabel,
  formatMessageTime,
  formatRelativeTime,
  getAvatarColor,
} from '../../chat.models';
import { ChatComposerComponent } from '../../components/chat-composer/chat-composer';
import { ChatHeaderComponent } from '../../components/chat-header/chat-header';
import { ChatMessageListComponent } from '../../components/chat-message-list/chat-message-list';
import { ChatSidebarComponent } from '../../components/chat-sidebar/chat-sidebar';

@Component({
  selector: 'app-chat-page',
  standalone: true,
  imports: [
    RouterLink,
    HlmButtonImports,
    SiteHeaderComponent,
    ChatSidebarComponent,
    ChatHeaderComponent,
    ChatMessageListComponent,
    ChatComposerComponent,
  ],
  templateUrl: './chat-page.html',
})
export class ChatPageComponent implements OnInit, OnDestroy {
  readonly authService = inject(AuthService);
  private readonly chatService = inject(ChatService);
  private readonly route = inject(ActivatedRoute);

  readonly conversations = signal<ChatConversation[]>([]);
  readonly rawSearchedUsers = signal<ChatUserApiSummary[]>([]);
  readonly searchingUsers = signal<boolean>(false);
  readonly selectedConversationId = signal<number | null>(null);
  readonly searchQuery = signal<string>('');
  readonly activeFilter = signal<'all' | 'unread'>('all');
  readonly showThreadOnMobile = signal<boolean>(false);
  readonly loadingConversations = signal<boolean>(false);
  readonly loadingMessages = signal<boolean>(false);
  readonly errorMessage = signal<string>('');

  private wsSub?: Subscription;
  private routeSub?: Subscription;
  private searchSub?: Subscription;

  readonly currentUserId = computed(() => this.authService.userProfile().id ?? 0);

  readonly totalUnreadCount = computed(() =>
    this.conversations().reduce((sum, conv) => sum + conv.unreadCount, 0),
  );

  readonly filteredConversations = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const filter = this.activeFilter();

    return this.conversations().filter((conv) => {
      if (filter === 'unread' && conv.unreadCount === 0) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        conv.participant.name.toLowerCase().includes(query) ||
        conv.participant.username.toLowerCase().includes(query) ||
        conv.lastMessagePreview.toLowerCase().includes(query)
      );
    });
  });

  readonly searchedUsers = computed(() => {
    const query = this.searchQuery().trim();
    if (!query) {
      return [];
    }
    const existingPrivatePartnerIds = new Set(
      this.conversations()
        .filter((c) => c.type === 'private')
        .map((c) => c.participant.id),
    );

    return this.rawSearchedUsers().filter((u) => !existingPrivatePartnerIds.has(u.id));
  });

  readonly activeConversation = computed<ChatConversation | null>(() => {
    const id = this.selectedConversationId();
    if (id === null) return null;
    return this.conversations().find((c) => c.id === id) ?? null;
  });

  ngOnInit(): void {
    if (!this.authService.isAuthenticated()) {
      return;
    }

    if (!this.authService.userProfile().id) {
      this.authService.fetchCurrentUser().subscribe({
        next: () => this.initializeChat(),
        error: () => this.initializeChat(),
      });
    } else {
      this.initializeChat();
    }
  }

  ngOnDestroy(): void {
    this.wsSub?.unsubscribe();
    this.routeSub?.unsubscribe();
    this.searchSub?.unsubscribe();
    this.chatService.disconnectWebSocket();
  }

  onSearchQueryChange(query: string): void {
    this.searchQuery.set(query);
    this.fetchUsersForQuery(query);
  }

  selectConversation(conversationId: number): void {
    this.selectedConversationId.set(conversationId);
    this.showThreadOnMobile.set(true);

    const target = this.conversations().find((c) => c.id === conversationId);
    if (!target) return;

    if (!target.messagesLoaded) {
      this.loadMessagesForConversation(conversationId);
    }

    if (target.unreadCount > 0) {
      this.markAsRead(conversationId);
    }
  }

  startChatWithUser(userId: number): void {
    this.searchQuery.set('');
    this.rawSearchedUsers.set([]);
    this.openOrCreateDirectChat(userId);
  }

  backToList(): void {
    this.showThreadOnMobile.set(false);
  }

  onSendMessage(text: string): void {
    const active = this.activeConversation();
    if (!active) return;

    const sentViaWs = this.chatService.sendWsMessage(active.id, text, 'text');
    if (!sentViaWs) {
      this.chatService.sendMessageHttp(active.id, text, 'text').subscribe({
        next: (msgApi) => {
          this.appendIncomingOrOutgoingMessage(msgApi);
        },
        error: () => {
          this.errorMessage.set('Could not send message. Please try again.');
        },
      });
    }
  }

  private fetchUsersForQuery(query: string): void {
    this.searchSub?.unsubscribe();
    const trimmed = query.trim();

    if (!trimmed) {
      this.rawSearchedUsers.set([]);
      this.searchingUsers.set(false);
      return;
    }

    this.searchingUsers.set(true);
    this.searchSub = this.chatService.searchUsers(trimmed, 15).subscribe({
      next: (users) => {
        this.rawSearchedUsers.set(users);
        this.searchingUsers.set(false);
      },
      error: () => {
        this.searchingUsers.set(false);
      },
    });
  }

  private initializeChat(): void {
    this.chatService.connectWebSocket();
    this.wsSub = this.chatService.events$.subscribe((evt) => this.handleWebSocketEvent(evt));

    this.loadingConversations.set(true);
    this.chatService.listConversations().subscribe({
      next: (apiConversations) => {
        const mapped = apiConversations.map((c) => this.mapApiConversation(c));
        this.conversations.set(mapped);
        this.loadingConversations.set(false);

        this.routeSub = this.route.queryParamMap.subscribe((params) => {
          const targetUserId = Number(params.get('userId'));
          const myId = this.currentUserId();
          if (
            targetUserId &&
            Number.isInteger(targetUserId) &&
            targetUserId > 0 &&
            targetUserId !== myId
          ) {
            this.openOrCreateDirectChat(targetUserId);
          } else if (this.selectedConversationId() === null && this.conversations().length > 0) {
            this.selectConversation(this.conversations()[0].id);
          }
        });
      },
      error: () => {
        this.loadingConversations.set(false);
        this.errorMessage.set('Failed to load conversations.');
      },
    });
  }

  private openOrCreateDirectChat(recipientId: number): void {
    this.chatService.getOrCreatePrivateConversation(recipientId).subscribe({
      next: (apiConv) => {
        const mapped = this.mapApiConversation(apiConv);
        this.conversations.update((list) => {
          const exists = list.some((c) => c.id === mapped.id);
          if (exists) {
            return list.map((c) =>
              c.id === mapped.id
                ? { ...mapped, messages: c.messages, messagesLoaded: c.messagesLoaded }
                : c,
            );
          }
          return [mapped, ...list];
        });
        this.selectConversation(mapped.id);
      },
      error: () => {
        this.errorMessage.set('Could not start conversation with this user.');
      },
    });
  }

  private loadMessagesForConversation(conversationId: number): void {
    this.loadingMessages.set(true);
    this.chatService.getMessages(conversationId, 100, 0).subscribe({
      next: (res) => {
        const conv = this.conversations().find((c) => c.id === conversationId);
        const otherLastRead = conv?.otherLastReadAt ?? null;
        const uiMessages = this.mapApiMessagesWithDateGroups(res.items, otherLastRead);

        this.conversations.update((list) =>
          list.map((c) =>
            c.id === conversationId
              ? {
                  ...c,
                  messages: uiMessages,
                  messagesLoaded: true,
                }
              : c,
          ),
        );
        this.loadingMessages.set(false);
      },
      error: () => {
        this.loadingMessages.set(false);
      },
    });
  }

  private markAsRead(conversationId: number): void {
    this.conversations.update((list) =>
      list.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c)),
    );

    const sentWs = this.chatService.sendWsMarkRead(conversationId);
    if (!sentWs) {
      this.chatService.markConversationRead(conversationId).subscribe({ error: () => {} });
    }
  }

  private handleWebSocketEvent(payload: WebSocketEventPayload): void {
    if (payload.event === 'new_message' && payload.data) {
      const msgApi = payload.data as MessageApiResponse;
      this.appendIncomingOrOutgoingMessage(msgApi);
      return;
    }

    if (payload.event === 'conversation_read' && payload.data) {
      const { conversation_id, user_id, last_read_at } = payload.data as {
        conversation_id: number;
        user_id: number;
        last_read_at: string;
      };
      if (user_id === this.currentUserId()) return;

      const readTime = new Date(last_read_at).getTime();
      this.conversations.update((list) =>
        list.map((conv) => {
          if (conv.id !== conversation_id) return conv;
          return {
            ...conv,
            otherLastReadAt: last_read_at,
            messages: conv.messages.map((m) =>
              m.sender === 'me' && new Date(m.createdAt).getTime() <= readTime
                ? { ...m, status: 'read' }
                : m,
            ),
          };
        }),
      );
    }
  }

  private appendIncomingOrOutgoingMessage(msgApi: MessageApiResponse): void {
    const convId = msgApi.conversation_id;
    const isMe = msgApi.sender_id === this.currentUserId();
    const isCurrentlySelected = this.selectedConversationId() === convId;
    const existingConv = this.conversations().find((c) => c.id === convId);

    if (!existingConv) {
      this.chatService.getConversationDetail(convId).subscribe({
        next: (apiConv) => {
          const mapped = this.mapApiConversation(apiConv);
          this.conversations.update((list) => [mapped, ...list.filter((c) => c.id !== mapped.id)]);
        },
      });
      return;
    }

    if (existingConv.messages.some((m) => m.id === msgApi.id)) {
      return;
    }

    const msgGroupLabel = formatDateGroupLabel(msgApi.created_at);
    const hasSameDateGroup = existingConv.messages.some((m) => m.dateGroup === msgGroupLabel);

    const newUiMsg: ChatMessage = {
      id: msgApi.id,
      conversationId: msgApi.conversation_id,
      senderId: msgApi.sender_id,
      sender: isMe ? 'me' : 'them',
      senderName: msgApi.sender?.full_name || msgApi.sender?.username,
      text: msgApi.content ?? '',
      createdAt: msgApi.created_at,
      timestamp: formatMessageTime(msgApi.created_at),
      status: 'sent',
      ...(msgApi.attachment_url
        ? {
            attachment: {
              name: 'Attachment',
              url: msgApi.attachment_url,
              type: msgApi.message_type,
            },
          }
        : {}),
      ...(hasSameDateGroup ? {} : { dateGroup: msgGroupLabel }),
    };

    this.conversations.update((list) => {
      const updated = list.map((conv) => {
        if (conv.id !== convId) return conv;
        const nextUnread = isMe || isCurrentlySelected ? 0 : conv.unreadCount + 1;
        return {
          ...conv,
          lastMessageTime: formatRelativeTime(msgApi.created_at),
          lastMessagePreview:
            msgApi.content || (msgApi.attachment_url ? 'Sent an attachment' : ''),
          lastMessageSender: (isMe ? 'me' : 'them') as 'me' | 'them',
          unreadCount: nextUnread,
          messages: conv.messagesLoaded ? [...conv.messages, newUiMsg] : conv.messages,
        };
      });

      const target = updated.find((c) => c.id === convId);
      if (!target) return updated;
      return [target, ...updated.filter((c) => c.id !== convId)];
    });

    if (!isMe && isCurrentlySelected) {
      this.markAsRead(convId);
    }
  }

  private mapApiConversation(api: ConversationApiResponse): ChatConversation {
    const myId = this.currentUserId();
    const otherMember = api.members.find((m) => m.user_id !== myId) ?? api.members[0];
    const otherUser = otherMember?.user;

    const isGroup = api.type === 'group';
    const displayName = isGroup
      ? api.title || 'Group Chat'
      : otherUser?.full_name?.trim() ||
        otherUser?.username ||
        `User #${otherMember?.user_id ?? api.id}`;
    const username = isGroup ? `${api.members.length} members` : otherUser?.username || '';
    const participantId = isGroup ? api.id : (otherUser?.id ?? api.id);

    const lastMsg = api.last_message;
    const lastMessageSender: 'me' | 'them' | null = lastMsg
      ? lastMsg.sender_id === myId
        ? 'me'
        : 'them'
      : null;

    return {
      id: api.id,
      type: api.type,
      participant: {
        id: participantId,
        name: displayName,
        username,
        avatarUrl: otherUser?.profile_image_url ?? undefined,
        avatarColor: getAvatarColor(participantId),
        online: isGroup
          ? api.members.some((m) => m.user_id !== myId && m.user?.is_online)
          : Boolean(otherUser?.is_online),
      },
      otherLastReadAt: otherMember?.last_read_at ?? null,
      unreadCount: api.unread_count ?? 0,
      lastMessageTime: formatRelativeTime(api.last_message_at || api.created_at),
      lastMessagePreview:
        lastMsg?.content || (lastMsg?.attachment_url ? 'Sent an attachment' : ''),
      lastMessageSender,
      messagesLoaded: false,
      messages: [],
    };
  }

  private mapApiMessagesWithDateGroups(
    items: MessageApiResponse[],
    otherLastReadAt: string | null,
  ): ChatMessage[] {
    const myId = this.currentUserId();
    const otherReadMs = otherLastReadAt ? new Date(otherLastReadAt).getTime() : 0;
    let lastDateLabel = '';

    return items.map((m) => {
      const isMe = m.sender_id === myId;
      const dateLabel = formatDateGroupLabel(m.created_at);
      const showDateGroup = dateLabel !== lastDateLabel;
      if (showDateGroup) {
        lastDateLabel = dateLabel;
      }

      const createdMs = new Date(m.created_at).getTime();
      const isRead = isMe && otherReadMs > 0 && createdMs <= otherReadMs;

      return {
        id: m.id,
        conversationId: m.conversation_id,
        senderId: m.sender_id,
        sender: isMe ? 'me' : 'them',
        senderName: m.sender?.full_name || m.sender?.username,
        text: m.content ?? '',
        createdAt: m.created_at,
        timestamp: formatMessageTime(m.created_at),
        status: isRead ? 'read' : 'sent',
        ...(m.attachment_url
          ? {
              attachment: {
                name: 'Attachment',
                url: m.attachment_url,
                type: m.message_type,
              },
            }
          : {}),
        ...(showDateGroup ? { dateGroup: dateLabel } : {}),
      };
    });
  }
}
