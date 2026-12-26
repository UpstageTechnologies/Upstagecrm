import {
  DEMO_CUSTOMERS,
  DEMO_KADAI_CUSTOMERS,
  DEMO_ORDERS,
  DEMO_PRODUCTS,
  DEMO_PURCHASES,
  DEMO_SALES,
  DEMO_SHOP,
} from '../src/data/demoData';
import {
  isKadaiOrder,
  isKadaiSale,
  scopeCrmDataByApp,
} from '../src/services/appScopeService';
import {
  buildCsvReport,
  buildFormattedTextReport,
  buildPdfPayload,
  buildPrintableHtmlReport,
  computeReportSnapshot,
} from '../src/services/reportService';

describe('Connected App Scoping & Report Generation', () => {
  test('classifies POS vs Kadai sales and orders accurately', () => {
    const kadaiSales = DEMO_SALES.filter(isKadaiSale);
    const posSales = DEMO_SALES.filter((s) => !isKadaiSale(s));
    expect(kadaiSales.length).toBe(2);
    expect(posSales.length).toBe(5);
    expect(DEMO_ORDERS.every(isKadaiOrder)).toBe(true);
  });

  test('scopes customers, sales, and orders per connected app', () => {
    const allScope = scopeCrmDataByApp({
      app: 'all',
      customers: DEMO_CUSTOMERS,
      kadaiCustomers: DEMO_KADAI_CUSTOMERS,
      sales: DEMO_SALES,
      orders: DEMO_ORDERS,
    });
    expect(allScope.customers.length).toBe(DEMO_CUSTOMERS.length);
    expect(allScope.sales.length).toBe(DEMO_SALES.length);

    const posScope = scopeCrmDataByApp({
      app: 'pos',
      customers: DEMO_CUSTOMERS,
      kadaiCustomers: DEMO_KADAI_CUSTOMERS,
      sales: DEMO_SALES,
      orders: DEMO_ORDERS,
    });
    expect(posScope.customers.some((c) => c.name === 'Arjun Menon')).toBe(true);
    expect(posScope.sales.every((s) => !isKadaiSale(s))).toBe(true);

    const kadaiScope = scopeCrmDataByApp({
      app: 'kadai',
      customers: DEMO_CUSTOMERS,
      kadaiCustomers: DEMO_KADAI_CUSTOMERS,
      sales: DEMO_SALES,
      orders: DEMO_ORDERS,
    });
    expect(kadaiScope.customers.some((c) => c.name === 'Divya Krishnan')).toBe(true);
    expect(kadaiScope.customers.some((c) => c.name === 'Priya Sundaram')).toBe(true);
    expect(kadaiScope.customers.some((c) => c.name === 'Meera Natarajan')).toBe(true);
    expect(kadaiScope.customers.some((c) => c.name === 'Arjun Menon')).toBe(false);
    expect(kadaiScope.sales.every(isKadaiSale)).toBe(true);
    // 3 Kadai App users (Divya, Priya, Sanjay) + Meera (onlineOrders: 2) = 4 unique Kadai customers
    expect(kadaiScope.appSummaries.kadai.customerCount).toBe(4);
  });

  test('computes executive report snapshot and generates formatted text + CSV', () => {
    const snap = computeReportSnapshot({
      shopName: DEMO_SHOP.shopName,
      ownerName: DEMO_SHOP.ownerName,
      app: 'all',
      range: 'all',
      reportType: 'executive',
      customers: DEMO_CUSTOMERS,
      kadaiCustomers: DEMO_KADAI_CUSTOMERS,
      sales: DEMO_SALES,
      orders: DEMO_ORDERS,
      products: DEMO_PRODUCTS,
      purchases: DEMO_PURCHASES,
    });

    expect(snap.billCount).toBe(DEMO_SALES.length);
    expect(snap.grossSales).toBe(14103);
    expect(snap.netProfit).toBe(2625);
    expect(snap.lowStockCount).toBe(2);

    const textExec = buildFormattedTextReport(snap, 'executive');
    expect(textExec).toContain('UPSTAGE CRM');
    expect(textExec).toContain(DEMO_SHOP.shopName);
    expect(textExec).toContain('FINANCIAL SUMMARY');

    const csvSales = buildCsvReport(snap, 'sales');
    expect(csvSales).toContain('Bill No,Date,Customer,Phone,Payment Mode');
    expect(csvSales).toContain('20261212-0051');

    const csvCustomers = buildCsvReport(snap, 'customers');
    expect(csvCustomers).toContain('Customer Name,Phone,Source');
    expect(csvCustomers).toContain('Arjun Menon');

    const pdfPayload = buildPdfPayload(snap, 'executive');
    expect(pdfPayload.kpis.length).toBe(4);
    expect(pdfPayload.sections.length).toBe(2);
    expect(pdfPayload.shopName).toBe(DEMO_SHOP.shopName);

    const html = buildPrintableHtmlReport(snap, 'executive');
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain(DEMO_SHOP.shopName);
    expect(html).toContain('Payment Mode Split');
  });
});
