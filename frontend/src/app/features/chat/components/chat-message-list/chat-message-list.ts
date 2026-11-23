import { Component, ElementRef, ViewChild, effect, input } from '@angular/core';
import { ChatMessage } from '../../chat.models';

@Component({
  selector: 'app-chat-message-list',
  standalone: true,
  templateUrl: './chat-message-list.html',
})
export class ChatMessageListComponent {
  @ViewChild('messagesContainer') private messagesContainer?: ElementRef<HTMLDivElement>;

  readonly messages = input.required<ChatMessage[]>();

  constructor() {
    effect(() => {
      // Re-run whenever messages() changes to keep the latest message in view
      this.messages();
      setTimeout(() => {
        const el = this.messagesContainer?.nativeElement;
        if (el) {
          el.scrollTop = el.scrollHeight;
        }
      });
    });
  }

  isGroupStart(messages: ChatMessage[], index: number): boolean {
    const current = messages[index];
    const prev = messages[index - 1];
    if (!prev || current.dateGroup) return true;
    return prev.sender !== current.sender;
  }

  isGroupEnd(messages: ChatMessage[], index: number): boolean {
    const current = messages[index];
    const next = messages[index + 1];
    if (!next) return true;
    if (next.dateGroup) return true;
    return next.sender !== current.sender;
  }
}
