// Reusable export helpers — CSV (browser-native), XLSX (SheetJS), PDF (jsPDF + autotable).
//
// Column shape:
//   { key: "patient_name", header: "Patient", get?: (row) => string }
//
// Each helper takes `{ filename, columns, rows, title? }`.

import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const cell = (col, row) => {
  const v = col.get ? col.get(row) : row[col.key];
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString();
  return String(v);
};

const stamp = () => new Date().toISOString().slice(0, 10);

const downloadBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

const csvEscape = (v) => {
  const s = String(v ?? "");
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function exportCSV({ filename = "export", columns, rows }) {
  const head = columns.map((c) => csvEscape(c.header)).join(",");
  const body = rows.map((r) => columns.map((c) => csvEscape(cell(c, r))).join(",")).join("\n");
  const csv = "﻿" + head + "\n" + body; // BOM so Excel detects UTF-8
  downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `${filename}-${stamp()}.csv`);
}

export function exportXLSX({ filename = "export", columns, rows, title }) {
  const data = [
    columns.map((c) => c.header),
    ...rows.map((r) => columns.map((c) => cell(c, r))),
  ];
  const ws = XLSX.utils.aoa_to_sheet(data);
  ws["!cols"] = columns.map((c) => ({ wch: Math.max(c.header.length + 2, 14) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, (title || "Sheet1").slice(0, 31));
  XLSX.writeFile(wb, `${filename}-${stamp()}.xlsx`);
}

export function exportPDF({ filename = "export", columns, rows, title }) {
  const doc = new jsPDF({ orientation: columns.length > 5 ? "landscape" : "portrait" });
  const pageTitle = title || filename;
  doc.setFontSize(14);
  doc.text(pageTitle, 14, 16);
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text(`Generated ${new Date().toLocaleString()} — ${rows.length} record${rows.length === 1 ? "" : "s"}`, 14, 22);
  doc.setTextColor(0);

  autoTable(doc, {
    startY: 28,
    head: [columns.map((c) => c.header)],
    body: rows.map((r) => columns.map((c) => cell(c, r))),
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [13, 148, 136], textColor: 255 }, // teal-600
    alternateRowStyles: { fillColor: [248, 250, 252] },        // slate-50
    margin: { left: 14, right: 14 },
  });

  doc.save(`${filename}-${stamp()}.pdf`);
}

export const EXPORTERS = {
  csv:  { label: "CSV",   icon: "description",  fn: exportCSV  },
  xlsx: { label: "Excel", icon: "table_chart",  fn: exportXLSX },
  pdf:  { label: "PDF",   icon: "picture_as_pdf", fn: exportPDF },
};
