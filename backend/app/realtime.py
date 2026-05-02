"""Realtime WebSocket gateway (v2 §3). In-process broadcast hub for the demo.

Production would pub/sub via NATS/Redis Streams. For SQLite + single-process
uvicorn, an in-memory hub is sufficient and demonstrates the topic taxonomy.
"""
import asyncio
import json
from typing import Any, Optional

from .auth import parse_token


class Hub:
    """Per-tenant fan-out of realtime events."""

    def __init__(self) -> None:
        # {tenant_id: set[asyncio.Queue]}
        self._subs: dict[int, set[asyncio.Queue]] = {}

    async def subscribe(self, tenant_id: int) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue(maxsize=100)
        self._subs.setdefault(tenant_id, set()).add(q)
        return q

    async def unsubscribe(self, tenant_id: int, q: asyncio.Queue) -> None:
        s = self._subs.get(tenant_id)
        if s is not None:
            s.discard(q)
            if not s:
                self._subs.pop(tenant_id, None)

    def publish(self, tenant_id: int, topic: str, payload: dict[str, Any]) -> None:
        """Synchronous fire-and-forget — safe to call from request handlers."""
        s = self._subs.get(tenant_id)
        if not s:
            return
        msg = {"topic": topic, "payload": payload}
        for q in list(s):
            try:
                q.put_nowait(msg)
            except asyncio.QueueFull:
                # Drop oldest then enqueue (snapshot+delta degradation).
                try:
                    q.get_nowait()
                    q.put_nowait(msg)
                except Exception:
                    pass


hub = Hub()


def auth_token(token: Optional[str]) -> Optional[dict]:
    if not token:
        return None
    return parse_token(token)


async def ws_endpoint(websocket) -> None:
    """FastAPI WebSocket handler. Token comes via ?token= query param."""
    token = websocket.query_params.get("token")
    payload = auth_token(token)
    if not payload:
        await websocket.close(code=4401)
        return

    tenant_id = int(payload["tid"])
    await websocket.accept()
    q = await hub.subscribe(tenant_id)
    try:
        await websocket.send_text(json.dumps({"topic": "system.ready", "payload": {"tenant_id": tenant_id}}))
        while True:
            try:
                msg = await asyncio.wait_for(q.get(), timeout=20.0)
                await websocket.send_text(json.dumps(msg))
            except asyncio.TimeoutError:
                # Heartbeat
                await websocket.send_text(json.dumps({"topic": "system.ping", "payload": {}}))
    except Exception:
        # client disconnect or any send failure
        pass
    finally:
        await hub.unsubscribe(tenant_id, q)
        try:
            await websocket.close()
        except Exception:
            pass
