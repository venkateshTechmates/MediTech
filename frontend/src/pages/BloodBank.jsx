import { useEffect, useState, useMemo } from "react";
import { api, fmtDate } from "../api";
import { Card, PageHeader, StatusChip, Select, ExportMenu } from "../components/ui";

const BLOOD_COLUMNS = [
  { key: "unit_code", header: "Unit" },
  { key: "blood_type", header: "Type" },
  { key: "component", header: "Component" },
  { key: "expires_at", header: "Expires", get: (u) => u.expires_at ? new Date(u.expires_at).toLocaleString() : "" },
  { key: "status", header: "Status" },
];

const TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export default function BloodBank() {
  const [units, setUnits] = useState([]);
  const [filter, setFilter] = useState({ blood_type: "", status: "" });

  useEffect(() => {
    const params = {};
    if (filter.blood_type) params.blood_type = filter.blood_type;
    if (filter.status) params.status = filter.status;
    api.get("/blood-units", { params }).then((r) => setUnits(r.data));
  }, [filter]);

  const summary = useMemo(() => {
    const m = {};
    units.forEach((u) => {
      m[u.blood_type] = m[u.blood_type] || { available: 0, reserved: 0, issued: 0, expired: 0 };
      m[u.blood_type][u.status] = (m[u.blood_type][u.status] || 0) + 1;
    });
    return m;
  }, [units]);

  return (
    <>
      <PageHeader
        eyebrow="Diagnostics"
        title="Blood Bank"
        subtitle={`${units.length} units in inventory`}
        actions={<ExportMenu filename="blood-bank" title="Blood Bank Inventory" columns={BLOOD_COLUMNS} rows={units} />}
      />

      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3 mb-6">
        {TYPES.map((t) => {
          const s = summary[t] || {};
          const avail = s.available || 0;
          return (
            <Card key={t} className="text-center">
              <p className="font-display text-2xl font-bold text-tertiary">{t}</p>
              <p className={`font-display text-2xl font-semibold ${avail < 3 ? "text-rose-600" : ""}`}>{avail}</p>
              <p className="text-[10px] text-slate-500 uppercase tracking-wider">available</p>
            </Card>
          );
        })}
      </div>

      <Card className="!p-0">
        <div className="p-4 flex gap-3 border-b border-slate-100">
          <Select value={filter.blood_type} onChange={(e) => setFilter({ ...filter, blood_type: e.target.value })}>
            <option value="">All types</option>
            {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </Select>
          <Select value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}>
            <option value="">All statuses</option>
            <option value="available">Available</option>
            <option value="reserved">Reserved</option>
            <option value="issued">Issued</option>
            <option value="expired">Expired</option>
          </Select>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="text-left px-5 py-3">Unit</th>
              <th className="text-left px-5 py-3">Type</th>
              <th className="text-left px-5 py-3">Component</th>
              <th className="text-left px-5 py-3">Expires</th>
              <th className="text-left px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {units.map((u) => (
              <tr key={u.id} className="border-t border-slate-100">
                <td className="px-5 py-3 font-mono text-xs">{u.unit_code}</td>
                <td className="px-5 py-3 font-bold text-tertiary">{u.blood_type}</td>
                <td className="px-5 py-3 text-slate-600 capitalize">{u.component}</td>
                <td className="px-5 py-3 text-slate-500">{fmtDate(u.expires_at)}</td>
                <td className="px-5 py-3"><StatusChip status={u.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
