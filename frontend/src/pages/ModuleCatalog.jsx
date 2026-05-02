import { useState } from "react";
import { Link } from "react-router-dom";
import { CATEGORIES, ALL_MODULES } from "../modulesCatalog";
import { Card, PageHeader, Input } from "../components/ui";

export default function ModuleCatalog() {
  const [q, setQ] = useState("");
  const filtered = q
    ? ALL_MODULES.filter((m) => m.name.toLowerCase().includes(q.toLowerCase()))
    : null;

  const wiredCount = ALL_MODULES.filter((m) => m.wired).length;

  return (
    <>
      <PageHeader
        eyebrow="Catalog"
        title="All Modules"
        subtitle={`${ALL_MODULES.length} modules · ${wiredCount} fully wired · the rest are design-system shells driven by the same backend data`}
      />

      <div className="mb-6 max-w-md">
        <Input placeholder="Search 180+ modules…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {filtered ? (
        <Card className="!p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="text-left px-5 py-3">Module</th>
                <th className="text-left px-5 py-3">Category</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => (
                <tr key={m.slug} className="border-t border-slate-100 hover:bg-teal-50/40">
                  <td className="px-5 py-3 font-medium">
                    {m.name} {m.wired && <span className="ml-2 text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded">live</span>}
                  </td>
                  <td className="px-5 py-3 text-slate-600">{m.category}</td>
                  <td className="px-5 py-3 text-right">
                    <Link to={m.route} className="text-primary text-xs font-semibold hover:underline">Open →</Link>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={3} className="px-5 py-12 text-center text-slate-400">No modules match.</td></tr>
              )}
            </tbody>
          </table>
        </Card>
      ) : (
        <div className="space-y-8">
          {CATEGORIES.map((cat) => (
            <div key={cat.id}>
              <div className="flex items-center gap-3 mb-3">
                <div className={`p-2 rounded-lg ${cat.color}`}>
                  <span className="material-symbols-outlined">{cat.icon}</span>
                </div>
                <div>
                  <h2 className="font-display text-lg font-semibold">{cat.title}</h2>
                  <p className="text-xs text-slate-500">{cat.items.length} modules</p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {cat.items.map((m) => (
                  <Link to={m.route} key={m.slug}>
                    <Card className="hover:shadow-lg transition-shadow cursor-pointer !p-4">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium leading-snug">{m.name}</p>
                        {m.wired && (
                          <span className="text-[9px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded shrink-0">
                            live
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 truncate">{m.slug}</p>
                    </Card>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
