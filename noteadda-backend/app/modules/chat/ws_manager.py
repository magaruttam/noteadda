from collections import defaultdict
from typing import Any
from fastapi import WebSocket


class ConnectionManager:
    """Manages active WebSocket connections mapped by authenticated user_id."""

    def __init__(self) -> None:
        # user_id -> set of active WebSocket connections (supports multiple tabs/devices)
        self._active_connections: dict[int, set[WebSocket]] = defaultdict(set)

    async def connect(self, user_id: int, websocket: WebSocket) -> None:
        """Accept a WebSocket connection and register it under user_id."""
        await websocket.accept()
        self._active_connections[user_id].add(websocket)

    def disconnect(self, user_id: int, websocket: WebSocket) -> None:
        """Remove a closed WebSocket connection from the registry."""
        connections = self._active_connections.get(user_id)
        if not connections:
            return
        connections.discard(websocket)
        if not connections:
            self._active_connections.pop(user_id, None)

    def is_user_online(self, user_id: int) -> bool:
        """Check whether a user currently has at least one active WebSocket connection."""
        return bool(self._active_connections.get(user_id))

    def get_online_user_ids(self) -> list[int]:
        """Return a list of all currently connected user IDs."""
        return list(self._active_connections.keys())

    async def send_to_user(self, user_id: int, payload: dict[str, Any]) -> None:
        """Send a JSON event to all active connections for a specific user."""
        connections = list(self._active_connections.get(user_id, set()))
        stale: list[WebSocket] = []
        for ws in connections:
            try:
                await ws.send_json(payload)
            except Exception:
                stale.append(ws)
        for ws in stale:
            self.disconnect(user_id, ws)

    async def broadcast_to_users(
        self,
        user_ids: list[int] | set[int],
        payload: dict[str, Any],
    ) -> None:
        """Broadcast a JSON event to all active connections of the given user IDs."""
        for uid in set(user_ids):
            await self.send_to_user(uid, payload)


ws_manager = ConnectionManager()
