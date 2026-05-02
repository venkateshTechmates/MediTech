import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { Card, PageHeader, Button, Input, Select, Field } from "../components/ui";

export default function NewAppointment() {
  const navigate = useNavigate();
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState(null);
  const [form, setForm] = useState({
    patient_id: "",
    doctor_id: "",
    scheduled_at: "",
    reason: "",
    notes: "",
  });

  useEffect(() => {
    api.get("/doctors").then((r) => setDoctors(r.data));
    api.get("/patients", { params: { limit: 200 } }).then((r) => setPatients(r.data));
  }, []);

  const update = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErr(null);
    try {
      await api.post("/appointments", {
        patient_id: Number(form.patient_id),
        doctor_id: Number(form.doctor_id),
        scheduled_at: new Date(form.scheduled_at).toISOString(),
        reason: form.reason,
        notes: form.notes || null,
      });
      navigate("/appointments");
    } catch (e) {
      setErr(e.response?.data?.detail || "Failed to create appointment");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHeader eyebrow="Schedule" title="New Appointment" />
      <form onSubmit={onSubmit} className="max-w-2xl">
        <Card>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field label="Patient">
              <Select required value={form.patient_id} onChange={update("patient_id")}>
                <option value="">— Select patient —</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>{p.first_name} {p.last_name} ({p.mrn})</option>
                ))}
              </Select>
            </Field>
            <Field label="Doctor">
              <Select required value={form.doctor_id} onChange={update("doctor_id")}>
                <option value="">— Select doctor —</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>{d.full_name} ({d.specialty})</option>
                ))}
              </Select>
            </Field>
            <Field label="When">
              <Input type="datetime-local" required value={form.scheduled_at} onChange={update("scheduled_at")} />
            </Field>
            <Field label="Reason">
              <Input required value={form.reason} onChange={update("reason")} placeholder="Follow-up consult" />
            </Field>
            <div className="md:col-span-2">
              <Field label="Notes">
                <textarea
                  className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none min-h-[80px]"
                  value={form.notes}
                  onChange={update("notes")}
                />
              </Field>
            </div>
          </div>
          {err && <p className="text-rose-600 text-sm mt-4">{err}</p>}
          <div className="flex justify-end gap-3 mt-6">
            <Button variant="secondary" type="button" onClick={() => navigate(-1)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving…" : "Schedule"}
            </Button>
          </div>
        </Card>
      </form>
    </>
  );
}
