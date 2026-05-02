import { useEffect, useState } from "react";
import { api, fmtAgo } from "../api";
import { Card, PageHeader, Button, Select, Input, ExportMenu } from "../components/ui";

const ACTION_TONE = {
  create: "bg-emerald-50 text-emerald-700",
  update: "bg-blue-50 text-blue-700",
  delete: "bg-rose-50 text-rose-700",
  read:   "bg-slate-100 text-slate-600",
  login:  "bg-teal-50 text-primary",
  logout: "bg-slate-100 text-slate-600",
  break_glass: "bg-orange-100 text-orange-700",
  override: "bg-amber-100 text-amber-700",
  export: "bg-indigo-50 text-indigo-700",
};

const COLUMNS = [
  { key: "ts", header: "When", get: (r) => r.ts ? new Date(r.ts).toLocaleString() : "" },
  { key: "actor", header: "Actor", get: (r) => `#${r.actor_user_id ?? "—"} (${r.actor_role || "—"})` },
  { key: "action", header: "Action" },
  { key: "resource_type", header: "Resource" },
  { key: "resource_id", header: "Resource ID" },
  { key: "patient_id", header: "Patient" },
  { key: "break_glass", header: "Break-glass", get: (r) => r.break_glass ? "yes" : "" },
  { key: "reason", header: "Reason" },
  { key: "detail", header: "Detail", get: (r) => r.detail ? JSON.stringify(r.detail) : "" },
];

export default function AuditLog() {
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState({ action: "", resource_type: "", break_glass: "" });
  const [chain, setChain] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = () => {
    setLoading(true);
    const params = { limit: 500 };
    if (filter.action) params.action = filter.action;
    if (filter.resource_type) params.resource_type = filter.resource_type;
    if (filter.break_glass) params.break_glass = filter.break_glass === "true";
    api.get("/audit-logs", { params })
      .then((r) => setRows(r.data))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, [filter]);

  const verify = async () => {
    setChain({ ok: null, ...{} });
    try {
      const r = await api.post("/audit-logs/verify");
      setChain(r.data);
    } catch (e) {
      setChain({ ok: false, error: e?.response?.data?.detail || "verify failed" });
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Compliance"
        title="Audit Log"
        subtitle="Append-only, hash-chained record of every mutation, login, and PHI access."
        actions={
          <>
            <Button variant="secondary" onClick={verify}>
              <span className="material-symbols-outlined text-[18px]">verified</span>
              Verify chain
            </Button>
            <ExportMenu filename="audit-log" title="Audit Log" columns={COLUMNS} rows={rows} />
          </>
        }
      />

      {chain && (
        <Card className={`mb-6 ${chain.ok ? "border-emerald-200 bg-emerald-50/40" : "border-rose-200 bg-rose-50/40"}`}>
          <p className="text-sm font-semibold">
            Hash chain {chain.ok ? "OK" : "BROKEN"}{" "}
            {chain.broken_id && <span className="text-rose-600">at row #{chain.broken_id}</span>}
            {chain.error && <span className="text-rose-600">— {chain.error}</span>}
          </p>
        </Card>
      )}

      <Card className="!p-0">
        <div className="p-4 flex flex-wrap gap-3 border-b border-slate-100">
          <Select value={filter.action} onChange={(e) => setFilter({ ...filter, action: e.target.value })}>
            <option value="">All actions</option>
            <option value="create">create</option>
            <option value="update">update</option>
            <option value="delete">delete</option>
            <option value="read">read</option>
            <option value="login">login</option>
            <option value="break_glass">break-glass</option>
            <option value="override">override</option>
            <option value="export">export</option>
          </Select>
          <Input
            placeholder="Resource type (patient, order, …)"
            value={filter.resource_type}
            onChange={(e) => setFilter({ ...filter, resource_type: e.target.value })}
          />
          <Select value={filter.break_glass} onChange={(e) => setFilter({ ...filter, break_glass: e.target.value })}>
            <option value="">Any access</option>
            <option value="true">Break-glass only</option>
            <option value="false">Normal only</option>
          </Select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="text-left px-5 py-3">When</th>
                <th className="text-left px-5 py-3">Actor</th>
                <th className="text-left px-5 py-3">Action</th>
                <th className="text-left px-5 py-3">Resource</th>
                <th className="text-left px-5 py-3">Patient</th>
                <th className="text-left px-5 py-3">Detail</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={6} className="px-5 py-6 text-slate-400">Loading…</td></tr>}
              {!loading && rows.length === 0 && (
                <tr><td colSpan={6} className="px-5 py-12 text-center text-slate-400">No audit rows.</td></tr>
              )}
              {!loading && rows.map((r) => (
                <tr key={r.id} className={`border-t border-slate-100 ${r.break_glass ? "bg-orange-50/30" : ""}`}>
                  <td className="px-5 py-2 text-xs text-slate-500 whitespace-nowrap">
                    <div>{new Date(r.ts).toLocaleString()}</div>
                    <div className="text-slate-400">{fmtAgo(r.ts)}</div>
                  </td>
                  <td className="px-5 py-2">
                    <div className="text-sm">#{r.actor_user_id ?? "—"}</div>
                    <div className="text-[11px] text-slate-500">{r.actor_role || "—"}</div>
                  </td>
                  <td className="px-5 py-2">
                    <span className={`text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-full font-bold ${ACTION_TONE[r.action] || "bg-slate-100 text-slate-600"}`}>
                      {r.action}
                    </span>
                    {r.break_glass && (
                      <span className="ml-2 text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full font-bold bg-orange-100 text-orange-700">
                        break-glass
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-2">
                    <div className="text-sm font-medium">{r.resource_type}</div>
                    <div className="text-[11px] text-slate-500 font-mono">{r.resource_id || ""}</div>
                  </td>
                  <td className="px-5 py-2 text-sm text-slate-600">{r.patient_id ?? "—"}</td>
                  <td className="px-5 py-2 text-xs text-slate-600 max-w-md truncate">
                    {r.reason && <div className="text-rose-700 font-semibold">{r.reason}</div>}
                    {r.detail && <code>{JSON.stringify(r.detail)}</code>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
