import {
  AppScopeSummary,
  ConnectedAppId,
  CustomerRecord,
  KadaiAppCustomer,
  OrderRecord,
  SaleTransaction,
} from '../types/crm';
import { normalizePhone10 } from './crmRepository';

export interface ConnectedAppMeta {
  id: ConnectedAppId;
  name: string;
  shortName: string;
  subtitle: string;
  icon: string;
  color: string;
  bg: string;
}

export const CONNECTED_APPS_META: Record<ConnectedAppId, ConnectedAppMeta> = {
  all: {
    id: 'all',
    name: 'All Connected Apps',
    shortName: 'All Apps',
    subtitle: 'Unified POS & Kadai Storefront',
    icon: 'layers-triple-outline',
    color: '#5B35D5',
    bg: '#EDE9FE',
  },
  pos: {
    id: 'pos',
    name: 'Upstage POS (Upstagekadai)',
    shortName: 'Upstage POS',
    subtitle: 'Counter Billing, Khata & Inventory',
    icon: 'point-of-sale',
    color: '#5B35D5',
    bg: '#F5F3FF',
  },
  kadai: {
    id: 'kadai',
    name: 'Upstage Kadai (Customer App)',
    shortName: 'Kadai App',
    subtitle: 'App Users & Online Storefront Orders',
    icon: 'shopping-outline',
    color: '#2563EB',
    bg: '#EFF6FF',
  },
};

export const isKadaiSale = (sale: SaleTransaction): boolean => {
  const billNo = String(sale.billNo || '').toUpperCase();
  const invoiceId = String(sale.invoiceId || '').toUpperCase();
  const mode = String(sale.paymentMode || '').toUpperCase();
  const source = String(sale.source || '').toLowerCase();

  return (
    billNo.startsWith('KADAI-') ||
    billNo.startsWith('ONL-') ||
    invoiceId.startsWith('KADAI-') ||
    invoiceId.startsWith('ONL-') ||
    mode === 'ONLINE' ||
    Boolean(sale.isGlobalMode) ||
    Boolean(sale.onlineOrderId) ||
    Boolean(sale.customerUid) ||
    source === 'online' ||
    source === 'website'
  );
};

export const isKadaiOrder = (order: OrderRecord): boolean => {
  const orderId = String(order.orderId || '').toUpperCase();
  const orderType = String(order.orderType || '').toLowerCase();
  return (
    orderId.startsWith('KADAI-') ||
    orderId.startsWith('ONL-') ||
    Boolean(order.customerUid) ||
    Boolean(order.isGlobalMode) ||
    orderType.includes('delivery') ||
    orderType.includes('online')
  );
};

export const isPosCustomer = (c: CustomerRecord): boolean => {
  const src = String(c.source || '').toLowerCase();
  return src === 'pos' || src === 'both' || Number(c.posOrders || 0) > 0 || (!c.customerUid && src !== 'website');
};

export const isKadaiLinkedCustomer = (
  c: CustomerRecord,
  kadaiPhoneSet: Set<string>
): boolean => {
  const src = String(c.source || '').toLowerCase();
  const phone10 = normalizePhone10(c.phone);
  return (
    src === 'website' ||
    src === 'both' ||
    Number(c.onlineOrders || 0) > 0 ||
    Boolean(c.customerUid) ||
    (Boolean(phone10) && kadaiPhoneSet.has(phone10))
  );
};

export function scopeCrmDataByApp(params: {
  app: ConnectedAppId;
  customers: CustomerRecord[];
  kadaiCustomers: KadaiAppCustomer[];
  sales: SaleTransaction[];
  orders: OrderRecord[];
}): {
  customers: CustomerRecord[];
  sales: SaleTransaction[];
  orders: OrderRecord[];
  appSummaries: Record<ConnectedAppId, AppScopeSummary>;
} {
  const { app, customers, kadaiCustomers, sales, orders } = params;

  const kadaiPhoneSet = new Set<string>();
  kadaiCustomers.forEach((k) => {
    const p = normalizePhone10(k.mobile);
    if (p) kadaiPhoneSet.add(p);
  });

  const posCustomers = customers.filter(isPosCustomer);
  const kadaiCrmCustomers = customers.filter((c) => isKadaiLinkedCustomer(c, kadaiPhoneSet));

  // Deduplicated unique Kadai user count across CRM linked customers & root Kadai app users
  const uniqueKadaiPhones = new Set<string>(kadaiPhoneSet);
  kadaiCrmCustomers.forEach((c) => {
    const p = normalizePhone10(c.phone);
    uniqueKadaiPhones.add(p || c.id);
  });
  const totalKadaiCustomerCount = Math.max(kadaiCustomers.length, uniqueKadaiPhones.size);

  const posSales = sales.filter((s) => !isKadaiSale(s));
  const kadaiSales = sales.filter(isKadaiSale);

  const posOrders = orders.filter((o) => !isKadaiOrder(o));
  const kadaiOrders = orders.filter(isKadaiOrder);

  const sumSales = (list: SaleTransaction[]) =>
    list.reduce((acc, s) => acc + Number(s.total || 0), 0);

  const appSummaries: Record<ConnectedAppId, AppScopeSummary> = {
    all: {
      id: 'all',
      name: CONNECTED_APPS_META.all.name,
      shortName: CONNECTED_APPS_META.all.shortName,
      subtitle: CONNECTED_APPS_META.all.subtitle,
      customerCount: customers.length,
      salesCount: sales.length,
      salesTotal: sumSales(sales),
      ordersCount: orders.length,
      isLive: true,
    },
    pos: {
      id: 'pos',
      name: CONNECTED_APPS_META.pos.name,
      shortName: CONNECTED_APPS_META.pos.shortName,
      subtitle: CONNECTED_APPS_META.pos.subtitle,
      customerCount: posCustomers.length,
      salesCount: posSales.length,
      salesTotal: sumSales(posSales),
      ordersCount: posOrders.length,
      isLive: true,
    },
    kadai: {
      id: 'kadai',
      name: CONNECTED_APPS_META.kadai.name,
      shortName: CONNECTED_APPS_META.kadai.shortName,
      subtitle: CONNECTED_APPS_META.kadai.subtitle,
      customerCount: totalKadaiCustomerCount,
      salesCount: kadaiSales.length,
      salesTotal: sumSales(kadaiSales),
      ordersCount: kadaiOrders.length,
      isLive: true,
    },
  };

  if (app === 'pos') {
    return {
      customers: posCustomers,
      sales: posSales,
      orders: posOrders,
      appSummaries,
    };
  }

  if (app === 'kadai') {
    return {
      customers: kadaiCrmCustomers,
      sales: kadaiSales,
      orders: kadaiOrders,
      appSummaries,
    };
  }

  return {
    customers,
    sales,
    orders,
    appSummaries,
  };
}
