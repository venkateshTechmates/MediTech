import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, fmtDate } from "../api";
import { Card, PageHeader, StatusChip, Button, Input, Select, ExportMenu } from "../components/ui";

const APPT_COLUMNS = [
  { key: "scheduled_at", header: "When", get: (a) => a.scheduled_at ? new Date(a.scheduled_at).toLocaleString() : "" },
  { key: "patient", header: "Patient", get: (a) => a.patient ? `${a.patient.first_name} ${a.patient.last_name}` : "" },
  { key: "doctor", header: "Doctor", get: (a) => a.doctor?.full_name || "" },
  { key: "reason", header: "Reason" },
  { key: "status", header: "Status" },
];

export default function Appointments() {
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [status, setStatus] = useState("");
  const [appts, setAppts] = useState([]);

  const load = () => {
    const params = {};
    if (date) params.date = date;
    if (status) params.status = status;
    api.get("/appointments", { params }).then((r) => setAppts(r.data));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, status]);

  const transition = async (id, next) => {
    await api.patch(`/appointments/${id}`, { status: next });
    load();
  };

  return (
    <>
      <PageHeader
        eyebrow="Schedule"
        title="Appointments"
        subtitle={`${appts.length} for ${date || "all dates"}`}
        actions={
          <>
            <ExportMenu
              filename="appointments"
              title={`Appointments ${date || ""}`.trim()}
              columns={APPT_COLUMNS}
              rows={appts}
            />
            <Link to="/appointments/new">
              <Button>
                <span className="material-symbols-outlined text-[18px]">add</span>
                New Appointment
              </Button>
            </Link>
          </>
        }
      />

      <Card className="!p-0">
        <div className="p-4 flex flex-wrap gap-3 border-b border-slate-100 items-center">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="checked_in">Checked in</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </Select>
          <Button variant="ghost" type="button" onClick={() => { setDate(""); setStatus(""); }}>
            Clear
          </Button>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
            <tr>
              <th className="text-left px-5 py-3">When</th>
              <th className="text-left px-5 py-3">Patient</th>
              <th className="text-left px-5 py-3">Doctor</th>
              <th className="text-left px-5 py-3">Reason</th>
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-right px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {appts.map((a) => (
              <tr key={a.id} className="border-t border-slate-100 hover:bg-teal-50/40">
                <td className="px-5 py-3">{fmtDate(a.scheduled_at)}</td>
                <td className="px-5 py-3">
                  {a.patient ? (
                    <Link className="font-medium hover:underline" to={`/patients/${a.patient.id}`}>
                      {a.patient.first_name} {a.patient.last_name}
                    </Link>
                  ) : "—"}
                </td>
                <td className="px-5 py-3 text-slate-600">{a.doctor?.full_name || "—"}</td>
                <td className="px-5 py-3 text-slate-600">{a.reason}</td>
                <td className="px-5 py-3"><StatusChip status={a.status} /></td>
                <td className="px-5 py-3 text-right space-x-2">
                  {a.status === "scheduled" && (
                    <>
                      <button onClick={() => transition(a.id, "checked_in")} className="text-amber-700 text-xs font-semibold hover:underline">Check in</button>
                      <button onClick={() => transition(a.id, "cancelled")} className="text-rose-600 text-xs font-semibold hover:underline">Cancel</button>
                    </>
                  )}
                  {a.status === "checked_in" && (
                    <button onClick={() => transition(a.id, "completed")} className="text-emerald-700 text-xs font-semibold hover:underline">Complete</button>
                  )}
                </td>
              </tr>
            ))}
            {appts.length === 0 && (
              <tr><td colSpan={6} className="px-5 py-12 text-center text-slate-400">No appointments.</td></tr>
            )}
          </tbody>
        </table>
      </Card>
    </>
  );
}
