import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmAvatarImports } from '@spartan-ng/helm/avatar';
import { ChatConversation, ChatUserApiSummary, getAvatarColor } from '../../chat.models';

@Component({
  selector: 'app-chat-sidebar',
  standalone: true,
  imports: [FormsModule, HlmAvatarImports],
  templateUrl: './chat-sidebar.html',
})
export class ChatSidebarComponent {
  readonly conversations = input.required<ChatConversation[]>();
  readonly searchedUsers = input<ChatUserApiSummary[]>([]);
  readonly searchingUsers = input<boolean>(false);
  readonly selectedId = input<number | null>(null);
  readonly totalUnreadCount = input<number>(0);
  readonly searchQuery = input<string>('');
  readonly activeFilter = input<'all' | 'unread'>('all');
  readonly loading = input<boolean>(false);

  readonly selectConversation = output<number>();
  readonly selectUser = output<number>();
  readonly searchQueryChange = output<string>();
  readonly activeFilterChange = output<'all' | 'unread'>();

  userDisplayName(user: ChatUserApiSummary): string {
    return user.full_name?.trim() || user.username;
  }

  userAvatarColor(userId: number): string {
    return getAvatarColor(userId);
  }
}
