import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmAvatarImports } from '@spartan-ng/helm/avatar';
import { ChatConversation, ChatMessage } from '../../chat.models';

@Component({
  selector: 'app-chat-sidebar',
  standalone: true,
  imports: [FormsModule, HlmAvatarImports],
  templateUrl: './chat-sidebar.html',
})
export class ChatSidebarComponent {
  readonly conversations = input.required<ChatConversation[]>();
  readonly selectedId = input<string | null>(null);
  readonly totalUnreadCount = input<number>(0);
  readonly searchQuery = input<string>('');
  readonly activeFilter = input<'all' | 'unread'>('all');

  readonly selectConversation = output<string>();
  readonly searchQueryChange = output<string>();
  readonly activeFilterChange = output<'all' | 'unread'>();

  getLastMessage(conv: ChatConversation): ChatMessage | null {
    return conv.messages[conv.messages.length - 1] ?? null;
  }
}
