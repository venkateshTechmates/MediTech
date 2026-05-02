import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api, fmtDate, fmtMoney } from "../api";
import { Card, PageHeader, StatusChip, Button, Select } from "../components/ui";

export default function InvoiceDetail() {
  const { id } = useParams();
  const [inv, setInv] = useState(null);
  const [method, setMethod] = useState("card");
  const [paying, setPaying] = useState(false);

  const load = () => api.get(`/invoices/${id}`).then((r) => setInv(r.data));
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  const pay = async () => {
    setPaying(true);
    try {
      await api.post(`/invoices/${id}/pay`, { payment_method: method });
      await load();
    } finally {
      setPaying(false);
    }
  };

  if (!inv) return <div className="text-slate-500">Loading…</div>;

  return (
    <>
      <PageHeader
        eyebrow="Billing"
        title={`Invoice ${inv.number}`}
        subtitle={`Issued ${fmtDate(inv.issued_at)}`}
        actions={
          <Link to="/billing/invoices">
            <Button variant="secondary">Back to invoices</Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-2 !p-0">
          <div className="px-5 py-4 border-b border-slate-100 flex justify-between items-center">
            <h3 className="font-display text-lg font-semibold">Line Items</h3>
            <StatusChip status={inv.status} />
          </div>
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="text-left px-5 py-2.5">Description</th>
                <th className="text-right px-5 py-2.5">Qty</th>
                <th className="text-right px-5 py-2.5">Unit</th>
                <th className="text-right px-5 py-2.5">Total</th>
              </tr>
            </thead>
            <tbody>
              {inv.items.map((it) => (
                <tr key={it.id} className="border-t border-slate-100">
                  <td className="px-5 py-3">{it.description}</td>
                  <td className="px-5 py-3 text-right">{it.quantity}</td>
                  <td className="px-5 py-3 text-right">{fmtMoney(it.unit_price)}</td>
                  <td className="px-5 py-3 text-right font-semibold">{fmtMoney(it.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-5 py-4 border-t border-slate-100 space-y-1 text-sm">
            <Row k="Subtotal" v={fmtMoney(inv.subtotal)} />
            <Row k="Tax" v={fmtMoney(inv.tax)} />
            <Row k="Total" v={<span className="font-display text-xl font-semibold">{fmtMoney(inv.total)}</span>} />
          </div>
        </Card>

        <Card>
          <h3 className="font-display text-sm font-semibold mb-4 uppercase tracking-wider text-on-surface-variant">
            Payment
          </h3>
          <div className="space-y-3 text-sm">
            <Row k="Status" v={<StatusChip status={inv.status} />} />
            <Row k="Method" v={inv.payment_method || "—"} />
            <Row k="Paid at" v={fmtDate(inv.paid_at)} />
          </div>
          {inv.status !== "paid" && (
            <div className="mt-5 space-y-3">
              <Select value={method} onChange={(e) => setMethod(e.target.value)} className="w-full">
                <option value="card">Card</option>
                <option value="cash">Cash</option>
                <option value="insurance">Insurance</option>
                <option value="transfer">Bank Transfer</option>
              </Select>
              <Button onClick={pay} disabled={paying} className="w-full justify-center">
                {paying ? "Recording…" : "Mark Paid"}
              </Button>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

function Row({ k, v }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-on-surface-variant">{k}</span>
      <span className="font-medium text-right">{v}</span>
    </div>
  );
}
