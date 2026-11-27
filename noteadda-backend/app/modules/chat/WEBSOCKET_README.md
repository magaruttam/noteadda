# WebSocket Guide — How Real-Time Chat Works in NoteAdda

Welcome! If you are new to **WebSockets** and want to understand both **what a WebSocket is** and **how it is implemented in a real FastAPI + Angular project**, this guide walks you through the exact files in this repository.

---

## 1. What is a WebSocket?

In normal **HTTP** (REST APIs):
- The **client** (browser) sends a request (`GET`, `POST`, etc.).
- The **server** sends a response and closes the interaction.
- The server **cannot** push new data to the browser unless the browser asks again (polling).

A **WebSocket (`ws://` or `wss://`)** upgrades a single HTTP connection into a **persistent, two-way (full-duplex) tunnel** between the client and the server:
- Both the client **and** the server can send JSON messages at any time without opening a new connection.
- This is ideal for real-time features like chat messages, typing/read receipts, and live notifications.

| Feature | HTTP (`GET` / `POST`) | WebSocket (`/ws`) |
| :--- | :--- | :--- |
| Connection | Short-lived (request → response) | Long-lived (stays open) |
| Who can initiate? | Client only | Both client and server |
| Overhead | Headers sent on every request | Tiny frames after initial handshake |
| Use in NoteAdda | Loading history, creating chats, fallback send | Live `new_message`, `conversation_read`, `ping`/`pong` |

---

## 2. High-Level Architecture Diagram

```mermaid
flowchart LR
    subgraph Frontend ["Frontend (Angular)"]
        UI["ChatPage (chat-page.ts)"]
        Svc["ChatService (chat.service.ts)"]
        UI <-->|"events$ / sendWsMessage()"| Svc
    end

    subgraph Backend ["Backend (FastAPI)"]
        WS["@router.websocket('/ws')\n(router.py)"]
        Auth["_authenticate_websocket()\nJWT check"]
        Mgr["ConnectionManager\nws_manager (ws_manager.py)"]
        ChatSvc["chat_service\n(service.py)"]
        DB[("PostgreSQL")]

        WS --> Auth
        WS <--> Mgr
        WS --> ChatSvc
        ChatSvc --> DB
    end

    Svc <-->|"ws://.../api/v1/chat/ws (HttpOnly Cookie)"| WS
    HTTP["HTTP POST /messages\nHTTP PATCH /read"] -->|"Also broadcasts!"| Mgr
```

---

## 3. Where to Start Reading the Code (Step-by-Step)

Follow these 4 files in order. Each one builds on the previous one.

### Step 1: The Connection Registry — `ws_manager.py`
Start here: [`ws_manager.py`](ws_manager.py) (only 57 lines).

This file defines `ConnectionManager` (instantiated as a singleton `ws_manager`). Its job is to remember **which WebSocket connections belong to which `user_id`**:
- `_active_connections: dict[int, set[WebSocket]]` — stores a `set` of sockets per `user_id` so the same user can be logged in from multiple browser tabs or devices at once.
- `connect(user_id, websocket)` — calls `await websocket.accept()` and registers the socket.
- `disconnect(user_id, websocket)` — removes the socket when a tab closes or errors out.
- `send_to_user(user_id, payload)` — sends JSON to all open tabs of one user (and cleans up dead sockets).
- `broadcast_to_users(user_ids, payload)` — loops over all members of a conversation and calls `send_to_user()` for each.

### Step 2: The FastAPI WebSocket Endpoint — `router.py`
Next, read [`router.py`](router.py):

1. **Authentication (`_authenticate_websocket`, lines 36–70):**
   - Validates the `Origin` header against `BACKEND_CORS_ORIGINS` for CSRF protection.
   - Reads the JWT from the `HttpOnly` cookie (`noteadda_access_token`), which the browser automatically sends during the WebSocket handshake (with `Authorization: Bearer ...` also supported for CLI/API clients).
   - If the JWT is missing, invalid, or the user is inactive, the server rejects the connection with `WS_1008_POLICY_VIOLATION` (`1008`).

2. **The WebSocket Loop (`chat_websocket_endpoint`, lines 241–376):**
   - Calls `await ws_manager.connect(user.id, websocket)`.
   - Immediately sends a welcome frame: `{"event": "connected", "data": {"user_id": ..., "username": ...}}`.
   - Enters `while True: raw_data = await websocket.receive_json()` to listen for incoming client actions:
     - `ping` → replies `{"event": "pong"}`.
     - `send_message` → validates payload with `MessageCreate`, saves to PostgreSQL via `chat_service.send_message(...)`, and broadcasts `{"event": "new_message", ...}` to all conversation members.
     - `mark_read` → updates read timestamp via `chat_service.mark_read(...)` and broadcasts `{"event": "conversation_read", ...}`.
   - On `WebSocketDisconnect` (tab closed / network drop), calls `ws_manager.disconnect(user.id, websocket)`.

3. **HTTP + WebSocket Together (lines 179–238):**
   - Notice that `POST /conversations/{id}/messages` and `PATCH /conversations/{id}/read` **also** call `ws_manager.broadcast_to_users(...)`.
   - Why? If a client falls back to HTTP (e.g., while the WebSocket is reconnecting), other online users still receive the update in real time.

> **URL Note:** In `app/api/router.py`, `chat_router` is mounted under `/chat` (inside `/api/v1`), so the full WebSocket URL is `/api/v1/chat/ws`.

### Step 3: The Frontend WebSocket Client — `chat.service.ts`
Read [`frontend/src/app/core/services/chat.service.ts`](../../../../frontend/src/app/core/services/chat.service.ts) (lines 97–195):
- `connectWebSocket()` converts `http`/`https` in `API_CONFIG.baseUrl` to `ws`/`wss` and opens `new WebSocket(url)`.
- `onmessage` parses incoming JSON and pushes it into an RxJS `Subject` (`events$`).
- `onclose` automatically schedules a reconnect every **3 seconds** if `shouldReconnect` is true and the user is still authenticated.
- `sendWsMessage()` and `sendWsMarkRead()` send JSON frames when `socket.readyState === WebSocket.OPEN` (returning `false` if disconnected so the UI can fall back to HTTP).

### Step 4: How the UI Reacts — `chat-page.ts` & `chat.models.ts`
- [`frontend/src/app/features/chat/chat.models.ts`](../../../../frontend/src/app/features/chat/chat.models.ts) defines `WebSocketEventPayload`.
- [`frontend/src/app/features/chat/pages/chat-page/chat-page.ts`](../../../../frontend/src/app/features/chat/pages/chat-page/chat-page.ts):
  - Calls `connectWebSocket()` and subscribes to `events$` on init.
  - Routes incoming events in `handleWebSocketEvent()` to append new messages or update `"sent"` → `"read"` checkmarks.
  - Unsubscribes and calls `disconnectWebSocket()` on destroy.

---

## 4. End-to-End Message Flow (Sequence Diagram)

```mermaid
sequenceDiagram
    autonumber
    actor Alice as Alice (Browser)
    participant API as FastAPI /api/v1/chat/ws
    participant Mgr as ws_manager
    participant DB as PostgreSQL
    actor Bob as Bob (Browser)

    Note over Alice,Bob: 1. Connection & Auth
    Alice->>API: WS Connect (?token=ALICE_JWT)
    API->>DB: Verify JWT & load Alice
    API->>Mgr: connect(alice_id, ws_alice)
    API-->>Alice: {"event": "connected", "data": {...}}

    Bob->>API: WS Connect (?token=BOB_JWT)
    API->>Mgr: connect(bob_id, ws_bob)
    API-->>Bob: {"event": "connected", "data": {...}}

    Note over Alice,Bob: 2. Sending a Message
    Alice->>API: {"action": "send_message", "conversation_id": 1, "content": "Hi Bob!"}
    API->>DB: chat_service.send_message() + commit()
    API->>Mgr: broadcast_to_users([alice_id, bob_id], {"event": "new_message", ...})
    Mgr-->>Alice: {"event": "new_message", "data": {...}}
    Mgr-->>Bob: {"event": "new_message", "data": {...}}

    Note over Alice,Bob: 3. Marking as Read
    Bob->>API: {"action": "mark_read", "conversation_id": 1}
    API->>DB: chat_service.mark_read() + commit()
    API->>Mgr: broadcast_to_users([alice_id, bob_id], {"event": "conversation_read", ...})
    Mgr-->>Alice: {"event": "conversation_read", "data": {...}}
    Mgr-->>Bob: {"event": "conversation_read", "data": {...}}
```

---

## 5. Message Protocol Reference

### Client → Server (`action`)

| Action | Payload Example | Server Response / Effect |
| :--- | :--- | :--- |
| `ping` | `{"action": "ping"}` | Sends `{"event": "pong"}` back to sender |
| `send_message` | `{"action": "send_message", "conversation_id": 1, "content": "Hello", "message_type": "text", "attachment_url": null}` | Saves message to DB & broadcasts `new_message` to all conversation members |
| `mark_read` | `{"action": "mark_read", "conversation_id": 1}` | Updates `last_read_at` in DB & broadcasts `conversation_read` to all members |

### Server → Client (`event`)

| Event | When Sent | Payload Shape |
| :--- | :--- | :--- |
| `connected` | Immediately after handshake succeeds | `{"event": "connected", "data": {"user_id": 1, "username": "alice"}}` |
| `new_message` | When any member sends a message (WS or HTTP) | `{"event": "new_message", "data": <MessageResponse>}` |
| `conversation_read` | When any member marks a conversation read | `{"event": "conversation_read", "data": {"conversation_id": 1, "user_id": 2, "last_read_at": "..."}}` |
| `pong` | Reply to `ping` | `{"event": "pong"}` |
| `error` | Invalid JSON, bad `conversation_id`, or auth/permission error | `{"event": "error", "detail": "..."}` |

---

## 6. How to Inspect & Test It Live

1. **Using Chrome DevTools (Easiest):**
   - Run the backend and frontend, then open the Chat page.
   - Open **DevTools → Network → WS** filter.
   - Click the `ws?token=...` connection and open the **Messages** tab to watch live JSON frames (`connected`, `send_message`, `new_message`, `conversation_read`) in real time.

2. **Using `websocat` (CLI):**
   ```bash
   websocat "ws://localhost:8000/api/v1/chat/ws?token=YOUR_JWT_TOKEN"
   ```
   Once connected, type `{"action": "ping"}` and press Enter — you should immediately receive `{"event":"pong"}`.
