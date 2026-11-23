import { Component, ElementRef, ViewChild, effect, input } from '@angular/core';
import { HlmAvatarImports } from '@spartan-ng/helm/avatar';
import { ChatConversation, ChatMessage } from '../../chat.models';

@Component({
  selector: 'app-chat-message-list',
  standalone: true,
  imports: [HlmAvatarImports],
  templateUrl: './chat-message-list.html',
})
export class ChatMessageListComponent {
  @ViewChild('messagesContainer') private messagesContainer?: ElementRef<HTMLDivElement>;

  readonly messages = input.required<ChatMessage[]>();
  readonly participant = input<ChatConversation['participant'] | null>(null);
  readonly loading = input<boolean>(false);

  constructor() {
    effect(() => {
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

  getBubbleClasses(messages: ChatMessage[], index: number): string {
    const msg = messages[index];
    const isStart = this.isGroupStart(messages, index);
    const isEnd = this.isGroupEnd(messages, index);
    const isMe = msg.sender === 'me';

    const color = isMe
      ? 'bg-[#2563EB] text-white'
      : 'bg-[#F0F2F5] text-slate-900 dark:bg-slate-800 dark:text-slate-100';

    if (isStart && isEnd) {
      return isMe
        ? `${color} rounded-tl-[18px] rounded-tr-[18px] rounded-bl-[18px] rounded-br-[4px]`
        : `${color} rounded-tl-[18px] rounded-tr-[18px] rounded-br-[18px] rounded-bl-[4px]`;
    }

    if (isMe) {
      if (isStart) {
        return `${color} rounded-tl-[18px] rounded-tr-[18px] rounded-bl-[18px] rounded-br-[4px]`;
      }
      if (isEnd) {
        return `${color} rounded-tl-[18px] rounded-bl-[18px] rounded-br-[18px] rounded-tr-[4px]`;
      }
      return `${color} rounded-tl-[18px] rounded-bl-[18px] rounded-tr-[4px] rounded-br-[4px]`;
    }

    if (isStart) {
      return `${color} rounded-tl-[18px] rounded-tr-[18px] rounded-br-[18px] rounded-bl-[4px]`;
    }
    if (isEnd) {
      return `${color} rounded-tr-[18px] rounded-br-[18px] rounded-bl-[18px] rounded-tl-[4px]`;
    }
    return `${color} rounded-tr-[18px] rounded-br-[18px] rounded-tl-[4px] rounded-bl-[4px]`;
  }
}
