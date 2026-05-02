import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, fmtDate, fmtMoney } from "../api";
import { Card, PageHeader, StatusChip, Button, Select, ExportMenu } from "../components/ui";

const INVOICE_COLUMNS = [
  { key: "number", header: "Invoice #" },
  { key: "patient", header: "Patient", get: (i) => i.patient ? `${i.patient.first_name} ${i.patient.last_name}` : "" },
  { key: "issued_at", header: "Issued", get: (i) => i.issued_at ? new Date(i.issued_at).toLocaleString() : "" },
  { key: "subtotal", header: "Subtotal", get: (i) => Number(i.subtotal ?? 0).toFixed(2) },
  { key: "tax", header: "Tax", get: (i) => Number(i.tax ?? 0).toFixed(2) },
  { key: "total", header: "Total", get: (i) => Number(i.total ?? 0).toFixed(2) },
  { key: "payment_method", header: "Method" },
  { key: "status", header: "Status" },
  { key: "paid_at", header: "Paid", get: (i) => i.paid_at ? new Date(i.paid_at).toLocaleString() : "" },
];

export default function Invoices() {
  const [status, setStatus] = useState("");
  const [items, setItems] = useState([]);

  useEffect(() => {
    const params = status ? { status } : {};
    api.get("/invoices", { params }).then((r) => setItems(r.data));
  }, [status]);

  return (
    <>
      <PageHeader
        eyebrow="Billing"
        title="Invoices"
        subtitle={`${items.length} record${items.length === 1 ? "" : "s"}`}
        actions={
          <>
            <ExportMenu
              filename="invoices"
              title="Invoices"
              columns={INVOICE_COLUMNS}
              rows={items}
            />
            <Link to="/billing/invoices/new">
              <Button>
                <span className="material-symbols-outlined text-[18px]">add</span>
                New Invoice
              </Button>
            </Link>
          </>
        }
      />

      <Card className="!p-0">
        <div className="p-4 flex gap-3 border-b border-slate-100">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="issued">Issued</option>
            <option value="paid">Paid</option>
            <option value="void">Void</option>
            <option value="draft">Draft</option>
          </Select>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="text-left px-5 py-3">Invoice #</th>
              <th className="text-left px-5 py-3">Patient</th>
              <th className="text-left px-5 py-3">Issued</th>
              <th className="text-left px-5 py-3">Total</th>
              <th className="text-left px-5 py-3">Method</th>
              <th className="text-left px-5 py-3">Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id} className="border-t border-slate-100 hover:bg-teal-50/40">
                <td className="px-5 py-3 font-mono text-xs">{i.number}</td>
                <td className="px-5 py-3">
                  {i.patient ? `${i.patient.first_name} ${i.patient.last_name}` : "—"}
                </td>
                <td className="px-5 py-3 text-slate-600">{fmtDate(i.issued_at)}</td>
                <td className="px-5 py-3 font-semibold">{fmtMoney(i.total)}</td>
                <td className="px-5 py-3 text-slate-600">{i.payment_method || "—"}</td>
                <td className="px-5 py-3"><StatusChip status={i.status} /></td>
                <td className="px-5 py-3 text-right">
                  <Link to={`/billing/invoices/${i.id}`} className="text-primary text-xs font-semibold hover:underline">
                    Open →
                  </Link>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan={7} className="px-5 py-12 text-center text-slate-400">No invoices.</td></tr>
            )}
          </tbody>
        </table>
      </Card>
    </>
  );
}
