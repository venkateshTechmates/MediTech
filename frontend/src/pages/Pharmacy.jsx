import { useEffect, useState } from "react";
import { api, fmtMoney } from "../api";
import { Card, PageHeader, StatusChip, Button, Input, ExportMenu } from "../components/ui";

const PHARMACY_COLUMNS = [
  { key: "sku", header: "SKU" },
  { key: "name", header: "Drug" },
  { key: "form", header: "Form" },
  { key: "strength", header: "Strength" },
  { key: "on_hand", header: "On hand" },
  { key: "reorder_level", header: "Reorder level" },
  { key: "unit_price", header: "Unit price", get: (i) => Number(i.unit_price ?? 0).toFixed(2) },
];

export default function Pharmacy() {
  const [items, setItems] = useState([]);
  const [q, setQ] = useState("");
  const [lowOnly, setLowOnly] = useState(false);

  const load = () => {
    const params = {};
    if (q) params.q = q;
    if (lowOnly) params.low_stock = true;
    api.get("/pharmacy/items", { params }).then((r) => setItems(r.data));
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [lowOnly]);

  const adjust = async (id, delta) => {
    await api.post(`/pharmacy/items/${id}/adjust`, { delta });
    load();
  };

  const lowCount = items.filter((i) => i.on_hand <= i.reorder_level).length;

  return (
    <>
      <PageHeader
        eyebrow="Pharmacy"
        title="Inventory"
        subtitle={`${items.length} items · ${lowCount} below reorder level`}
        actions={<ExportMenu filename="pharmacy" title="Pharmacy Inventory" columns={PHARMACY_COLUMNS} rows={items} />}
      />

      <Card className="!p-0">
        <div className="p-4 flex flex-wrap gap-3 items-center border-b border-slate-100">
          <form onSubmit={(e) => { e.preventDefault(); load(); }} className="flex gap-2 flex-1">
            <Input placeholder="Search drug name…" value={q} onChange={(e) => setQ(e.target.value)} className="flex-1" />
            <Button type="submit" variant="secondary">Search</Button>
          </form>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
            Low stock only
          </label>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="text-left px-5 py-3">SKU</th>
              <th className="text-left px-5 py-3">Drug</th>
              <th className="text-left px-5 py-3">Form</th>
              <th className="text-left px-5 py-3">Strength</th>
              <th className="text-right px-5 py-3">On hand</th>
              <th className="text-right px-5 py-3">Reorder</th>
              <th className="text-right px-5 py-3">Unit price</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map((it) => {
              const low = it.on_hand <= it.reorder_level;
              return (
                <tr key={it.id} className={`border-t border-slate-100 ${low ? "bg-amber-50/40" : ""}`}>
                  <td className="px-5 py-3 font-mono text-xs text-slate-500">{it.sku}</td>
                  <td className="px-5 py-3 font-medium">{it.name}</td>
                  <td className="px-5 py-3 text-slate-600 capitalize">{it.form}</td>
                  <td className="px-5 py-3 text-slate-600">{it.strength}</td>
                  <td className={`px-5 py-3 text-right font-semibold ${low ? "text-amber-700" : ""}`}>{it.on_hand}</td>
                  <td className="px-5 py-3 text-right text-slate-500">{it.reorder_level}</td>
                  <td className="px-5 py-3 text-right">{fmtMoney(it.unit_price)}</td>
                  <td className="px-5 py-3 text-right space-x-1">
                    <button className="text-rose-600 text-xs font-semibold px-2" onClick={() => adjust(it.id, -10)}>−10</button>
                    <button className="text-emerald-600 text-xs font-semibold px-2" onClick={() => adjust(it.id, 100)}>+100</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </>
  );
}
