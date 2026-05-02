import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, fmtAgo } from "../api";
import { subscribeRealtime } from "../realtime";

const SEVERITY_TONE = {
  info:     "bg-slate-50 text-slate-600",
  low:      "bg-blue-50 text-blue-700",
  medium:   "bg-amber-50 text-amber-700",
  high:     "bg-orange-50 text-orange-700",
  critical: "bg-rose-50 text-rose-700",
};

const SEVERITY_DOT = {
  info: "bg-slate-400", low: "bg-blue-500", medium: "bg-amber-500",
  high: "bg-orange-500", critical: "bg-rose-600",
};

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef(null);

  const refresh = () => {
    api.get("/notifications", { params: { limit: 25 } })
      .then((r) => setItems(r.data))
      .catch(() => {});
    api.get("/notifications/unread-count")
      .then((r) => setUnread(r.data.count))
      .catch(() => {});
  };

  useEffect(() => { refresh(); }, []);

  // Live updates: any notification topic refreshes the bell.
  useEffect(() => {
    const off = subscribeRealtime("meditech.notification", () => refresh());
    return off;
  }, []);

  // Close on outside click / Esc
  useEffect(() => {
    if (!open) return;
    const onClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const markRead = async (id) => {
    await api.post(`/notifications/${id}/read`);
    refresh();
  };

  const readAll = async () => {
    await api.post("/notifications/read-all");
    refresh();
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative p-2 text-slate-500 hover:bg-slate-50 rounded-lg"
        title="Notifications"
      >
        <span className="material-symbols-outlined">notifications</span>
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-96 max-w-[calc(100vw-1rem)] bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-50">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold">Notifications</p>
              <p className="text-xs text-slate-500">{unread} unread</p>
            </div>
            {unread > 0 && (
              <button onClick={readAll} className="text-xs text-primary font-semibold hover:underline">
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[60vh] overflow-y-auto">
            {items.length === 0 && (
              <p className="text-sm text-slate-400 px-4 py-8 text-center">No notifications.</p>
            )}
            {items.map((n) => {
              const tone = SEVERITY_TONE[n.severity] || SEVERITY_TONE.info;
              const dot = SEVERITY_DOT[n.severity] || SEVERITY_DOT.info;
              const Tag = n.link ? Link : "div";
              const tagProps = n.link ? { to: n.link, onClick: () => { markRead(n.id); setOpen(false); } } : {};
              return (
                <Tag
                  key={n.id}
                  {...tagProps}
                  className={`block px-4 py-3 border-b border-slate-100 last:border-b-0 hover:bg-slate-50 ${
                    n.read_at ? "" : "bg-teal-50/40"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${dot}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold truncate">{n.title}</p>
                        <span className={`text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded-full font-bold ${tone}`}>
                          {n.severity}
                        </span>
                      </div>
                      {n.body && <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{n.body}</p>}
                      <p className="text-[10px] text-slate-400 mt-1">{fmtAgo(n.ts)}</p>
                    </div>
                    {!n.read_at && !n.link && (
                      <button
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); markRead(n.id); }}
                        className="text-[10px] text-slate-400 hover:text-primary"
                      >
                        mark read
                      </button>
                    )}
                  </div>
                </Tag>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
