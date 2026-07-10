export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function exportToCsv(filename: string, rows: Record<string, unknown>[]) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const escape = (val: unknown) => {
    const s = val === null || val === undefined ? "" : String(val);
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = [
    headers.join(","),
    ...rows.map((row) => headers.map((h) => escape(row[h])).join(",")),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/** Opens a printable window pre-set to print (browser -> Save as PDF). */
export function printHtmlDocument(title: string, bodyHtml: string) {
  const win = window.open("", "_blank", "width=800,height=900");
  if (!win) return;
  win.document.write(`<!doctype html><html><head><title>${title}</title>
    <style>
      body{font-family:Inter,Arial,sans-serif;color:#1e1b4b;padding:48px;max-width:640px;margin:0 auto;}
      h1{color:#4f46e5;margin:0 0 4px;font-size:24px;}
      .muted{color:#64748b;font-size:13px;}
      table{width:100%;border-collapse:collapse;margin-top:24px;}
      td,th{padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:left;font-size:14px;}
      th{color:#64748b;font-weight:600;text-transform:uppercase;font-size:11px;letter-spacing:.05em;}
      .total{font-size:20px;font-weight:700;color:#4f46e5;}
      .badge{display:inline-block;padding:4px 12px;border-radius:999px;background:#e0e7ff;color:#4338ca;font-size:12px;font-weight:600;}
    </style></head><body>${bodyHtml}</body></html>`);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 300);
}
