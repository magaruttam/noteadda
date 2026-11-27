import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { API_CONFIG } from '../config/api.config';
import {
  ChatUserApiSummary,
  ConversationApiResponse,
  MessageApiResponse,
  MessageType,
  PaginatedMessagesApiResponse,
  WebSocketEventPayload,
} from '../../features/chat/chat.models';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly baseUrl = `${API_CONFIG.baseUrl}/chat`;

  private socket: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private shouldReconnect = false;

  private readonly eventsSubject = new Subject<WebSocketEventPayload>();
  readonly events$ = this.eventsSubject.asObservable();
  readonly wsConnected = signal<boolean>(false);

  searchUsers(query: string, limit = 15): Observable<ChatUserApiSummary[]> {
    const params = new HttpParams().set('q', query.trim()).set('limit', String(limit));
    return this.http.get<ChatUserApiSummary[]>(`${this.baseUrl}/users`, { params });
  }

  listConversations(): Observable<ConversationApiResponse[]> {
    return this.http.get<ConversationApiResponse[]>(`${this.baseUrl}/conversations`);
  }

  getOrCreatePrivateConversation(recipientId: number): Observable<ConversationApiResponse> {
    return this.http.post<ConversationApiResponse>(`${this.baseUrl}/conversations/private`, {
      recipient_id: recipientId,
    });
  }

  createGroupConversation(
    title: string,
    memberIds: number[],
  ): Observable<ConversationApiResponse> {
    return this.http.post<ConversationApiResponse>(`${this.baseUrl}/conversations/group`, {
      title,
      member_ids: memberIds,
    });
  }

  getConversationDetail(conversationId: number): Observable<ConversationApiResponse> {
    return this.http.get<ConversationApiResponse>(
      `${this.baseUrl}/conversations/${conversationId}`,
    );
  }

  getMessages(
    conversationId: number,
    limit = 50,
    offset = 0,
  ): Observable<PaginatedMessagesApiResponse> {
    const params = new HttpParams().set('limit', String(limit)).set('offset', String(offset));
    return this.http.get<PaginatedMessagesApiResponse>(
      `${this.baseUrl}/conversations/${conversationId}/messages`,
      { params },
    );
  }

  sendMessageHttp(
    conversationId: number,
    content: string,
    messageType: MessageType = 'text',
    attachmentUrl?: string,
  ): Observable<MessageApiResponse> {
    return this.http.post<MessageApiResponse>(
      `${this.baseUrl}/conversations/${conversationId}/messages`,
      {
        content,
        message_type: messageType,
        attachment_url: attachmentUrl ?? null,
      },
    );
  }

  markConversationRead(
    conversationId: number,
  ): Observable<{ conversation_id: number; user_id: number; last_read_at: string }> {
    return this.http.patch<{ conversation_id: number; user_id: number; last_read_at: string }>(
      `${this.baseUrl}/conversations/${conversationId}/read`,
      {},
    );
  }

  connectWebSocket(): void {
    if (!this.authService.isAuthenticated()) return;

    if (
      this.socket &&
      (this.socket.readyState === WebSocket.OPEN ||
        this.socket.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    this.shouldReconnect = true;
    // Resolve relative base URLs (e.g. '/api/v1/chat') against the current origin.
    const httpUrl = new URL(`${this.baseUrl}/ws`, window.location.origin);
    httpUrl.protocol = httpUrl.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = httpUrl.toString();

    try {
      this.socket = new WebSocket(url);

      this.socket.onopen = () => {
        this.wsConnected.set(true);
      };

      this.socket.onmessage = (event: MessageEvent) => {
        try {
          const parsed = JSON.parse(event.data) as WebSocketEventPayload;
          this.eventsSubject.next(parsed);
        } catch {
          // Ignore malformed non-JSON frames
        }
      };

      this.socket.onclose = () => {
        this.wsConnected.set(false);
        this.socket = null;
        if (this.shouldReconnect && this.authService.isAuthenticated()) {
          this.clearReconnectTimer();
          this.reconnectTimer = setTimeout(() => this.connectWebSocket(), 3000);
        }
      };

      this.socket.onerror = () => {
        this.wsConnected.set(false);
      };
    } catch {
      this.wsConnected.set(false);
    }
  }

  disconnectWebSocket(): void {
    this.shouldReconnect = false;
    this.clearReconnectTimer();
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.wsConnected.set(false);
  }

  sendWsMessage(
    conversationId: number,
    content: string,
    messageType: MessageType = 'text',
    attachmentUrl?: string,
  ): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.socket.send(
      JSON.stringify({
        action: 'send_message',
        conversation_id: conversationId,
        content,
        message_type: messageType,
        attachment_url: attachmentUrl ?? null,
      }),
    );
    return true;
  }

  sendWsMarkRead(conversationId: number): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.socket.send(
      JSON.stringify({
        action: 'mark_read',
        conversation_id: conversationId,
      }),
    );
    return true;
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}
