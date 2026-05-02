import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, fmtMoney } from "../api";
import { Card, PageHeader, Button, Input, Select, Field } from "../components/ui";

export default function NewInvoice() {
  const navigate = useNavigate();
  const [patients, setPatients] = useState([]);
  const [form, setForm] = useState({
    patient_id: "",
    tax_rate: 0.07,
    items: [{ description: "Consultation", quantity: 1, unit_price: 150 }],
  });
  const [err, setErr] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.get("/patients", { params: { limit: 200 } }).then((r) => setPatients(r.data));
  }, []);

  const updateItem = (idx, k, v) =>
    setForm((f) => ({
      ...f,
      items: f.items.map((it, i) => (i === idx ? { ...it, [k]: v } : it)),
    }));

  const addItem = () =>
    setForm((f) => ({
      ...f,
      items: [...f.items, { description: "", quantity: 1, unit_price: 0 }],
    }));

  const removeItem = (idx) =>
    setForm((f) => ({ ...f, items: f.items.filter((_, i) => i !== idx) }));

  const subtotal = form.items.reduce(
    (s, it) => s + Number(it.quantity || 0) * Number(it.unit_price || 0),
    0
  );
  const tax = subtotal * Number(form.tax_rate || 0);
  const total = subtotal + tax;

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr(null);
    setSubmitting(true);
    try {
      const { data } = await api.post("/invoices", {
        patient_id: Number(form.patient_id),
        tax_rate: Number(form.tax_rate),
        items: form.items.map((i) => ({
          description: i.description,
          quantity: Number(i.quantity),
          unit_price: Number(i.unit_price),
        })),
      });
      navigate(`/billing/invoices/${data.id}`);
    } catch (e) {
      setErr(e.response?.data?.detail || "Failed to create invoice");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHeader eyebrow="Billing" title="New Invoice" />
      <form onSubmit={onSubmit} className="max-w-3xl">
        <Card>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
            <Field label="Patient">
              <Select required value={form.patient_id} onChange={(e) => setForm({ ...form, patient_id: e.target.value })}>
                <option value="">— Select patient —</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>{p.first_name} {p.last_name} ({p.mrn})</option>
                ))}
              </Select>
            </Field>
            <Field label="Tax rate">
              <Input
                type="number"
                step="0.01"
                value={form.tax_rate}
                onChange={(e) => setForm({ ...form, tax_rate: e.target.value })}
              />
            </Field>
          </div>

          <h4 className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant mb-3">Line Items</h4>
          <div className="space-y-3">
            {form.items.map((it, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-3 items-end">
                <div className="col-span-6">
                  <Field label="Description">
                    <Input value={it.description} onChange={(e) => updateItem(idx, "description", e.target.value)} required />
                  </Field>
                </div>
                <div className="col-span-2">
                  <Field label="Qty">
                    <Input type="number" step="0.01" value={it.quantity} onChange={(e) => updateItem(idx, "quantity", e.target.value)} />
                  </Field>
                </div>
                <div className="col-span-3">
                  <Field label="Unit price">
                    <Input type="number" step="0.01" value={it.unit_price} onChange={(e) => updateItem(idx, "unit_price", e.target.value)} />
                  </Field>
                </div>
                <div className="col-span-1 pb-2">
                  {form.items.length > 1 && (
                    <button type="button" onClick={() => removeItem(idx)} className="text-rose-500 hover:bg-rose-50 p-2 rounded">
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          <Button variant="ghost" type="button" onClick={addItem} className="mt-2">
            <span className="material-symbols-outlined text-[18px]">add</span>
            Add line
          </Button>

          <div className="mt-6 border-t border-slate-100 pt-4 space-y-1 text-sm">
            <Row k="Subtotal" v={fmtMoney(subtotal)} />
            <Row k="Tax" v={fmtMoney(tax)} />
            <Row k="Total" v={<span className="font-display text-xl font-semibold">{fmtMoney(total)}</span>} />
          </div>

          {err && <p className="text-rose-600 text-sm mt-4">{err}</p>}

          <div className="flex justify-end gap-3 mt-6">
            <Button variant="secondary" type="button" onClick={() => navigate(-1)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Issuing…" : "Issue Invoice"}
            </Button>
          </div>
        </Card>
      </form>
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
