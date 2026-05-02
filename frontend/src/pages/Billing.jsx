import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, fmtMoney } from "../api";
import { Card, PageHeader, Button } from "../components/ui";

const tileMeta = {
  revenue_today: ["payments", "bg-teal-50 text-primary", "+12%", "trending_up", "text-emerald-600"],
  pending_payments: ["hourglass_empty", "bg-amber-50 text-amber-600", "Needs Action", "info", "text-amber-600"],
  total_collected: ["account_balance_wallet", "bg-indigo-50 text-indigo-600", "FYTD", null, "text-indigo-600"],
  open_claims: ["verified_user", "bg-rose-50 text-rose-600", "Current", null, "text-slate-400"],
};

export default function Billing() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get("/billing/summary").then((r) => setData(r.data));
  }, []);

  if (!data) return <div className="text-slate-500">Loading…</div>;

  const tiles = [
    { key: "revenue_today", label: "Revenue Today", value: fmtMoney(data.revenue_today) },
    { key: "pending_payments", label: "Pending Payments", value: fmtMoney(data.pending_payments) },
    { key: "total_collected", label: "Total Collected", value: fmtMoney(data.total_collected) },
    { key: "open_claims", label: "Insurance Claims", value: data.open_claims },
  ];

  const maxRev = Math.max(...data.revenue_by_month.map((m) => Math.max(m.revenue, m.expenses)), 1);

  return (
    <>
      <PageHeader
        eyebrow="Financial Performance"
        title="Finance Dashboard"
        actions={
          <>
            <Link to="/billing/invoices">
              <Button variant="secondary">
                <span className="material-symbols-outlined text-[18px]">list</span>
                All Invoices
              </Button>
            </Link>
            <Link to="/billing/invoices/new">
              <Button>
                <span className="material-symbols-outlined text-[18px]">add</span>
                New Bill
              </Button>
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
        {tiles.map((t) => {
          const [icon, iconCls, badge, badgeIcon, badgeCls] = tileMeta[t.key];
          return (
            <Card key={t.key}>
              <div className="flex justify-between items-start mb-4">
                <div className={`p-2 rounded-lg ${iconCls}`}>
                  <span className="material-symbols-outlined">{icon}</span>
                </div>
                <span className={`text-xs font-semibold flex items-center gap-1 ${badgeCls}`}>
                  {badgeIcon && <span className="material-symbols-outlined text-xs">{badgeIcon}</span>}
                  {badge}
                </span>
              </div>
              <p className="text-xs text-slate-500">{t.label}</p>
              <p className="font-display text-2xl font-semibold mt-1">{t.value}</p>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2">
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-display text-lg font-semibold">Revenue vs Expenses</h3>
            <div className="flex gap-4">
              <Legend dot="bg-primary" label="Revenue" />
              <Legend dot="bg-slate-300" label="Expenses" />
            </div>
          </div>
          <div className="h-64 flex items-end justify-between gap-3 px-2 relative">
            {data.revenue_by_month.map((m) => (
              <div key={m.month} className="flex-1 flex flex-col items-center gap-1">
                <div className="w-full flex items-end gap-1 h-56">
                  <div
                    className="flex-1 bg-primary/80 rounded-t-sm"
                    style={{ height: `${(m.revenue / maxRev) * 100}%` }}
                    title={`Revenue ${fmtMoney(m.revenue)}`}
                  />
                  <div
                    className="flex-1 bg-slate-300 rounded-t-sm"
                    style={{ height: `${(m.expenses / maxRev) * 100}%` }}
                    title={`Expenses ${fmtMoney(m.expenses)}`}
                  />
                </div>
                <p className="text-[11px] text-slate-400 uppercase">{m.month}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <h3 className="font-display text-lg font-semibold mb-6">Payment Methods</h3>
          <div className="space-y-5">
            {data.payment_methods.length === 0 && (
              <p className="text-sm text-slate-400">No paid invoices yet.</p>
            )}
            {data.payment_methods.map((p) => (
              <div key={p.method}>
                <div className="flex justify-between text-xs font-semibold mb-2">
                  <span className="text-slate-600">{p.method}</span>
                  <span>{p.percent}%</span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full">
                  <div className="bg-primary h-full rounded-full" style={{ width: `${p.percent}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}

function Legend({ dot, label }) {
  return (
    <div className="flex items-center gap-2">
      <span className={`w-3 h-3 rounded-full ${dot}`} />
      <span className="text-xs font-medium text-slate-500">{label}</span>
    </div>
  );
}
