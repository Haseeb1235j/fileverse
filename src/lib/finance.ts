// FileVerse — finance document helpers (receipts, CSV, statements)

export function generateReceiptNumber(): string {
  const ts = Date.now().toString(36).toUpperCase()
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase()
  return `FV-${ts}-${rand}`
}

export function formatMoney(amount: number, currency = 'INR'): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(Number(amount) || 0)
  } catch {
    return `${currency} ${(Number(amount) || 0).toFixed(2)}`
  }
}

export function buildCsv(rows: Record<string, unknown>[], columns: { key: string; label: string }[]): string {
  const head = columns.map((c) => escapeCsv(c.label)).join(',')
  const body = rows
    .map((r) => columns.map((c) => escapeCsv(r[c.key] ?? '')).join(','))
    .join('\n')
  return `${head}\n${body}`
}

function escapeCsv(value: unknown): string {
  const s = String(value ?? '')
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

export function buildReceiptHtml(opts: {
  receiptNo: string
  productName: string
  amount: number
  currency: string
  platformFee: number
  sellerEarning: number
  buyerName: string
  sellerName: string
  date: string
}): string {
  return `<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${opts.receiptNo}</title>
  <style>
    body{font-family:-apple-system,Segoe UI,Roboto,Inter,sans-serif;background:#0b0f1a;color:#e5e7eb;margin:0;padding:40px}
    .card{max-width:680px;margin:0 auto;background:#111827;border:1px solid #1f2937;border-radius:14px;padding:32px}
    h1{font-size:22px;margin:0 0 4px;color:#fff}
    .sub{color:#9ca3af;font-size:13px;margin-bottom:24px}
    table{width:100%;border-collapse:collapse;margin-top:12px}
    td{padding:10px 0;border-bottom:1px solid #1f2937;font-size:14px}
    td.r{text-align:right;font-variant-numeric:tabular-nums}
    .tot{font-weight:600;color:#fff;font-size:16px}
    .badge{display:inline-block;background:#312e81;color:#c7d2fe;padding:4px 10px;border-radius:999px;font-size:11px;letter-spacing:.06em;text-transform:uppercase}
  </style></head><body>
  <div class="card">
    <span class="badge">FileVerse Receipt</span>
    <h1 style="margin-top:12px">Receipt ${opts.receiptNo}</h1>
    <div class="sub">Issued ${opts.date}</div>
    <table>
      <tr><td>Buyer</td><td class="r">${escapeHtml(opts.buyerName)}</td></tr>
      <tr><td>Seller</td><td class="r">${escapeHtml(opts.sellerName)}</td></tr>
      <tr><td>Product</td><td class="r">${escapeHtml(opts.productName)}</td></tr>
      <tr><td>Amount</td><td class="r">${formatMoney(opts.amount, opts.currency)}</td></tr>
      <tr><td>Platform fee</td><td class="r">${formatMoney(opts.platformFee, opts.currency)}</td></tr>
      <tr><td>Seller earning</td><td class="r tot">${formatMoney(opts.sellerEarning, opts.currency)}</td></tr>
    </table>
    <p style="font-size:12px;color:#6b7280;margin-top:24px">This receipt was issued by FileVerse for a digital product purchase. Keep it for your records.</p>
  </div></body></html>`
}

export function buildSellerStatementHtml(opts: {
  storeName: string
  range: string
  grossSales: number
  platformFee: number
  netEarnings: number
  currency: string
  rows: { date: string; product: string; amount: number; fee: number; net: number }[]
}): string {
  const rows = opts.rows
    .map(
      (r) => `<tr>
      <td>${escapeHtml(r.date)}</td>
      <td>${escapeHtml(r.product)}</td>
      <td style="text-align:right">${formatMoney(r.amount, opts.currency)}</td>
      <td style="text-align:right">${formatMoney(r.fee, opts.currency)}</td>
      <td style="text-align:right">${formatMoney(r.net, opts.currency)}</td>
    </tr>`,
    )
    .join('')
  return `<!doctype html><html><head><meta charset="utf-8"><title>Seller Statement — ${opts.storeName}</title>
  <style>
    body{font-family:-apple-system,Segoe UI,Roboto,Inter,sans-serif;background:#0b0f1a;color:#e5e7eb;margin:0;padding:40px}
    .card{max-width:840px;margin:0 auto;background:#111827;border:1px solid #1f2937;border-radius:14px;padding:32px}
    h1{margin:0 0 4px;color:#fff;font-size:22px}
    .sub{color:#9ca3af;font-size:13px;margin-bottom:24px}
    table{width:100%;border-collapse:collapse;margin-top:12px;font-size:13px}
    th,td{padding:10px;border-bottom:1px solid #1f2937;text-align:left}
    th{color:#9ca3af;font-weight:500;text-transform:uppercase;font-size:11px;letter-spacing:.06em}
    .tot{display:flex;gap:24px;margin-top:24px;flex-wrap:wrap}
    .tot div{background:#0b0f1a;border:1px solid #1f2937;padding:14px 16px;border-radius:10px;min-width:160px}
    .tot .l{color:#9ca3af;font-size:11px;text-transform:uppercase;letter-spacing:.06em}
    .tot .v{color:#fff;font-size:18px;font-weight:600;margin-top:4px}
  </style></head><body>
  <div class="card">
    <h1>Seller Statement — ${escapeHtml(opts.storeName)}</h1>
    <div class="sub">Period: ${escapeHtml(opts.range)}</div>
    <table>
      <thead><tr><th>Date</th><th>Product</th><th>Amount</th><th>Platform fee</th><th>Net</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="5" style="text-align:center;color:#6b7280">No sales in this period.</td></tr>'}</tbody>
    </table>
    <div class="tot">
      <div><div class="l">Gross sales</div><div class="v">${formatMoney(opts.grossSales, opts.currency)}</div></div>
      <div><div class="l">Platform fees</div><div class="v">${formatMoney(opts.platformFee, opts.currency)}</div></div>
      <div><div class="l">Net earnings</div><div class="v">${formatMoney(opts.netEarnings, opts.currency)}</div></div>
    </div>
  </div></body></html>`
}

function escapeHtml(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) => {
    switch (c) {
      case '&': return '&amp;'
      case '<': return '&lt;'
      case '>': return '&gt;'
      case '"': return '&quot;'
      case "'": return '&#39;'
    }
    return c
  })
}
