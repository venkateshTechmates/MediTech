import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { Card, PageHeader, Button, Input, Select, Field } from "../components/ui";

export default function AdmitPatient() {
  const navigate = useNavigate();
  const [doctors, setDoctors] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState(null);
  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    dob: "",
    gender: "female",
    ward: "",
    room: "",
    attending_id: "",
    notes: "",
  });

  useEffect(() => {
    api.get("/doctors").then((r) => setDoctors(r.data));
  }, []);

  const update = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErr(null);
    try {
      const payload = {
        ...form,
        attending_id: form.attending_id ? Number(form.attending_id) : null,
      };
      const { data } = await api.post("/patients", payload);
      navigate(`/patients/${data.id}`);
    } catch (e) {
      setErr(e.response?.data?.detail || "Failed to admit patient");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHeader eyebrow="Admissions" title="Admit Patient" subtitle="Register a new admission or outpatient" />
      <form onSubmit={onSubmit} className="max-w-3xl">
        <Card>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field label="First name">
              <Input required value={form.first_name} onChange={update("first_name")} />
            </Field>
            <Field label="Last name">
              <Input required value={form.last_name} onChange={update("last_name")} />
            </Field>
            <Field label="Date of birth">
              <Input type="date" required value={form.dob} onChange={update("dob")} />
            </Field>
            <Field label="Gender">
              <Select value={form.gender} onChange={update("gender")}>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </Select>
            </Field>
            <Field label="Ward (leave blank for outpatient)">
              <Input value={form.ward} onChange={update("ward")} placeholder="e.g. 4B" />
            </Field>
            <Field label="Room">
              <Input value={form.room} onChange={update("room")} placeholder="e.g. 12" />
            </Field>
            <Field label="Attending physician">
              <Select value={form.attending_id} onChange={update("attending_id")}>
                <option value="">— Unassigned —</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.full_name} ({d.specialty})
                  </option>
                ))}
              </Select>
            </Field>
            <div className="md:col-span-2">
              <Field label="Admission notes">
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
            <Button variant="secondary" type="button" onClick={() => navigate(-1)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Admitting…" : "Admit Patient"}
            </Button>
          </div>
        </Card>
      </form>
    </>
  );
}
