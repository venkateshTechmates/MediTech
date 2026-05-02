// v3 §2.8 Workflow Timeline — audit log surfaced as friendly UX.
import { useEffect, useState } from "react";
import { api, fmtAgo } from "../api";

const ICON = {
  patient_workflow: "timeline",
  patient: "person",
  order: "edit_note",
  allergy: "warning",
  audit_log: "policy",
  user: "manage_accounts",
  invoice: "receipt_long",
  tenant: "domain",
};

const TONE = {
  create: "bg-emerald-50 text-emerald-700 border-emerald-200",
  update: "bg-blue-50 text-blue-700 border-blue-200",
  delete: "bg-rose-50 text-rose-700 border-rose-200",
  read:   "bg-slate-100 text-slate-600 border-slate-200",
  break_glass: "bg-orange-50 text-orange-700 border-orange-300",
};

export default function WorkflowTimelineDrawer({ patientId, open, onClose }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !patientId) return;
    setLoading(true);
    api.get(`/patients/${patientId}/timeline`, { params: { limit: 200 } })
      .then((r) => setRows(r.data))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [open, patientId]);

  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 bg-slate-900/30 z-40" onClick={onClose} />
      <aside className="fixed right-0 top-0 bottom-0 w-full sm:w-[28rem] bg-white border-l border-slate-200 z-50 shadow-xl flex flex-col">
        <header className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-bold">Workflow timeline</h3>
            <p className="text-xs text-slate-500">Every state change for patient #{patientId}</p>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:bg-slate-50 p-1 rounded">
            <span className="material-symbols-outlined">close</span>
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5">
          {loading && <p className="text-sm text-slate-400">Loading…</p>}
          {!loading && rows.length === 0 && (
            <p className="text-sm text-slate-400">No timeline entries yet.</p>
          )}
          <ol className="relative border-l-2 border-slate-200 ml-2 space-y-5">
            {rows.map((r) => {
              const tone = TONE[r.action] || TONE.update;
              const icon = ICON[r.resource_type] || "circle";
              const isPhase = r.resource_type === "patient_workflow";
              return (
                <li key={r.id} className="ml-4">
                  <span className={`absolute -left-[11px] flex items-center justify-center w-5 h-5 rounded-full border-2 border-white ${tone}`}>
                    <span className="material-symbols-outlined text-[12px]">{icon}</span>
                  </span>
                  <div className={`rounded-lg border ${tone} p-3`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] uppercase tracking-wider font-bold">
                          {r.action}
                        </span>
                        {r.break_glass && (
                          <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded-full font-bold bg-orange-200 text-orange-900">
                            break-glass
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500">{fmtAgo(r.ts)}</span>
                    </div>
                    <p className="text-sm font-semibold mt-1">
                      {r.resource_type}{r.resource_id ? ` #${r.resource_id}` : ""}
                    </p>
                    {isPhase && r.detail?.from && (
                      <p className="text-xs mt-1">
                        <span className="text-slate-500">{r.detail.from}</span>
                        <span className="mx-1.5">→</span>
                        <span className="font-bold">{r.detail.to}</span>
                      </p>
                    )}
                    {r.reason && (
                      <p className="text-xs mt-1 text-slate-700"><strong>reason:</strong> {r.reason}</p>
                    )}
                    {r.detail && !isPhase && (
                      <pre className="text-[10px] mt-1 text-slate-600 whitespace-pre-wrap break-all">
                        {JSON.stringify(r.detail)}
                      </pre>
                    )}
                    <p className="text-[10px] text-slate-400 mt-1">
                      by user #{r.actor_user_id ?? "—"}{r.actor_role ? ` (${r.actor_role})` : ""}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </aside>
    </>
  );
}
