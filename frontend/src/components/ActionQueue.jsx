// v3 §2.2 Action Queue — per-role inbox of "what's next."
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { Card } from "./ui";
import { subscribeRealtime } from "../realtime";

const SEVERITY_TONE = {
  critical: "border-l-rose-500 bg-rose-50",
  high:     "border-l-orange-500 bg-orange-50",
  medium:   "border-l-amber-500 bg-amber-50",
  low:      "border-l-slate-300 bg-white",
  info:     "border-l-slate-200 bg-white",
};

const SEVERITY_BADGE = {
  critical: "bg-rose-600 text-white",
  high:     "bg-orange-500 text-white",
  medium:   "bg-amber-400 text-amber-900",
  low:      "bg-slate-200 text-slate-700",
  info:     "bg-slate-100 text-slate-600",
};

const KIND_ICON = {
  notification: "notifications",
  patient_phase: "timeline",
  lab_order: "biotech",
  prescription: "prescriptions",
  override_review: "verified_user",
  er_visit: "emergency",
};

function fmtMins(m) {
  if (m == null) return "—";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

export default function ActionQueue() {
  const [data, setData] = useState({ items: [], count: 0, role: "" });
  const [loading, setLoading] = useState(true);

  const load = () =>
    api.get("/action-queue")
      .then((r) => setData(r.data))
      .catch(() => setData({ items: [], count: 0, role: "" }))
      .finally(() => setLoading(false));

  useEffect(() => { load(); }, []);

  // Live: refresh on any tenant event that affects the queue.
  useEffect(() => {
    const off1 = subscribeRealtime("meditech.patient.workflow.changed", load);
    const off2 = subscribeRealtime("meditech.notification", load);
    const off3 = subscribeRealtime("meditech.adt", load);
    return () => { off1(); off2(); off3(); };
  }, []);

  const top = data.items?.[0];

  return (
    <Card className="!p-0 overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h3 className="font-display text-lg font-bold flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">checklist</span>
            Action queue
          </h3>
          <p className="text-xs text-slate-500">
            Prioritized for <span className="font-mono">{data.role || "—"}</span> — {data.count} item{data.count === 1 ? "" : "s"}
          </p>
        </div>
        <button onClick={load} className="text-slate-400 hover:text-primary p-1" title="Refresh">
          <span className="material-symbols-outlined">refresh</span>
        </button>
      </div>

      {top && (
        <div className={`p-4 border-l-4 ${SEVERITY_TONE[top.severity] || SEVERITY_TONE.low}`}>
          <p className="text-[10px] uppercase tracking-widest font-bold text-slate-500 mb-1">Next action</p>
          <p className="font-semibold text-sm">{top.title}</p>
          {top.body && <p className="text-xs text-slate-600 mt-0.5">{top.body}</p>}
          {top.link && (
            <Link to={top.link} className="text-primary text-xs font-semibold hover:underline mt-2 inline-block">
              Open →
            </Link>
          )}
        </div>
      )}

      <div className="max-h-[480px] overflow-y-auto divide-y divide-slate-100">
        {loading && <p className="text-sm text-slate-400 px-5 py-6">Loading…</p>}
        {!loading && data.items.length === 0 && (
          <div className="px-5 py-10 text-center">
            <p className="text-2xl mb-1">🌟</p>
            <p className="text-sm font-semibold text-slate-700">Inbox zero — nice.</p>
            <p className="text-xs text-slate-500">Nothing waiting on you right now.</p>
          </div>
        )}
        {!loading && data.items.slice(1).map((item) => (
          <Item key={item.id} item={item} />
        ))}
      </div>
    </Card>
  );
}

function Item({ item }) {
  const tone = SEVERITY_TONE[item.severity] || SEVERITY_TONE.low;
  const badge = SEVERITY_BADGE[item.severity] || SEVERITY_BADGE.low;
  const inner = (
    <div className={`px-5 py-3 border-l-4 ${tone} hover:bg-slate-50 transition-colors`}>
      <div className="flex items-center gap-3">
        <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full font-bold ${badge}`}>
          {item.severity}
        </span>
        <span className="material-symbols-outlined text-slate-400 text-[18px]">
          {KIND_ICON[item.kind] || "circle"}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold truncate">{item.title}</p>
          {item.body && <p className="text-xs text-slate-600 truncate">{item.body}</p>}
        </div>
        <span className="text-[10px] text-slate-400 whitespace-nowrap">{fmtMins(item.age_minutes)}</span>
      </div>
    </div>
  );
  return item.link ? <Link to={item.link} className="block">{inner}</Link> : inner;
}
