import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { Card, PageHeader } from "../components/ui";

export default function OperationsHub() {
  const [data, setData] = useState({});

  useEffect(() => {
    Promise.all([
      api.get("/dashboard/summary"),
      api.get("/wards"),
      api.get("/er/visits"),
      api.get("/transport"),
      api.get("/staff", { params: { on_duty: true } }),
      api.get("/lab/orders"),
      api.get("/billing/summary"),
      api.get("/blood-units", { params: { status: "available" } }),
    ]).then(([dash, wards, er, transport, staff, lab, billing, blood]) => {
      setData({
        dash: dash.data, wards: wards.data,
        er: er.data, transport: transport.data,
        staff: staff.data, lab: lab.data,
        billing: billing.data, blood: blood.data,
      });
    });
  }, []);

  if (!data.dash) return <div className="text-slate-500">Loading…</div>;

  const totalBeds = data.wards.reduce((s, w) => s + w.capacity, 0);
  const occupied = data.wards.reduce((s, w) => s + w.occupied, 0);
  const erWaiting = data.er.filter((v) => v.status === "waiting").length;
  const transportPending = data.transport.filter((t) => t.status === "pending").length;
  const labPending = data.lab.filter((l) => l.status !== "resulted" && l.status !== "cancelled").length;

  const tiles = [
    ["Beds occupied", `${occupied}/${totalBeds}`, "/beds", "bed", "bg-teal-50 text-primary"],
    ["ER waiting", erWaiting, "/er", "emergency", "bg-rose-50 text-rose-600"],
    ["Lab pending", labPending, "/lab", "biotech", "bg-blue-50 text-blue-600"],
    ["Transport pending", transportPending, "/transport", "local_shipping", "bg-amber-50 text-amber-600"],
    ["Staff on duty", data.staff.length, "/staff", "badge", "bg-indigo-50 text-indigo-600"],
    ["Blood units avail.", data.blood.length, "/blood-bank", "bloodtype", "bg-rose-50 text-tertiary"],
    ["Open claims", data.billing.open_claims, "/claims", "verified_user", "bg-emerald-50 text-emerald-600"],
    ["Pending revenue", `$${Math.round(data.billing.pending_payments).toLocaleString()}`, "/billing", "payments", "bg-tertiary-fixed text-tertiary"],
  ];

  return (
    <>
      <PageHeader eyebrow="Hospital" title="Operations Command" subtitle="Cross-departmental real-time view" />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {tiles.map(([label, val, to, icon, cls]) => (
          <Link to={to} key={label}>
            <Card className="hover:shadow-lg transition-shadow cursor-pointer">
              <div className="flex justify-between items-start mb-2">
                <div className={`p-2 rounded-lg ${cls}`}>
                  <span className="material-symbols-outlined">{icon}</span>
                </div>
              </div>
              <p className="text-xs text-slate-500">{label}</p>
              <p className="font-display text-2xl font-semibold mt-1">{val}</p>
            </Card>
          </Link>
        ))}
      </div>

      <Card>
        <h3 className="font-display text-lg font-semibold mb-4">Live Activity</h3>
        <div className="space-y-3">
          {data.dash.activity.slice(0, 6).map((e) => (
            <div key={e.id} className="flex items-start gap-3 text-sm">
              <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2" />
              <div className="flex-1">
                <p className="font-medium">{e.title}</p>
                <p className="text-slate-500">{e.body}</p>
              </div>
              <span className="text-[11px] text-slate-400 capitalize">{e.category}</span>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
