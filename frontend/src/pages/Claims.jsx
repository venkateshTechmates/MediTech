import { useEffect, useState } from "react";
import { api, fmtMoney, fmtDate } from "../api";
import { Card, PageHeader, StatusChip, Button, Select, ExportMenu } from "../components/ui";

const CLAIM_COLUMNS = [
  { key: "id", header: "Claim ID", get: (c) => `CLM-${c.id}` },
  { key: "invoice_id", header: "Invoice", get: (c) => `INV #${c.invoice_id}` },
  { key: "payer", header: "Payer" },
  { key: "amount", header: "Amount", get: (c) => Number(c.amount ?? 0).toFixed(2) },
  { key: "submitted_at", header: "Submitted", get: (c) => c.submitted_at ? new Date(c.submitted_at).toLocaleString() : "" },
  { key: "status", header: "Status" },
  { key: "notes", header: "Notes" },
];

export default function Claims() {
  const [list, setList] = useState([]);
  const [status, setStatus] = useState("");

  const load = () => api.get("/claims", { params: status ? { status } : {} }).then((r) => setList(r.data));
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [status]);

  const update = async (id, next) => {
    await api.patch(`/claims/${id}`, { status: next });
    load();
  };

  const stats = {
    submitted: list.filter((c) => c.status === "submitted").length,
    approved: list.filter((c) => c.status === "approved").length,
    denied: list.filter((c) => c.status === "denied").length,
    paid: list.filter((c) => c.status === "paid").length,
  };

  return (
    <>
      <PageHeader
        eyebrow="Finance"
        title="Insurance Claims"
        actions={<ExportMenu filename="claims" title="Insurance Claims" columns={CLAIM_COLUMNS} rows={list} />}
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          ["Submitted", stats.submitted, "outbox", "bg-blue-50 text-blue-600"],
          ["Approved", stats.approved, "task_alt", "bg-emerald-50 text-emerald-600"],
          ["Denied", stats.denied, "block", "bg-rose-50 text-rose-600"],
          ["Paid", stats.paid, "paid", "bg-teal-50 text-primary"],
        ].map(([l, v, ic, c]) => (
          <Card key={l}>
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${c}`}><span className="material-symbols-outlined">{ic}</span></div>
              <div>
                <p className="text-xs text-slate-500">{l}</p>
                <p className="font-display text-2xl font-semibold">{v}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card className="!p-0">
        <div className="p-4 border-b border-slate-100">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="submitted">Submitted</option>
            <option value="approved">Approved</option>
            <option value="denied">Denied</option>
            <option value="paid">Paid</option>
          </Select>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="text-left px-5 py-3">Claim ID</th>
              <th className="text-left px-5 py-3">Invoice</th>
              <th className="text-left px-5 py-3">Payer</th>
              <th className="text-right px-5 py-3">Amount</th>
              <th className="text-left px-5 py-3">Submitted</th>
              <th className="text-left px-5 py-3">Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id} className="border-t border-slate-100">
                <td className="px-5 py-3 font-mono text-xs">CLM-{c.id}</td>
                <td className="px-5 py-3 text-slate-600">INV #{c.invoice_id}</td>
                <td className="px-5 py-3 font-medium">{c.payer}</td>
                <td className="px-5 py-3 text-right font-semibold">{fmtMoney(c.amount)}</td>
                <td className="px-5 py-3 text-slate-500">{fmtDate(c.submitted_at)}</td>
                <td className="px-5 py-3"><StatusChip status={c.status} /></td>
                <td className="px-5 py-3 text-right space-x-2">
                  {c.status === "submitted" && (
                    <>
                      <button onClick={() => update(c.id, "approved")} className="text-emerald-700 text-xs font-semibold hover:underline">Approve</button>
                      <button onClick={() => update(c.id, "denied")} className="text-rose-600 text-xs font-semibold hover:underline">Deny</button>
                    </>
                  )}
                  {c.status === "approved" && (
                    <button onClick={() => update(c.id, "paid")} className="text-primary text-xs font-semibold hover:underline">Mark Paid</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
