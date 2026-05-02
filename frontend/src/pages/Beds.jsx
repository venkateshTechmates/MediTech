import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, fmtAgo } from "../api";
import { useRealtime } from "../realtime";
import { Card, PageHeader, StatusChip, Button, Select, ExportMenu } from "../components/ui";

const BED_COLUMNS = [
  { key: "code", header: "Bed" },
  { key: "ward", header: "Ward", get: (b) => b.ward?.name || "" },
  { key: "status", header: "Status" },
  { key: "patient", header: "Patient", get: (b) => b.patient ? `${b.patient.first_name} ${b.patient.last_name}` : "" },
  { key: "notes", header: "Notes" },
];

const STATUS_BG = {
  available: "bg-emerald-50 border-emerald-200",
  occupied: "bg-tertiary-fixed border-tertiary/30",
  cleaning: "bg-blue-50 border-blue-200",
  maintenance: "bg-slate-100 border-slate-200 opacity-60",
};

export default function Beds() {
  const [wards, setWards] = useState([]);
  const [beds, setBeds] = useState([]);
  const [patients, setPatients] = useState([]);
  const [pending, setPending] = useState([]);
  const [filterWard, setFilterWard] = useState("");
  const [params] = useSearchParams();
  const admitFor = params.get("admit_for");

  const load = async () => {
    const [w, b, p, pa] = await Promise.all([
      api.get("/wards"),
      api.get("/beds", { params: filterWard ? { ward_id: filterWard } : {} }),
      api.get("/patients", { params: { status: "active", limit: 200 } }),
      api.get("/admissions/pending"),
    ]);
    setWards(w.data); setBeds(b.data); setPatients(p.data); setPending(pa.data);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [filterWard]);

  // Live: refresh on bed events + admission requests.
  useRealtime("meditech.bed", () => load());
  useRealtime("meditech.admission.requested", () => load());
  useRealtime("meditech.patient.workflow.changed", () => load());

  const totals = { total: 0, occupied: 0, available: 0, cleaning: 0, maintenance: 0 };
  beds.forEach((b) => { totals.total++; totals[b.status]++; });

  const assignBed = async (bed) => {
    // Prefer the prefilled admit-for patient. Otherwise pull from pending list, then active patients.
    const candidates = [
      ...(admitFor ? [{ id: Number(admitFor), label: `#${admitFor} (admit pending)` }] : []),
      ...pending.map((p) => ({ id: p.id, label: `${p.name} (${p.mrn}) — ADMIT_PENDING` })),
      ...patients.filter((p) => !pending.some((pp) => pp.id === p.id))
                .map((p) => ({ id: p.id, label: `${p.first_name} ${p.last_name} (${p.mrn})` })),
    ];
    const seen = new Set(); const uniq = [];
    for (const c of candidates) { if (!seen.has(c.id)) { seen.add(c.id); uniq.push(c); } }
    const default_ = admitFor || (pending[0]?.id);
    const pid = prompt(
      `Assign bed ${bed.code}.\nEnter patient ID:\n\n` +
      uniq.map((c) => `${c.id}: ${c.label}`).join("\n"),
      default_ ? String(default_) : ""
    );
    if (!pid) return;
    await api.post(`/beds/${bed.id}/assign`, { patient_id: Number(pid) });
    load();
  };
  const release = async (bed) => { await api.post(`/beds/${bed.id}/release`); load(); };
  const ready = async (bed) => { await api.post(`/beds/${bed.id}/ready`); load(); };

  return (
    <>
      <PageHeader
        eyebrow="IPD"
        title="Bed Management"
        subtitle={`${totals.total} beds · ${totals.occupied} occupied · ${totals.available} available`}
        actions={<ExportMenu filename="beds" title="Beds" columns={BED_COLUMNS} rows={beds} />}
      />

      {pending.length > 0 && (
        <Card className="mb-6 border-l-4 border-l-amber-500 bg-amber-50/40">
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined text-amber-700">pending_actions</span>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm text-amber-900">
                {pending.length} pending admit{pending.length === 1 ? "" : "s"} waiting on a bed
              </p>
              <ul className="mt-1 space-y-0.5 text-xs text-amber-900">
                {pending.map((p) => (
                  <li key={p.id} className="truncate">
                    <span className="font-mono">#{p.id}</span> · {p.name} ({p.mrn})
                    {p.ward_requested ? ` → ${p.ward_requested}` : ""}
                    <span className="text-amber-700/80"> · waiting {fmtAgo(p.phase_changed_at)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          ["Total", totals.total, "bed", "bg-teal-50 text-primary"],
          ["Occupied", totals.occupied, "person_pin", "bg-tertiary-fixed text-tertiary"],
          ["Available", totals.available, "check_circle", "bg-emerald-50 text-emerald-600"],
          ["Cleaning / Maint.", totals.cleaning + totals.maintenance, "cleaning_services", "bg-blue-50 text-blue-600"],
        ].map(([label, val, icon, cls]) => (
          <Card key={label}>
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${cls}`}>
                <span className="material-symbols-outlined">{icon}</span>
              </div>
              <div>
                <p className="text-xs text-slate-500">{label}</p>
                <p className="font-display text-2xl font-semibold">{val}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card className="mb-6">
        <h3 className="font-display text-lg font-semibold mb-4">Ward Overview</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {wards.map((w) => {
            const pct = w.capacity ? Math.round((w.occupied / w.capacity) * 100) : 0;
            return (
              <div key={w.id} className="space-y-1.5">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{w.name}</span>
                  <span className={`font-bold ${pct >= 85 ? "text-rose-600" : pct >= 65 ? "text-amber-600" : "text-primary"}`}>
                    {pct}% · {w.occupied}/{w.capacity}
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${pct >= 85 ? "bg-rose-500" : pct >= 65 ? "bg-amber-500" : "bg-primary"}`}
                    style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card className="!p-0">
        <div className="p-4 flex gap-3 border-b border-slate-100">
          <Select value={filterWard} onChange={(e) => setFilterWard(e.target.value)}>
            <option value="">All wards</option>
            {wards.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </Select>
        </div>
        <div className="p-5 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {beds.map((b) => (
            <div key={b.id} className={`p-3 rounded-lg border ${STATUS_BG[b.status]} flex flex-col gap-2`}>
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold">{b.code}</span>
                <StatusChip status={b.status} />
              </div>
              <p className="text-[11px] text-slate-500">{b.ward?.name}</p>
              {b.patient && (
                <p className="text-xs font-medium">{b.patient.first_name} {b.patient.last_name}</p>
              )}
              <div className="flex gap-1 mt-1">
                {b.status === "available" && (
                  <Button variant="ghost" className="!px-2 !py-1 !text-[11px]" onClick={() => assignBed(b)}>Assign</Button>
                )}
                {b.status === "occupied" && (
                  <Button variant="ghost" className="!px-2 !py-1 !text-[11px]" onClick={() => release(b)}>Release</Button>
                )}
                {b.status === "cleaning" && (
                  <Button variant="ghost" className="!px-2 !py-1 !text-[11px]" onClick={() => ready(b)}>Mark ready</Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
