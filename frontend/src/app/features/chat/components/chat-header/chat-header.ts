import { Component, input, output } from '@angular/core';
import { HlmAvatarImports } from '@spartan-ng/helm/avatar';
import { ChatConversation } from '../../chat.models';

@Component({
  selector: 'app-chat-header',
  standalone: true,
  imports: [HlmAvatarImports],
  templateUrl: './chat-header.html',
})
export class ChatHeaderComponent {
  readonly participant = input.required<ChatConversation['participant']>();
  readonly back = output<void>();
}
