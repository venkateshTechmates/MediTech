// Tiny realtime client (v2 §3). Single shared WebSocket; per-topic subscribers.
//
// Usage:
//   useRealtime("meditech.adt.patient.admitted.v1", (payload) => { ... });
//
// The connection is opened lazily once an auth token is available, and
// re-opened on visibility change / token rotation.
import { useEffect } from "react";

const TOKEN_KEY = "meditech_token";

let ws = null;
let pending = []; // queued subscribes if WS not ready
const subs = new Map(); // topic prefix -> Set<callback>

function dispatch(topic, payload) {
  for (const [prefix, fns] of subs.entries()) {
    if (prefix === "*" || topic === prefix || topic.startsWith(prefix + ".")) {
      for (const fn of fns) {
        try { fn(payload, topic); } catch { /* ignore handler errors */ }
      }
    }
  }
}

function connect() {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return;
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;

  const proto = window.location.protocol === "https:" ? "wss" : "ws";
  // Vite proxies /ws to the backend in dev (configured in vite.config.js).
  const url = `${proto}://${window.location.host}/ws?token=${encodeURIComponent(token)}`;
  ws = new WebSocket(url);

  ws.onopen = () => {
    while (pending.length) pending.shift()();
  };
  ws.onmessage = (e) => {
    try {
      const msg = JSON.parse(e.data);
      if (msg && msg.topic) dispatch(msg.topic, msg.payload || {});
    } catch { /* drop malformed */ }
  };
  ws.onclose = () => {
    ws = null;
    // Reconnect after a short delay if a token still exists.
    setTimeout(() => { if (localStorage.getItem(TOKEN_KEY)) connect(); }, 2000);
  };
  ws.onerror = () => { try { ws?.close(); } catch {} };
}

export function ensureRealtime() { connect(); }

export function disconnectRealtime() {
  try { ws?.close(); } catch {}
  ws = null;
  pending = [];
}

export function subscribeRealtime(topic, callback) {
  if (!subs.has(topic)) subs.set(topic, new Set());
  subs.get(topic).add(callback);
  connect();
  return () => {
    const set = subs.get(topic);
    if (set) {
      set.delete(callback);
      if (set.size === 0) subs.delete(topic);
    }
  };
}

export function useRealtime(topic, callback) {
  useEffect(() => {
    const off = subscribeRealtime(topic, callback);
    return off;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topic]);
}
