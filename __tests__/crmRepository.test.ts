import {
  buildOperationalAlerts,
  buildTransactionsSummary,
  formatINR,
  formatOrderAddress,
  getInitials,
  isValidPhone10,
  normalizePhone10,
} from '../src/services/crmRepository';
import {
  DEMO_CUSTOMERS,
  DEMO_EXPENSES,
  DEMO_ORDERS,
  DEMO_PRODUCTS,
  DEMO_PURCHASES,
  DEMO_SALARIES,
  DEMO_SALES,
  DEMO_SHOP,
} from '../src/data/demoData';

describe('CRM Repository Helpers', () => {
  test('normalizes and validates 10-digit Indian phone numbers', () => {
    expect(normalizePhone10('+91 98401-23456')).toBe('9840123456');
    expect(normalizePhone10('9840123456')).toBe('9840123456');
    expect(isValidPhone10('+919840123456')).toBe(true);
    expect(isValidPhone10('12345')).toBe(false);
  });

  test('formats INR currency amounts consistently', () => {
    expect(formatINR(25867.4)).toBe('₹25,867.40');
    expect(formatINR(1500, false)).toBe('₹1,500');
  });

  test('computes customer avatar initials', () => {
    expect(getInitials('Priya Sundaram')).toBe('PS');
    expect(getInitials('Karthik')).toBe('KA');
  });

  test('derives operational alerts for low stock, pending orders, and khata dues', () => {
    const alerts = buildOperationalAlerts({
      products: DEMO_PRODUCTS,
      orders: DEMO_ORDERS,
      customers: DEMO_CUSTOMERS,
      shops: [DEMO_SHOP],
    });
    expect(alerts.some((a) => a.type === 'low_stock')).toBe(true);
    expect(alerts.some((a) => a.type === 'pending_order')).toBe(true);
    expect(alerts.some((a) => a.type === 'khata_due')).toBe(true);
  });

  test('formats string and structured Kadai App delivery addresses', () => {
    expect(formatOrderAddress('14 Anna Nagar, Chennai')).toBe('14 Anna Nagar, Chennai');
    expect(
      formatOrderAddress({
        fullAddress: '28 Velachery Rd',
        area: 'Velachery',
        city: 'Chennai',
      })
    ).toBe('28 Velachery Rd, Velachery, Chennai');
  });

  test('computes Transactions summary with customer sales, supplier purchases, employee salaries, expenses, and net profit', () => {
    const summary = buildTransactionsSummary({
      sales: DEMO_SALES,
      purchases: DEMO_PURCHASES,
      salaries: DEMO_SALARIES,
      expenses: [
        ...DEMO_EXPENSES,
        {
          id: 'exp-rejected',
          shopId: DEMO_SHOP.id,
          title: 'Rejected Claim',
          category: 'Other',
          amount: 9999,
          status: 'rejected',
        },
        {
          id: 'exp-deleted',
          shopId: DEMO_SHOP.id,
          title: 'Deleted Item',
          category: 'Other',
          amount: 5000,
          status: 'paid',
          isDeleted: true,
        },
      ],
    });

    expect(summary.salesTotal).toBe(14103);
    expect(summary.purchaseTotal).toBe(36000);
    expect(summary.salaryTotal).toBe(47000);
    expect(summary.expensesTotal).toBe(29299);
    expect(summary.totalOutflow).toBe(112299);
    expect(summary.netProfit).toBe(14103 - 112299);

    // Customer sales grouped & sorted desc
    expect(summary.customerSales[0].name).toBe('Arjun Menon');
    expect(summary.customerSales[0].total).toBe(5610);
    expect(summary.customerSales[0].count).toBe(2);

    // Supplier purchases grouped
    expect(summary.supplierPurchases[0].supplierName).toBe('Sri Murugan Agro Mills');
    expect(summary.supplierPurchases[0].total).toBe(25800);

    // Employee salaries with pending tracking
    const nandhini = summary.employeeSalaries.find((e) => e.staffName === 'Nandhini R');
    expect(nandhini?.totalPaid).toBe(15000);
    expect(nandhini?.pending).toBe(10000);

    // Expense categories include Rent & Electricity and exclude rejected/deleted
    expect(summary.expenseItems.length).toBe(4);
    expect(summary.expenseCategories.some((c) => c.category === 'Electricity')).toBe(true);
    expect(summary.expenseCategories.some((c) => c.category === 'Rent')).toBe(true);
  });
});
