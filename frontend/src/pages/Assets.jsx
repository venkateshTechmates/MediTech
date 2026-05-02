import { useEffect, useState } from "react";
import { api, fmtDate } from "../api";
import { Card, PageHeader, StatusChip, Select, ExportMenu } from "../components/ui";

const ASSET_COLUMNS = [
  { key: "tag", header: "Tag" },
  { key: "name", header: "Name" },
  { key: "category", header: "Category" },
  { key: "location", header: "Location" },
  { key: "status", header: "Status" },
  { key: "last_service_at", header: "Last service", get: (a) => a.last_service_at ? new Date(a.last_service_at).toLocaleString() : "" },
  { key: "next_service_at", header: "Next service", get: (a) => a.next_service_at ? new Date(a.next_service_at).toLocaleString() : "" },
];

export default function Assets() {
  const [list, setList] = useState([]);
  const [cat, setCat] = useState("");

  useEffect(() => {
    api.get("/assets", { params: cat ? { category: cat } : {} }).then((r) => setList(r.data));
  }, [cat]);

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Assets & Devices"
        subtitle={`${list.length} assets tracked`}
        actions={<ExportMenu filename="assets" title="Assets & Devices" columns={ASSET_COLUMNS} rows={list} />}
      />

      <Card className="!p-0">
        <div className="p-4 border-b border-slate-100">
          <Select value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">All categories</option>
            <option value="medical_device">Medical Device</option>
            <option value="iot">IoT</option>
            <option value="facility">Facility</option>
          </Select>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="text-left px-5 py-3">Tag</th>
              <th className="text-left px-5 py-3">Name</th>
              <th className="text-left px-5 py-3">Category</th>
              <th className="text-left px-5 py-3">Location</th>
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-left px-5 py-3">Last Service</th>
              <th className="text-left px-5 py-3">Next Service</th>
            </tr>
          </thead>
          <tbody>
            {list.map((a) => (
              <tr key={a.id} className="border-t border-slate-100">
                <td className="px-5 py-3 font-mono text-xs">{a.tag}</td>
                <td className="px-5 py-3 font-medium">{a.name}</td>
                <td className="px-5 py-3 text-slate-600 capitalize">{a.category.replace("_", " ")}</td>
                <td className="px-5 py-3 text-slate-600">{a.location}</td>
                <td className="px-5 py-3"><StatusChip status={a.status === "operational" ? "active" : a.status} /></td>
                <td className="px-5 py-3 text-slate-500">{fmtDate(a.last_service_at)}</td>
                <td className="px-5 py-3 text-slate-500">{fmtDate(a.next_service_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
