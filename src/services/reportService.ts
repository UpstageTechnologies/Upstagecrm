import {
  ConnectedAppId,
  CustomerRecord,
  KadaiAppCustomer,
  OrderRecord,
  ProductItem,
  PurchaseInvoice,
  ReportFormat,
  ReportRange,
  ReportType,
  SaleTransaction,
} from '../types/crm';
import { CONNECTED_APPS_META, scopeCrmDataByApp } from './appScopeService';
import { formatDateShort, formatINR, toMillis } from './crmRepository';

export interface ReportInput {
  shopName: string;
  ownerName: string;
  app: ConnectedAppId;
  range: ReportRange;
  reportType: ReportType;
  customers: CustomerRecord[];
  kadaiCustomers: KadaiAppCustomer[];
  sales: SaleTransaction[];
  orders: OrderRecord[];
  products: ProductItem[];
  purchases: PurchaseInvoice[];
}

export interface ReportPaymentRow {
  mode: string;
  count: number;
  amount: number;
  pct: number;
}

export interface ReportProductRow {
  name: string;
  qty: number;
  revenue: number;
}

export interface ReportSnapshot {
  shopName: string;
  ownerName: string;
  app: ConnectedAppId;
  appName: string;
  range: ReportRange;
  rangeLabel: string;
  generatedAtLabel: string;
  grossSales: number;
  netProfit: number;
  marginPct: number;
  billCount: number;
  avgBillValue: number;
  khataDueTotal: number;
  dueCustomersCount: number;
  customerCount: number;
  kadaiUsersCount: number;
  ordersCount: number;
  pendingOrdersCount: number;
  ordersTotalValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  purchaseCount: number;
  purchaseTotal: number;
  paymentBreakdown: ReportPaymentRow[];
  topProducts: ReportProductRow[];
  topCustomers: CustomerRecord[];
  dueCustomers: CustomerRecord[];
  filteredSales: SaleTransaction[];
  filteredOrders: OrderRecord[];
  lowStockItems: ProductItem[];
}

export const REPORT_RANGE_LABELS: Record<ReportRange, string> = {
  today: 'Today',
  '7d': 'Last 7 Days',
  '30d': 'Last 30 Days',
  all: 'All Time',
};

export const REPORT_TYPE_META: Record<
  ReportType,
  { id: ReportType; label: string; shortLabel: string; icon: string; desc: string }
> = {
  executive: {
    id: 'executive',
    label: 'Executive Sales & Profit',
    shortLabel: 'Executive',
    icon: 'chart-box-outline',
    desc: 'Revenue, profit margin, payment modes & top products',
  },
  customers: {
    id: 'customers',
    label: 'Customers & Khata Statement',
    shortLabel: 'Customers',
    icon: 'account-group-outline',
    desc: 'VIP spenders, credit dues, loyalty points & app users',
  },
  sales: {
    id: 'sales',
    label: 'Itemized Sales Register',
    shortLabel: 'Sales Log',
    icon: 'receipt-text-outline',
    desc: 'Bill-by-bill register with customer, mode & margin',
  },
  operations: {
    id: 'operations',
    label: 'Orders & Stock Snapshot',
    shortLabel: 'Ops & Stock',
    icon: 'package-variant-closed',
    desc: 'Pending orders, low stock alerts & purchase spend',
  },
};

export function getRangeCutoffMs(range: ReportRange, nowMs = Date.now()): number {
  if (range === 'all') return 0;
  if (range === 'today') {
    const start = new Date(nowMs);
    start.setHours(0, 0, 0, 0);
    return start.getTime();
  }
  const days = range === '7d' ? 7 : 30;
  return nowMs - days * 24 * 60 * 60 * 1000;
}

export function computeReportSnapshot(input: ReportInput): ReportSnapshot {
  const scoped = scopeCrmDataByApp({
    app: input.app,
    customers: input.customers,
    kadaiCustomers: input.kadaiCustomers,
    sales: input.sales,
    orders: input.orders,
  });

  const cutoff = getRangeCutoffMs(input.range);
  const filteredSales =
    cutoff === 0
      ? scoped.sales
      : scoped.sales.filter((s) => toMillis(s.createdAt) >= cutoff);

  const filteredOrders =
    cutoff === 0
      ? scoped.orders
      : scoped.orders.filter((o) => toMillis(o.createdAt) >= cutoff);

  const filteredPurchases =
    cutoff === 0
      ? input.purchases
      : input.purchases.filter((p) => toMillis(p.createdAt) >= cutoff);

  const grossSales = filteredSales.reduce((acc, s) => acc + Number(s.total || 0), 0);
  const netProfit = filteredSales.reduce((acc, s) => acc + Number(s.profit || 0), 0);
  const billCount = filteredSales.length;
  const avgBillValue = billCount > 0 ? grossSales / billCount : 0;
  const marginPct = grossSales > 0 ? Math.round((netProfit / grossSales) * 1000) / 10 : 0;

  const khataDueTotal = scoped.customers.reduce(
    (acc, c) => acc + Number(c.creditBalance || 0),
    0
  );
  const dueCustomers = [...scoped.customers]
    .filter((c) => Number(c.creditBalance || 0) > 0)
    .sort((a, b) => Number(b.creditBalance || 0) - Number(a.creditBalance || 0));

  const topCustomers = [...scoped.customers]
    .sort((a, b) => Number(b.totalSpent || 0) - Number(a.totalSpent || 0))
    .slice(0, 10);

  const modeMap = new Map<string, { amount: number; count: number }>();
  filteredSales.forEach((s) => {
    const mode = String(s.paymentMode || 'CASH').toUpperCase();
    const cur = modeMap.get(mode) || { amount: 0, count: 0 };
    cur.amount += Number(s.total || 0);
    cur.count += 1;
    modeMap.set(mode, cur);
  });

  const paymentBreakdown: ReportPaymentRow[] = Array.from(modeMap.entries())
    .map(([mode, stats]) => ({
      mode,
      count: stats.count,
      amount: stats.amount,
      pct: grossSales > 0 ? Math.round((stats.amount / grossSales) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const prodMap = new Map<string, ReportProductRow>();
  filteredSales.forEach((s) => {
    (s.items || []).forEach((it) => {
      const name = it.name || it.itemName || 'Product';
      const price = Number(it.salesPrice ?? it.price ?? 0);
      const qty = Number(it.qty || 1);
      const cur = prodMap.get(name) || { name, qty: 0, revenue: 0 };
      cur.qty += qty;
      cur.revenue += price * qty;
      prodMap.set(name, cur);
    });
  });

  const topProducts = Array.from(prodMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  const pendingOrdersCount = filteredOrders.filter((o) => {
    const st = String(o.status || '').toLowerCase();
    return st.includes('pending') || st.includes('verification') || st.includes('preparing');
  }).length;
  const ordersTotalValue = filteredOrders.reduce((acc, o) => acc + Number(o.total || 0), 0);

  const lowStockItems = input.products.filter((p) => p.quantity <= p.lowStockThreshold);
  const outOfStockCount = input.products.filter((p) => p.quantity === 0).length;
  const purchaseTotal = filteredPurchases.reduce((acc, p) => acc + Number(p.total || 0), 0);

  const now = new Date();
  const generatedAtLabel = now.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return {
    shopName: input.shopName || 'Upstage Store',
    ownerName: input.ownerName || 'Owner',
    app: input.app,
    appName: CONNECTED_APPS_META[input.app].name,
    range: input.range,
    rangeLabel: REPORT_RANGE_LABELS[input.range],
    generatedAtLabel,
    grossSales,
    netProfit,
    marginPct,
    billCount,
    avgBillValue,
    khataDueTotal,
    dueCustomersCount: dueCustomers.length,
    customerCount: scoped.customers.length,
    kadaiUsersCount: input.kadaiCustomers.length,
    ordersCount: filteredOrders.length,
    pendingOrdersCount,
    ordersTotalValue,
    lowStockCount: lowStockItems.length,
    outOfStockCount,
    purchaseCount: filteredPurchases.length,
    purchaseTotal,
    paymentBreakdown,
    topProducts,
    topCustomers,
    dueCustomers,
    filteredSales,
    filteredOrders,
    lowStockItems,
  };
}

const escapeCsv = (val: unknown): string => {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
};

export function buildCsvReport(snapshot: ReportSnapshot, reportType: ReportType): string {
  const rows: string[][] = [];
  const metaHeader = [
    ['Store', snapshot.shopName],
    ['App Scope', snapshot.appName],
    ['Period', snapshot.rangeLabel],
    ['Generated At', snapshot.generatedAtLabel],
    [],
  ];
  metaHeader.forEach((r) => rows.push(r));

  if (reportType === 'executive') {
    rows.push(['Metric', 'Value']);
    rows.push(['Gross Sales (INR)', snapshot.grossSales.toFixed(2)]);
    rows.push(['Net Profit (INR)', snapshot.netProfit.toFixed(2)]);
    rows.push(['Profit Margin (%)', String(snapshot.marginPct)]);
    rows.push(['Total Bills', String(snapshot.billCount)]);
    rows.push(['Avg Bill Value (INR)', snapshot.avgBillValue.toFixed(2)]);
    rows.push(['Khata Due Total (INR)', snapshot.khataDueTotal.toFixed(2)]);
    rows.push(['Scoped Customers', String(snapshot.customerCount)]);
    rows.push(['Orders Count', String(snapshot.ordersCount)]);
    rows.push([]);
    rows.push(['Payment Mode', 'Bills', 'Amount (INR)', 'Share (%)']);
    snapshot.paymentBreakdown.forEach((p) => {
      rows.push([p.mode, String(p.count), p.amount.toFixed(2), `${p.pct}%`]);
    });
    rows.push([]);
    rows.push(['Top Product', 'Units Sold', 'Revenue (INR)']);
    snapshot.topProducts.forEach((p) => {
      rows.push([p.name, String(p.qty), p.revenue.toFixed(2)]);
    });
  } else if (reportType === 'customers') {
    rows.push([
      'Customer Name',
      'Phone',
      'Source',
      'Orders',
      'Total Spent (INR)',
      'Khata Due (INR)',
      'Loyalty Points',
      'Tags',
    ]);
    snapshot.topCustomers.forEach((c) => {
      rows.push([
        c.name,
        c.phone,
        c.source || 'pos',
        String(c.totalOrders),
        Number(c.totalSpent || 0).toFixed(2),
        Number(c.creditBalance || 0).toFixed(2),
        String(c.loyaltyPoints || 0),
        (c.tags || []).join(' | '),
      ]);
    });
  } else if (reportType === 'sales') {
    rows.push([
      'Bill No',
      'Date',
      'Customer',
      'Phone',
      'Payment Mode',
      'Items Count',
      'Total (INR)',
      'Profit (INR)',
    ]);
    snapshot.filteredSales.forEach((s) => {
      rows.push([
        s.billNo,
        s.billDate || formatDateShort(s.createdAt),
        s.customerName || 'Walk-in',
        s.customerPhone || '',
        s.paymentMode,
        String((s.items || []).length),
        Number(s.total || 0).toFixed(2),
        Number(s.profit || 0).toFixed(2),
      ]);
    });
  } else {
    rows.push(['Section', 'Reference', 'Detail', 'Status / Qty', 'Amount (INR)']);
    snapshot.filteredOrders.forEach((o) => {
      rows.push([
        'Order',
        `#${o.orderId}`,
        `${o.customerName} (${o.orderType})`,
        o.status,
        Number(o.total || 0).toFixed(2),
      ]);
    });
    snapshot.lowStockItems.forEach((p) => {
      rows.push([
        'Low Stock',
        p.barcode || p.id,
        p.name,
        `${p.quantity} ${p.unitType} (min ${p.lowStockThreshold})`,
        Number(p.salesPrice || 0).toFixed(2),
      ]);
    });
  }

  return rows.map((r) => r.map(escapeCsv).join(',')).join('\n');
}

export function buildFormattedTextReport(
  snapshot: ReportSnapshot,
  reportType: ReportType
): string {
  const title = REPORT_TYPE_META[reportType].label.toUpperCase();
  const lines: string[] = [
    `*UPSTAGE CRM — ${title}*`,
    `Store: ${snapshot.shopName}`,
    `App Scope: ${snapshot.appName}`,
    `Period: ${snapshot.rangeLabel}`,
    `Generated: ${snapshot.generatedAtLabel}`,
    `--------------------------------`,
  ];

  if (reportType === 'executive') {
    lines.push(
      `*FINANCIAL SUMMARY*`,
      `• Gross Sales: ${formatINR(snapshot.grossSales)} (${snapshot.billCount} bills)`,
      `• Net Profit: ${formatINR(snapshot.netProfit)} (${snapshot.marginPct}% margin)`,
      `• Avg Bill Value: ${formatINR(snapshot.avgBillValue)}`,
      `• Khata Receivable: ${formatINR(snapshot.khataDueTotal)} (${snapshot.dueCustomersCount} due)`,
      `• Customers: ${snapshot.customerCount} | Orders: ${snapshot.ordersCount}`
    );

    if (snapshot.paymentBreakdown.length > 0) {
      lines.push(``, `*PAYMENT MODE SPLIT*`);
      snapshot.paymentBreakdown.forEach((p) => {
        lines.push(`• ${p.mode}: ${formatINR(p.amount)} (${p.pct}%, ${p.count} bills)`);
      });
    }

    if (snapshot.topProducts.length > 0) {
      lines.push(``, `*TOP SELLING PRODUCTS*`);
      snapshot.topProducts.slice(0, 5).forEach((p, i) => {
        lines.push(`${i + 1}. ${p.name} — ${p.qty} qty (${formatINR(p.revenue, false)})`);
      });
    }
  } else if (reportType === 'customers') {
    lines.push(
      `*CUSTOMER & KHATA OVERVIEW*`,
      `• Scoped Customers: ${snapshot.customerCount}`,
      `• Kadai App Users: ${snapshot.kadaiUsersCount}`,
      `• Total Khata Due: ${formatINR(snapshot.khataDueTotal)} (${snapshot.dueCustomersCount} accounts)`
    );

    if (snapshot.dueCustomers.length > 0) {
      lines.push(``, `*PENDING KHATA DUES*`);
      snapshot.dueCustomers.slice(0, 8).forEach((c, i) => {
        lines.push(
          `${i + 1}. ${c.name} (+91 ${c.phone}) — Due ${formatINR(c.creditBalance, false)}`
        );
      });
    }

    if (snapshot.topCustomers.length > 0) {
      lines.push(``, `*TOP VIP CUSTOMERS*`);
      snapshot.topCustomers.slice(0, 5).forEach((c, i) => {
        lines.push(
          `${i + 1}. ${c.name} — ${formatINR(c.totalSpent, false)} (${c.totalOrders} orders)`
        );
      });
    }
  } else if (reportType === 'sales') {
    lines.push(
      `*SALES REGISTER SUMMARY*`,
      `• Total Bills: ${snapshot.billCount}`,
      `• Gross Revenue: ${formatINR(snapshot.grossSales)}`,
      `• Net Profit: ${formatINR(snapshot.netProfit)}`,
      ``,
      `*RECENT BILLS*`
    );
    if (snapshot.filteredSales.length === 0) {
      lines.push(`No bills recorded in this period.`);
    } else {
      snapshot.filteredSales.slice(0, 15).forEach((s) => {
        const dt = s.billDate || formatDateShort(s.createdAt);
        const cust = s.customerName || 'Walk-in';
        lines.push(
          `• #${s.billNo} (${dt}) | ${cust} | ${s.paymentMode} | ${formatINR(s.total)}`
        );
      });
    }
  } else {
    lines.push(
      `*OPERATIONS & INVENTORY*`,
      `• Orders: ${snapshot.ordersCount} total (${snapshot.pendingOrdersCount} pending)`,
      `• Orders Value: ${formatINR(snapshot.ordersTotalValue)}`,
      `• Low Stock Alerts: ${snapshot.lowStockCount} (${snapshot.outOfStockCount} out of stock)`,
      `• Purchases: ${snapshot.purchaseCount} bills (${formatINR(snapshot.purchaseTotal)})`
    );
    if (snapshot.lowStockItems.length > 0) {
      lines.push(``, `*LOW / OUT OF STOCK ITEMS*`);
      snapshot.lowStockItems.slice(0, 10).forEach((p) => {
        lines.push(`• ${p.name}: ${p.quantity} ${p.unitType} left`);
      });
    }
  }

  lines.push(``, `_Generated by Upstage CRM_`);
  return lines.join('\n');
}

export function buildReportOutput(
  snapshot: ReportSnapshot,
  reportType: ReportType,
  format: ReportFormat
): string {
  return format === 'csv'
    ? buildCsvReport(snapshot, reportType)
    : buildFormattedTextReport(snapshot, reportType);
}

export interface PdfReportPayload {
  title: string;
  shopName: string;
  appName: string;
  period: string;
  generatedAt: string;
  summaryText: string;
  kpis: Array<{ label: string; value: string; sub: string }>;
  sections: Array<{
    title: string;
    headers: string[];
    rows: string[][];
  }>;
}

export function buildPdfPayload(
  snapshot: ReportSnapshot,
  reportType: ReportType
): PdfReportPayload {
  const title = REPORT_TYPE_META[reportType].label.toUpperCase();
  const summaryText = buildFormattedTextReport(snapshot, reportType);

  let kpis: PdfReportPayload['kpis'] = [];
  let sections: PdfReportPayload['sections'] = [];

  if (reportType === 'executive') {
    kpis = [
      {
        label: 'GROSS SALES',
        value: formatINR(snapshot.grossSales, false),
        sub: `${snapshot.billCount} bills`,
      },
      {
        label: 'NET PROFIT',
        value: formatINR(snapshot.netProfit, false),
        sub: `${snapshot.marginPct}% margin`,
      },
      {
        label: 'AVG BILL VALUE',
        value: formatINR(snapshot.avgBillValue, false),
        sub: `${snapshot.ordersCount} orders`,
      },
      {
        label: 'KHATA RECEIVABLE',
        value: formatINR(snapshot.khataDueTotal, false),
        sub: `${snapshot.dueCustomersCount} accounts`,
      },
    ];
    sections = [
      {
        title: 'Payment Mode Split',
        headers: ['Mode', 'Bills', 'Share', 'Amount'],
        rows: snapshot.paymentBreakdown.map((p) => [
          p.mode,
          String(p.count),
          `${p.pct}%`,
          formatINR(p.amount, false),
        ]),
      },
      {
        title: 'Top Selling Items',
        headers: ['Product', 'Qty Sold', 'Revenue'],
        rows: snapshot.topProducts.map((p, i) => [
          `${i + 1}. ${p.name}`,
          String(p.qty),
          formatINR(p.revenue, false),
        ]),
      },
    ];
  } else if (reportType === 'customers') {
    kpis = [
      {
        label: 'SCOPED CUSTOMERS',
        value: String(snapshot.customerCount),
        sub: `${snapshot.kadaiUsersCount} Kadai app users`,
      },
      {
        label: 'KHATA RECEIVABLE',
        value: formatINR(snapshot.khataDueTotal, false),
        sub: `${snapshot.dueCustomersCount} due accounts`,
      },
    ];
    sections = [
      {
        title: 'Pending Khata Dues',
        headers: ['Customer', 'Phone', 'Orders', 'Balance Due'],
        rows: snapshot.dueCustomers.slice(0, 20).map((c) => [
          c.name,
          `+91 ${c.phone}`,
          String(c.totalOrders),
          formatINR(c.creditBalance, false),
        ]),
      },
      {
        title: 'Top Customers by Spend',
        headers: ['Customer', 'Orders', 'Points', 'Total Spent'],
        rows: snapshot.topCustomers.slice(0, 20).map((c) => [
          c.name,
          String(c.totalOrders),
          `${c.loyaltyPoints} pts`,
          formatINR(c.totalSpent, false),
        ]),
      },
    ];
  } else if (reportType === 'sales') {
    kpis = [
      {
        label: 'TOTAL BILLS',
        value: String(snapshot.billCount),
        sub: snapshot.rangeLabel,
      },
      {
        label: 'GROSS REVENUE',
        value: formatINR(snapshot.grossSales, false),
        sub: `Avg ${formatINR(snapshot.avgBillValue, false)}`,
      },
      {
        label: 'NET PROFIT',
        value: formatINR(snapshot.netProfit, false),
        sub: `${snapshot.marginPct}% margin`,
      },
      {
        label: 'PAYMENT MODES',
        value: String(snapshot.paymentBreakdown.length),
        sub: snapshot.paymentBreakdown[0]?.mode || 'N/A',
      },
    ];
    sections = [
      {
        title: `Sales Register (${snapshot.filteredSales.length} bills)`,
        headers: ['Bill & Date', 'Customer', 'Mode', 'Total'],
        rows: snapshot.filteredSales.slice(0, 50).map((s) => [
          `#${s.billNo} (${s.billDate || formatDateShort(s.createdAt)})`,
          s.customerName || 'Walk-in',
          s.paymentMode,
          formatINR(s.total, false),
        ]),
      },
    ];
  } else {
    kpis = [
      {
        label: 'ORDERS',
        value: String(snapshot.ordersCount),
        sub: `${snapshot.pendingOrdersCount} pending`,
      },
      {
        label: 'ORDERS VALUE',
        value: formatINR(snapshot.ordersTotalValue, false),
        sub: snapshot.rangeLabel,
      },
      {
        label: 'LOW STOCK ITEMS',
        value: String(snapshot.lowStockCount),
        sub: `${snapshot.outOfStockCount} out of stock`,
      },
      {
        label: 'PURCHASES',
        value: formatINR(snapshot.purchaseTotal, false),
        sub: `${snapshot.purchaseCount} bills`,
      },
    ];
    sections = [
      {
        title: 'Orders Queue',
        headers: ['Order #', 'Customer', 'Status', 'Total'],
        rows: snapshot.filteredOrders.slice(0, 30).map((o) => [
          `#${o.orderId}`,
          o.customerName,
          o.status,
          formatINR(o.total, false),
        ]),
      },
      {
        title: 'Low / Out of Stock Items',
        headers: ['Item', 'Category', 'Threshold', 'Current Stock'],
        rows: snapshot.lowStockItems.slice(0, 30).map((p) => [
          p.name,
          p.category,
          `${p.lowStockThreshold} ${p.unitType}`,
          `${p.quantity} ${p.unitType}`,
        ]),
      },
    ];
  }

  return {
    title,
    shopName: snapshot.shopName,
    appName: snapshot.appName,
    period: snapshot.rangeLabel,
    generatedAt: snapshot.generatedAtLabel,
    summaryText,
    kpis,
    sections,
  };
}

const escapeHtml = (val: string): string =>
  String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function buildPrintableHtmlReport(
  snapshot: ReportSnapshot,
  reportType: ReportType
): string {
  const payload = buildPdfPayload(snapshot, reportType);

  const kpiHtml = payload.kpis
    .map(
      (k) => `
      <div class="kpi-card">
        <div class="kpi-label">${escapeHtml(k.label)}</div>
        <div class="kpi-value">${escapeHtml(k.value)}</div>
        <div class="kpi-sub">${escapeHtml(k.sub)}</div>
      </div>`
    )
    .join('');

  const sectionsHtml = payload.sections
    .map((sec) => {
      const ths = sec.headers
        .map((h, i) => `<th class="${i === sec.headers.length - 1 ? 'num' : ''}">${escapeHtml(h)}</th>`)
        .join('');
      const trs =
        sec.rows.length === 0
          ? `<tr><td colspan="${sec.headers.length}" class="empty">No records available for this selection.</td></tr>`
          : sec.rows
              .map(
                (r) =>
                  `<tr>${r
                    .map(
                      (cell, i) =>
                        `<td class="${i === r.length - 1 ? 'num bold' : ''}">${escapeHtml(cell)}</td>`
                    )
                    .join('')}</tr>`
              )
              .join('');

      return `
        <div class="section">
          <h3>${escapeHtml(sec.title)}</h3>
          <table>
            <thead><tr>${ths}</tr></thead>
            <tbody>${trs}</tbody>
          </table>
        </div>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  @page { size: A4; margin: 14mm; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #111827; margin: 0; padding: 16px; background: #fff; }
  .banner { background: linear-gradient(135deg, #7C5CFA 0%, #4324A8 100%); color: #fff; padding: 18px 20px; border-radius: 14px; display: flex; justify-content: space-between; align-items: flex-start; }
  .report-type { font-size: 10px; font-weight: 800; letter-spacing: 0.9px; opacity: 0.88; }
  .shop-name { font-size: 22px; font-weight: 800; margin: 4px 0 2px; }
  .meta { font-size: 12px; opacity: 0.88; }
  .period-pill { background: rgba(255,255,255,0.22); padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; white-space: nowrap; }
  .kpi-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-top: 16px; }
  .kpi-card { background: #F7F7FB; border: 1px solid #E5E7EB; border-radius: 10px; padding: 11px 14px; }
  .kpi-label { font-size: 10px; font-weight: 700; color: #6B7280; letter-spacing: 0.5px; }
  .kpi-value { font-size: 18px; font-weight: 800; color: #111827; margin-top: 3px; }
  .kpi-sub { font-size: 11px; color: #6B7280; margin-top: 2px; }
  .section { margin-top: 18px; page-break-inside: avoid; }
  .section h3 { font-size: 13.5px; font-weight: 800; margin: 0 0 8px; color: #111827; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  thead tr { background: #EDE9FE; }
  th { text-align: left; padding: 8px 10px; color: #4324A8; font-weight: 800; font-size: 11px; }
  td { padding: 8px 10px; border-bottom: 1px solid #EEF0F6; color: #1F2937; }
  tbody tr:nth-child(even) { background: #FAFAFD; }
  .num { text-align: right; }
  .bold { font-weight: 700; color: #111827; }
  .empty { text-align: center; color: #9CA3AF; padding: 14px; }
  .footer { margin-top: 22px; padding-top: 10px; border-top: 1px solid #E5E7EB; font-size: 10.5px; color: #9CA3AF; display: flex; justify-content: space-between; }
</style>
</head>
<body>
  <div class="banner">
    <div>
      <div class="report-type">${escapeHtml(payload.title)}</div>
      <div class="shop-name">${escapeHtml(payload.shopName)}</div>
      <div class="meta">${escapeHtml(payload.appName)} &bull; ${escapeHtml(payload.generatedAt)}</div>
    </div>
    <div class="period-pill">${escapeHtml(payload.period)}</div>
  </div>
  <div class="kpi-grid">${kpiHtml}</div>
  ${sectionsHtml}
  <div class="footer">
    <span>Upstage CRM &bull; Official Store Report</span>
    <span>Generated ${escapeHtml(payload.generatedAt)}</span>
  </div>
</body>
</html>`;
}
