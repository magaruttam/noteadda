import { Component, computed, signal } from '@angular/core';
import { SiteHeaderComponent } from '../../../../shared/components/site-header/site-header';
import { ChatConversation, ChatMessage, MOCK_CONVERSATIONS } from '../../chat.models';
import { ChatComposerComponent } from '../../components/chat-composer/chat-composer';
import { ChatHeaderComponent } from '../../components/chat-header/chat-header';
import { ChatMessageListComponent } from '../../components/chat-message-list/chat-message-list';
import { ChatSidebarComponent } from '../../components/chat-sidebar/chat-sidebar';

@Component({
  selector: 'app-chat-page',
  standalone: true,
  imports: [
    SiteHeaderComponent,
    ChatSidebarComponent,
    ChatHeaderComponent,
    ChatMessageListComponent,
    ChatComposerComponent,
  ],
  templateUrl: './chat-page.html',
})
export class ChatPageComponent {
  readonly conversations = signal<ChatConversation[]>(
    MOCK_CONVERSATIONS.map((conv) => ({
      ...conv,
      participant: { ...conv.participant },
      messages: conv.messages.map((m) => ({ ...m })),
    })),
  );

  readonly selectedConversationId = signal<string>('conv-1');
  readonly searchQuery = signal<string>('');
  readonly activeFilter = signal<'all' | 'unread'>('all');
  readonly showThreadOnMobile = signal<boolean>(false);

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
      const lastMsg = conv.messages[conv.messages.length - 1]?.text.toLowerCase() ?? '';
      return (
        conv.participant.name.toLowerCase().includes(query) ||
        conv.participant.username.toLowerCase().includes(query) ||
        lastMsg.includes(query)
      );
    });
  });

  readonly activeConversation = computed<ChatConversation | null>(() => {
    const id = this.selectedConversationId();
    return this.conversations().find((c) => c.id === id) ?? this.conversations()[0] ?? null;
  });

  selectConversation(conversationId: string): void {
    this.selectedConversationId.set(conversationId);
    this.showThreadOnMobile.set(true);

    this.conversations.update((list) =>
      list.map((conv) => (conv.id === conversationId ? { ...conv, unreadCount: 0 } : conv)),
    );
  }

  backToList(): void {
    this.showThreadOnMobile.set(false);
  }

  onSendMessage(text: string): void {
    const active = this.activeConversation();
    if (!active) return;

    const now = new Date();
    const timeLabel = now.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const hasTodayGroup = active.messages.some((m) => m.dateGroup === 'Today');

    const newMessage: ChatMessage = {
      id: `m-${Date.now()}`,
      sender: 'me',
      text,
      timestamp: timeLabel,
      status: 'sent',
      ...(hasTodayGroup ? {} : { dateGroup: 'Today' }),
    };

    this.conversations.update((list) =>
      list.map((conv) =>
        conv.id === active.id
          ? {
              ...conv,
              lastMessageTime: 'Just now',
              messages: [...conv.messages, newMessage],
            }
          : conv,
      ),
    );
  }
}
