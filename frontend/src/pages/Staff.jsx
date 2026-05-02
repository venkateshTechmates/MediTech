import { useEffect, useState } from "react";
import { api } from "../api";
import { Card, PageHeader, Select, ExportMenu } from "../components/ui";

const STAFF_COLUMNS = [
  { key: "full_name", header: "Name" },
  { key: "role", header: "Role" },
  { key: "department", header: "Department" },
  { key: "shift", header: "Shift" },
  { key: "on_duty", header: "On duty", get: (s) => (s.on_duty ? "yes" : "no") },
  { key: "email", header: "Email" },
];

const roleColor = {
  nurse: "bg-teal-50 text-primary",
  tech: "bg-blue-50 text-blue-700",
  admin: "bg-indigo-50 text-indigo-700",
  porter: "bg-amber-50 text-amber-700",
  pharmacist: "bg-rose-50 text-rose-700",
  doctor: "bg-emerald-50 text-emerald-700",
};

export default function Staff() {
  const [staff, setStaff] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [dept, setDept] = useState("");
  const [duty, setDuty] = useState("");

  useEffect(() => {
    const params = {};
    if (dept) params.department = dept;
    if (duty !== "") params.on_duty = duty === "true";
    api.get("/staff", { params }).then((r) => setStaff(r.data));
    api.get("/doctors").then((r) => setDoctors(r.data));
  }, [dept, duty]);

  const departments = [...new Set(staff.map((s) => s.department))];

  return (
    <>
      <PageHeader
        eyebrow="Workforce"
        title="Staff Directory"
        subtitle={`${staff.length + doctors.length} people · ${staff.filter((s) => s.on_duty).length} staff on duty`}
        actions={<ExportMenu filename="staff" title="Staff Directory" columns={STAFF_COLUMNS} rows={staff} />}
      />

      <Card className="mb-6">
        <h3 className="font-display text-lg font-semibold mb-3">Medical Staff (Doctors)</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {doctors.map((d) => (
            <div key={d.id} className="flex items-center gap-3 p-3 rounded-lg border border-slate-100 bg-surface-container-low">
              <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-semibold">
                {d.full_name.split(" ").slice(-1)[0][0]}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{d.full_name}</p>
                <p className="text-xs text-slate-500 truncate">{d.specialty}</p>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700">doctor</span>
            </div>
          ))}
        </div>
      </Card>

      <Card className="!p-0">
        <div className="p-4 flex gap-3 border-b border-slate-100">
          <Select value={dept} onChange={(e) => setDept(e.target.value)}>
            <option value="">All departments</option>
            {departments.map((d) => <option key={d} value={d}>{d}</option>)}
          </Select>
          <Select value={duty} onChange={(e) => setDuty(e.target.value)}>
            <option value="">Any</option>
            <option value="true">On duty</option>
            <option value="false">Off duty</option>
          </Select>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="text-left px-5 py-3">Name</th>
              <th className="text-left px-5 py-3">Role</th>
              <th className="text-left px-5 py-3">Department</th>
              <th className="text-left px-5 py-3">Shift</th>
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-left px-5 py-3">Email</th>
            </tr>
          </thead>
          <tbody>
            {staff.map((s) => (
              <tr key={s.id} className="border-t border-slate-100">
                <td className="px-5 py-3 font-medium">{s.full_name}</td>
                <td className="px-5 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${roleColor[s.role] || "bg-slate-100 text-slate-600"}`}>
                    {s.role}
                  </span>
                </td>
                <td className="px-5 py-3 text-slate-600">{s.department}</td>
                <td className="px-5 py-3 text-slate-600 capitalize">{s.shift}</td>
                <td className="px-5 py-3">
                  <span className={`text-xs font-semibold ${s.on_duty ? "text-emerald-700" : "text-slate-400"}`}>
                    {s.on_duty ? "● On duty" : "○ Off duty"}
                  </span>
                </td>
                <td className="px-5 py-3 text-slate-500 text-xs">{s.email || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
