import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, fmtAgo } from "../api";
import { Card, PageHeader, StatusChip, Button } from "../components/ui";
import ActionQueue from "../components/ActionQueue";
import { useRealtime } from "../realtime";

const categoryColor = {
  clinical: "border-teal-200",
  diagnostics: "border-blue-200",
  finance: "border-tertiary-fixed",
  operations: "border-amber-200",
};
const categoryDot = {
  clinical: "bg-primary",
  diagnostics: "bg-blue-500",
  finance: "bg-tertiary",
  operations: "bg-amber-500",
};

const kpiIconMap = {
  "OT Utilization": ["medical_information", "bg-teal-50 text-primary"],
  "Bed Occupancy": ["bed", "bg-blue-50 text-blue-600"],
  "Revenue Today": ["payments", "bg-tertiary-fixed text-tertiary"],
};

export default function Dashboard() {
  const [data, setData] = useState(null);

  const load = () => api.get("/dashboard/summary").then((r) => setData(r.data));
  useEffect(() => { load(); }, []);

  // Live: refresh KPIs whenever a workflow phase or ADT event fires.
  useRealtime("meditech.patient.workflow.changed", load);
  useRealtime("meditech.adt", load);

  if (!data) return <div className="text-slate-500">Loading…</div>;

  return (
    <>
      <PageHeader
        title="Hospital Overview"
        subtitle="Real-time status of Meditech General Facility"
        actions={
          <>
            <Button variant="secondary">
              <span className="material-symbols-outlined text-[18px]">download</span>
              Export Report
            </Button>
            <Link to="/patients/new">
              <Button>
                <span className="material-symbols-outlined text-[18px]">add</span>
                Admit Patient
              </Button>
            </Link>
          </>
        }
      />

      {/* v3 §2.2 — per-role action queue, top of dashboard */}
      <div className="mb-6">
        <ActionQueue />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {data.kpis.map((k) => {
          const [icon, iconCls] = kpiIconMap[k.label] ?? ["analytics", "bg-slate-100 text-slate-600"];
          return (
            <Card key={k.label} className="md:col-span-4 relative overflow-hidden">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <p className="text-xs text-on-surface-variant mb-1">{k.label}</p>
                  <h3 className="font-display text-2xl font-semibold">{k.value}</h3>
                </div>
                <div className={`p-2 rounded-lg ${iconCls}`}>
                  <span className="material-symbols-outlined">{icon}</span>
                </div>
              </div>
              {k.progress != null && (
                <div className="w-full bg-slate-100 h-2 rounded-full mb-3">
                  <div
                    className="bg-primary h-full rounded-full"
                    style={{ width: `${Math.round(k.progress * 100)}%` }}
                  />
                </div>
              )}
              {k.delta && (
                <p className="text-xs text-on-surface-variant">{k.delta}</p>
              )}
            </Card>
          );
        })}

        {/* OT Status */}
        <Card className="md:col-span-8 !p-0 flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 flex justify-between items-center">
            <h2 className="font-display text-lg font-semibold">Status & Availability</h2>
            <span className="px-2 py-1 rounded bg-teal-50 text-primary text-[10px] font-bold uppercase tracking-wider">
              Operating Theatres
            </span>
          </div>
          <div className="p-5 grid grid-cols-2 lg:grid-cols-3 gap-4">
            {data.operating_theatres.map((ot) => (
              <div
                key={ot.code}
                className={`p-4 rounded-xl border border-slate-100 flex flex-col gap-2 ${
                  ot.status === "occupied" ? "bg-white shadow-sm" : "bg-surface-container-low"
                } ${ot.status === "maintenance" ? "opacity-60" : ""}`}
              >
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-700">{ot.code}</span>
                  <StatusChip status={ot.status} />
                </div>
                {ot.status === "occupied" ? (
                  <>
                    <div className="flex items-center gap-2 text-slate-500 text-xs">
                      <span className="material-symbols-outlined text-[16px]">person</span>
                      <span>{ot.doctor}</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {ot.procedure} (EST {ot.est_minutes_remaining}m)
                    </div>
                  </>
                ) : ot.status === "maintenance" ? (
                  <div className="flex items-center gap-2 text-slate-500 text-xs">
                    <span className="material-symbols-outlined text-[16px]">build</span>
                    {ot.procedure}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-slate-500 text-xs">
                    <span className="material-symbols-outlined text-[16px]">cleaning_services</span>
                    Last service {fmtAgo(ot.last_service_at)}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>

        {/* Activity Feed */}
        <Card className="md:col-span-4 !p-0 flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="font-display text-lg font-semibold">Recent Activity</h2>
          </div>
          <div className="p-5 flex-1 max-h-[420px] overflow-y-auto space-y-5">
            {data.activity.map((e) => (
              <div key={e.id} className={`relative pl-6 border-l-2 ${categoryColor[e.category] || "border-slate-200"}`}>
                <div
                  className={`absolute -left-[9px] top-0 h-4 w-4 rounded-full ${
                    categoryDot[e.category] || "bg-slate-400"
                  } border-2 border-white`}
                />
                <p className="text-sm font-bold">{e.title}</p>
                <p className="text-sm text-slate-500">{e.body}</p>
                <span className="text-[10px] text-slate-400 mt-1 block">
                  {fmtAgo(e.ts)} • {e.category}
                </span>
              </div>
            ))}
          </div>
        </Card>

        {/* Insights & Trend */}
        <Card className="md:col-span-12">
          <div className="flex flex-col lg:flex-row gap-8">
            <div className="lg:w-1/3">
              <h3 className="font-display text-lg font-semibold mb-2">Facility Insights</h3>
              <p className="text-sm text-on-surface-variant mb-4">
                Patient throughput is up by 12% compared to last quarter. Average wait time in ER is{" "}
                {data.insights.avg_er_wait_minutes} minutes.
              </p>
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="h-10 w-10 rounded-lg bg-teal-50 flex items-center justify-center text-primary">
                    <span className="material-symbols-outlined">timer</span>
                  </div>
                  <div>
                    <p className="text-sm font-bold">{data.insights.avg_er_wait_minutes}m Avg Wait</p>
                    <p className="text-[11px] text-slate-400">Emergency Room</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="h-10 w-10 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600">
                    <span className="material-symbols-outlined">groups</span>
                  </div>
                  <div>
                    <p className="text-sm font-bold">{data.insights.active_staff} Active Staff</p>
                    <p className="text-[11px] text-slate-400">Main Building</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="lg:w-2/3 h-48 relative overflow-hidden rounded-xl bg-slate-50 border border-slate-100">
              <div className="absolute inset-0 flex items-end px-4 gap-1">
                {(data.insights.revenue_trend || []).map((p, i) => {
                  const max = Math.max(...data.insights.revenue_trend.map((x) => x.revenue), 1);
                  const h = Math.max(8, (p.revenue / max) * 100);
                  return (
                    <div
                      key={i}
                      className="flex-1 bg-primary/40 rounded-t-sm"
                      style={{ height: `${h}%` }}
                      title={`${p.day}: $${Math.round(p.revenue)}`}
                    />
                  );
                })}
              </div>
              <div className="absolute inset-x-0 top-2 flex justify-center">
                <p className="text-xs font-bold text-slate-400 bg-white/80 backdrop-blur px-3 py-1 rounded-full border border-slate-200">
                  Revenue · last 12 days
                </p>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
