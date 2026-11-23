import { Component, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-chat-composer',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './chat-composer.html',
})
export class ChatComposerComponent {
  readonly draft = signal<string>('');
  readonly sendMessage = output<string>();

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.submit();
    }
  }

  submit(): void {
    const text = this.draft().trim();
    if (!text) return;
    this.sendMessage.emit(text);
    this.draft.set('');
  }
}
