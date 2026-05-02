import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { Card, PageHeader, StatusChip, Button, Input, Select, ExportMenu } from "../components/ui";
import PhaseChip from "../components/PhaseChip";
import { useRealtime } from "../realtime";

const PATIENT_COLUMNS = [
  { key: "mrn", header: "MRN" },
  { key: "name", header: "Patient", get: (p) => `${p.first_name} ${p.last_name}` },
  { key: "dob", header: "DOB" },
  { key: "gender", header: "Gender" },
  { key: "workflow_phase", header: "Phase" },
  { key: "status", header: "Status" },
  { key: "ward", header: "Ward" },
  { key: "room", header: "Room" },
  { key: "attending", header: "Attending", get: (p) => p.attending?.full_name || "" },
  { key: "admitted_at", header: "Admitted" },
  { key: "discharged_at", header: "Discharged" },
];

export default function Patients() {
  const [patients, setPatients] = useState([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");

  const load = () => {
    const params = {};
    if (q) params.q = q;
    if (status) params.status = status;
    api.get("/patients", { params }).then((r) => setPatients(r.data));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  // Live refresh on ADT events and workflow phase changes.
  useRealtime("meditech.adt", () => load());
  useRealtime("meditech.patient.workflow.changed", () => load());

  return (
    <>
      <PageHeader
        eyebrow="Clinical"
        title="Patients"
        subtitle={`${patients.length} record${patients.length === 1 ? "" : "s"}`}
        actions={
          <>
            <ExportMenu
              filename="patients"
              title="Patients"
              columns={PATIENT_COLUMNS}
              rows={patients}
            />
            <Link to="/patients/new">
              <Button>
                <span className="material-symbols-outlined text-[18px]">add</span>
                Admit Patient
              </Button>
            </Link>
          </>
        }
      />

      <Card className="!p-0">
        <div className="p-4 flex gap-3 border-b border-slate-100">
          <form
            className="flex gap-2 flex-1"
            onSubmit={(e) => {
              e.preventDefault();
              load();
            }}
          >
            <Input
              placeholder="Search by name or MRN…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="flex-1"
            />
            <Button variant="secondary" type="submit">
              Search
            </Button>
          </form>
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="outpatient">Outpatient</option>
            <option value="discharged">Discharged</option>
          </Select>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
            <tr>
              <th className="text-left px-5 py-3">MRN</th>
              <th className="text-left px-5 py-3">Patient</th>
              <th className="text-left px-5 py-3">Phase</th>
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-left px-5 py-3">Ward / Room</th>
              <th className="text-left px-5 py-3">Attending</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {patients.map((p) => (
              <tr
                key={p.id}
                className="border-t border-slate-100 hover:bg-teal-50/40 transition-colors"
              >
                <td className="px-5 py-3 font-mono text-xs text-slate-500">{p.mrn}</td>
                <td className="px-5 py-3 font-medium">
                  {p.first_name} {p.last_name}
                </td>
                <td className="px-5 py-3">
                  <PhaseChip phase={p.workflow_phase} since={p.phase_changed_at} compact />
                </td>
                <td className="px-5 py-3">
                  <StatusChip status={p.status} />
                </td>
                <td className="px-5 py-3 text-slate-600">
                  {p.ward ? `${p.ward} · ${p.room || "—"}` : "—"}
                </td>
                <td className="px-5 py-3 text-slate-600">{p.attending?.full_name || "—"}</td>
                <td className="px-5 py-3 text-right">
                  <Link to={`/patients/${p.id}`} className="text-primary text-xs font-semibold hover:underline">
                    View →
                  </Link>
                </td>
              </tr>
            ))}
            {patients.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                  No patients found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    </>
  );
}
