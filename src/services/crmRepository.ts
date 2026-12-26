import { Linking } from 'react-native';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  DocumentData,
} from 'firebase/firestore';
import { db } from './firebaseConfig';
import {
  CustomerLedgerEntry,
  CustomerRecord,
  FinanceExpenseRecord,
  KadaiAppCustomer,
  OperationalAlert,
  OrderRecord,
  ProductItem,
  PurchaseInvoice,
  SalaryPaymentItem,
  SaleTransaction,
  StaffMember,
  StaffSalaryRecord,
  UserShopRecord,
} from '../types/crm';
import { AVATAR_PALETTE } from '../theme/crmTheme';

export const DEFAULT_CREDIT_LIMIT = 5000;

export const normalizePhone10 = (value: unknown): string => {
  const digits = String(value || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
};

export const isValidPhone10 = (value: unknown): boolean => /^\d{10}$/.test(normalizePhone10(value));

export const formatPhoneE164 = (value: unknown): string => {
  const p = normalizePhone10(value);
  return p.length === 10 ? `+91${p}` : '';
};

export const toMillis = (val: any): number => {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (val instanceof Date) return val.getTime();
  if (typeof val?.toDate === 'function') return val.toDate().getTime();
  if (typeof val?.seconds === 'number') return val.seconds * 1000;
  const parsed = new Date(val).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
};

export const formatDateShort = (val: any): string => {
  const ms = toMillis(val);
  if (!ms) return '—';
  return new Date(ms).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const formatINR = (value: number, showDecimals = true): string => {
  const num = Number(value || 0);
  const abs = Math.abs(num);
  const formatted = abs.toLocaleString('en-IN', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  });
  return `${num < 0 ? '-' : ''}₹${formatted}`;
};

export const getInitials = (name?: string): string => {
  const parts = String(name || 'C').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
};

export const getAvatarColor = (seed: string) => {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
};

export const formatOrderAddress = (addr: OrderRecord['deliveryAddress']): string => {
  if (!addr) return '';
  if (typeof addr === 'string') return addr.trim();
  const parts = [
    addr.fullAddress,
    addr.area,
    addr.city,
    addr.district,
    addr.state,
  ].filter(Boolean);
  return parts.join(', ');
};

const mapKadaiCustomerDoc = (id: string, data: DocumentData): KadaiAppCustomer => ({
  id,
  uid: String(data.uid || id),
  name: String(data.name || data.fullName || 'Kadai User'),
  fullName: String(data.fullName || data.name || ''),
  mobile: normalizePhone10(data.mobile || data.phone || ''),
  email: String(data.email || ''),
  age: data.age ? Number(data.age) : undefined,
  profession: String(data.profession || ''),
  address: data.address || undefined,
  fcmToken: String(data.fcmToken || ''),
  createdAt: data.createdAt,
  updatedAt: data.updatedAt,
});

export const mapUserDoc = (id: string, data: DocumentData): UserShopRecord => {
  const shopName =
    data.local_shopName ||
    data.shopName ||
    data.global_shopName ||
    data.storeName ||
    'Unnamed Shop';
  const ownerName =
    data.ownerName ||
    data.local_ownerName ||
    data.global_ownerName ||
    data.name ||
    'Store Owner';
  const email = data.email || data.local_email || data.global_email || '';
  const phone = data.phone || data.local_phone || data.global_phone || '';
  const subscriptionPlan = data.subscriptionPlan || data.userPlan || 'Free Trial';
  const expiry = data.subscriptionExpiry ? Number(data.subscriptionExpiry) : null;
  const isExpired = expiry ? Date.now() > expiry : false;
  const subscriptionActive = data.subscriptionActive !== false && !isExpired;

  return {
    id,
    authUid: data.authUid || id,
    customShopUid: data.customShopUid || data.authUid || id,
    shopName,
    ownerName,
    email,
    phone,
    role: data.role || 'seller',
    shopType: data.shopType || 'Store',
    gstNumber: data.gstNumber || data.local_gstNumber || '',
    upiId: data.upiId || '',
    deliveryScope: data.deliveryScope || 'Local',
    address: data.address || '',
    subscriptionPlan,
    subscriptionActive,
    subscriptionExpiry: expiry,
    razorpayPaymentId: data.razorpayPaymentId || '',
    isOnlineShoppingEnabled:
      data.isOnlineShoppingEnabled !== undefined ? Boolean(data.isOnlineShoppingEnabled) : true,
    isShopOpen: data.isShopOpen !== undefined ? Boolean(data.isShopOpen) : true,
    createdAt: data.createdAt,
  };
};

const mapCustomerDoc = (id: string, data: DocumentData): CustomerRecord => ({
  id,
  phone: String(data.phone || id),
  phoneE164: data.phoneE164 || formatPhoneE164(data.phone || id),
  name: String(data.name || 'Customer'),
  email: String(data.email || ''),
  customerUid: String(data.customerUid || ''),
  source: data.source || 'pos',
  tags: Array.isArray(data.tags) ? data.tags : [],
  notes: String(data.notes || ''),
  defaultAddress: String(data.defaultAddress || ''),
  gstin: String(data.gstin || ''),
  creditLimit: Number(data.creditLimit ?? DEFAULT_CREDIT_LIMIT),
  creditBalance: Number(data.creditBalance || 0),
  loyaltyPoints: Number(data.loyaltyPoints || 0),
  totalOrders: Number(data.totalOrders || 0),
  posOrders: Number(data.posOrders || 0),
  onlineOrders: Number(data.onlineOrders || 0),
  totalSpent: Number(data.totalSpent || 0),
  lastOrderAt: data.lastOrderAt || data.updatedAt || data.createdAt,
  lastBillNo: data.lastBillNo || '',
  createdAt: data.createdAt,
  updatedAt: data.updatedAt,
});

const mapSaleDoc = (id: string, shopId: string, shopName: string, data: DocumentData): SaleTransaction => ({
  id,
  shopId,
  shopName,
  billNo: data.billNo || data.invoiceId || id,
  invoiceId: data.invoiceId || data.billNo || id,
  billDate: data.billDate || '',
  items: Array.isArray(data.items) ? data.items : [],
  total: Number(data.total || 0),
  profit: Number(data.profit || 0),
  paymentMode: String(data.paymentMode || 'CASH').toUpperCase(),
  isGlobalMode: Boolean(data.isGlobalMode),
  source: data.source ? String(data.source) : '',
  onlineOrderId: data.onlineOrderId ? String(data.onlineOrderId) : '',
  customerUid: data.customerUid ? String(data.customerUid) : '',
  customerName: data.customerName || '',
  customerPhone: data.customerPhone || '',
  createdAt: data.createdAt,
});

const mapOrderDoc = (
  id: string,
  shopId: string,
  shopName: string,
  data: DocumentData,
  isGlobal: boolean
): OrderRecord => ({
  id,
  shopId,
  shopName,
  orderId: data.orderId || data.id || id,
  orderType: data.orderType || data.type || (isGlobal ? 'Global Delivery' : 'Local POS'),
  customerUid: data.customerUid || '',
  customerName: data.customerName || 'Customer',
  customerPhone: data.customerPhone || data.address?.phoneNumber || '',
  deliveryAddress: data.deliveryAddress || data.address || '',
  items: Array.isArray(data.items) ? data.items : [],
  total: Number(data.totalAmount || data.total || 0),
  status: data.status || 'Pending Verification',
  paymentMode: data.paymentMode || '',
  paymentStatus: data.paymentStatus || '',
  isGlobalMode: isGlobal || Boolean(data.isGlobalMode),
  createdAt: data.createdAt,
});

const mapProductDoc = (
  id: string,
  shopId: string,
  shopName: string,
  data: DocumentData,
  isGlobal: boolean
): ProductItem => ({
  id: isGlobal ? `${id}-global` : id,
  shopId,
  shopName,
  name: data.itemName || data.name || 'Unnamed Product',
  barcode: data.barcode || '',
  salesPrice: Number(data.salesPrice || data.price || 0),
  purchasePrice: Number(data.purchasePrice || data.cost || 0),
  quantity: Number(data.quantity ?? data.qty ?? 0),
  lowStockThreshold: Number(data.lowStock || data.lowStockThreshold || 5),
  category: data.category || 'General',
  unitType: data.unitType || data.unit || 'Qty',
  isGlobal,
  createdAt: data.createdAt,
});

const mapSalaryDoc = (
  id: string,
  shopId: string,
  shopName: string,
  data: DocumentData
): StaffSalaryRecord => {
  const rawPayments = Array.isArray(data.payments) ? data.payments : [];
  const payments: SalaryPaymentItem[] = rawPayments.map((p: any, idx: number) => ({
    id: String(p?.id || `${id}-pay-${idx}`),
    amount: Number(p?.amount || 0),
    paymentDate: p?.paymentDate ? String(p.paymentDate) : '',
    paymentMethod: p?.paymentMethod ? String(p.paymentMethod) : '',
    note: p?.note ? String(p.note) : '',
    paidAtMs: p?.paidAtMs ? Number(p.paidAtMs) : undefined,
  }));
  const paymentsSum = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const amountPaid = data.amountPaid !== undefined ? Number(data.amountPaid || 0) : paymentsSum;

  return {
    id,
    shopId,
    shopName,
    staffId: String(data.staffId || id),
    staffName: String(data.staffName || data.name || 'Employee'),
    role: String(data.role || ''),
    salaryMonth: String(data.salaryMonth || ''),
    monthlySalary: Number(data.monthlySalary ?? data.baseSalary ?? 0),
    amountPaid: amountPaid > 0 ? amountPaid : paymentsSum,
    status: String(data.status || 'pending'),
    payments,
    createdAt: data.createdAtMs || data.createdAt,
    updatedAt: data.updatedAtMs || data.updatedAt,
  };
};

const mapExpenseDoc = (
  id: string,
  shopId: string,
  shopName: string,
  data: DocumentData
): FinanceExpenseRecord => ({
  id,
  shopId,
  shopName,
  title: String(data.title || data.category || data.description || 'Expense'),
  category: String(data.category || 'Other Expenses'),
  description: String(data.description || ''),
  vendorName: String(data.vendorName || ''),
  amount: Number(data.amount || 0),
  expenseDate: String(data.expenseDate || ''),
  paymentMethod: String(data.paymentMethod || ''),
  status: String(data.status || 'approved'),
  isDeleted: Boolean(data.isDeleted),
  createdAt: data.createdAtMs || data.createdAt,
});

export interface ShopRealtimeCallbacks {
  onShopProfile: (shop: UserShopRecord) => void;
  onCustomers: (customers: CustomerRecord[]) => void;
  onSales: (sales: SaleTransaction[]) => void;
  onOrders: (orders: OrderRecord[]) => void;
  onProducts: (products: ProductItem[]) => void;
  onPurchases: (purchases: PurchaseInvoice[]) => void;
  onStaff: (staff: StaffMember[]) => void;
  onSalaries?: (salaries: StaffSalaryRecord[]) => void;
  onExpenses?: (expenses: FinanceExpenseRecord[]) => void;
  onError?: (err: Error) => void;
}

/**
 * Subscribe to live real-time Firestore streams for a single Upstage POS store.
 */
export function subscribeToShopCrmData(shopId: string, cb: ShopRealtimeCallbacks): () => void {
  let shopName = 'My Store';
  let localOrders: OrderRecord[] = [];
  let globalOrders: OrderRecord[] = [];
  let localProducts: ProductItem[] = [];
  let globalProducts: ProductItem[] = [];
  let localPurchases: PurchaseInvoice[] = [];
  let globalPurchases: PurchaseInvoice[] = [];

  const emitOrders = () => {
    const merged = [...localOrders, ...globalOrders];
    const dedup = new Map<string, OrderRecord>();
    merged.forEach((o) => {
      if (!dedup.has(o.orderId)) dedup.set(o.orderId, o);
    });
    const list = Array.from(dedup.values()).sort(
      (a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)
    );
    cb.onOrders(list);
  };

  const emitProducts = () => {
    cb.onProducts([...localProducts, ...globalProducts]);
  };

  const emitPurchases = () => {
    const merged = [...localPurchases, ...globalPurchases].sort(
      (a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)
    );
    cb.onPurchases(merged);
  };

  const unsubs: Array<() => void> = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'users', shopId),
      (snap) => {
        if (snap.exists()) {
          const shop = mapUserDoc(snap.id, snap.data());
          shopName = shop.shopName;
          cb.onShopProfile(shop);
        }
      },
      (err) => cb.onError?.(err)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'users', shopId, 'customers'),
      (snap) => {
        const rows = snap.docs
          .map((d) => mapCustomerDoc(d.id, d.data()))
          .sort((a, b) => toMillis(b.lastOrderAt) - toMillis(a.lastOrderAt));
        cb.onCustomers(rows);
      },
      (err) => cb.onError?.(err)
    )
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'users', shopId, 'sales'),
      (snap) => {
        const rows = snap.docs
          .map((d) => mapSaleDoc(d.id, shopId, shopName, d.data()))
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        cb.onSales(rows);
      },
      (err) => cb.onError?.(err)
    )
  );

  unsubs.push(
    onSnapshot(collection(db, 'users', shopId, 'local_orders'), (snap) => {
      localOrders = snap.docs.map((d) => mapOrderDoc(d.id, shopId, shopName, d.data(), false));
      emitOrders();
    })
  );

  unsubs.push(
    onSnapshot(collection(db, 'users', shopId, 'global_orders'), (snap) => {
      globalOrders = snap.docs.map((d) => mapOrderDoc(d.id, shopId, shopName, d.data(), true));
      emitOrders();
    })
  );

  unsubs.push(
    onSnapshot(collection(db, 'users', shopId, 'inventory'), (snap) => {
      localProducts = snap.docs.map((d) => mapProductDoc(d.id, shopId, shopName, d.data(), false));
      emitProducts();
    })
  );

  unsubs.push(
    onSnapshot(collection(db, 'users', shopId, 'global_inventory'), (snap) => {
      globalProducts = snap.docs.map((d) => mapProductDoc(d.id, shopId, shopName, d.data(), true));
      emitProducts();
    })
  );

  unsubs.push(
    onSnapshot(collection(db, 'users', shopId, 'invoices'), (snap) => {
      localPurchases = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          shopId,
          shopName,
          billNo: data.billNo || data.invoiceId || d.id,
          supplierName: data.supplierName || 'Walk-in Supplier',
          items: Array.isArray(data.items) ? data.items : [],
          total: Number(data.total || 0),
          isGlobal: false,
          createdAt: data.createdAt,
        };
      });
      emitPurchases();
    })
  );

  unsubs.push(
    onSnapshot(collection(db, 'users', shopId, 'global_invoices'), (snap) => {
      globalPurchases = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: `${d.id}-global`,
          shopId,
          shopName,
          billNo: data.billNo || data.invoiceId || d.id,
          supplierName: data.supplierName || 'Global Supplier',
          items: Array.isArray(data.items) ? data.items : [],
          total: Number(data.total || 0),
          isGlobal: true,
          createdAt: data.createdAt,
        };
      });
      emitPurchases();
    })
  );

  unsubs.push(
    onSnapshot(collection(db, 'users', shopId, 'staffs'), (snap) => {
      const list = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: data.name || data.staffName || 'Staff',
          role: data.role || 'Staff',
          phone: data.phone || '',
          isActive: data.isActive !== false && data.status !== 'inactive',
          status: data.status || 'active',
        };
      });
      cb.onStaff(list);
    })
  );

  if (cb.onSalaries) {
    unsubs.push(
      onSnapshot(
        collection(db, 'users', shopId, 'finance_staff_salaries'),
        (snap) => {
          const rows = snap.docs
            .map((d) => mapSalaryDoc(d.id, shopId, shopName, d.data()))
            .sort((a, b) => toMillis(b.updatedAt || b.createdAt) - toMillis(a.updatedAt || a.createdAt));
          cb.onSalaries?.(rows);
        },
        (err) => cb.onError?.(err)
      )
    );
  }

  if (cb.onExpenses) {
    unsubs.push(
      onSnapshot(
        collection(db, 'users', shopId, 'finance_expenses'),
        (snap) => {
          const rows = snap.docs
            .map((d) => mapExpenseDoc(d.id, shopId, shopName, d.data()))
            .filter((e) => !e.isDeleted && e.status.toLowerCase() !== 'rejected')
            .sort((a, b) => toMillis(b.expenseDate || b.createdAt) - toMillis(a.expenseDate || a.createdAt));
          cb.onExpenses?.(rows);
        },
        (err) => cb.onError?.(err)
      )
    );
  }

  return () => {
    unsubs.forEach((u) => {
      try {
        u();
      } catch {
        // ignore
      }
    });
  };
}

/**
 * Subscribe to root `customers` collection from Kadai Consumer App (kadaiandroid-ios).
 */
export function subscribeToKadaiAppCustomers(
  onData: (customers: KadaiAppCustomer[]) => void,
  onError?: (err: Error) => void
): () => void {
  return onSnapshot(
    collection(db, 'customers'),
    (snap) => {
      const list = snap.docs
        .map((d) => mapKadaiCustomerDoc(d.id, d.data()))
        .sort((a, b) => toMillis(b.updatedAt || b.createdAt) - toMillis(a.updatedAt || a.createdAt));
      onData(list);
    },
    (err) => onError?.(err)
  );
}

/**
 * Load all shops and aggregated CRM data for Master / Super Admin mode.
 */
export async function loadEcosystemSnapshot() {
  const [usersSnap, kadaiSnap] = await Promise.all([
    getDocs(collection(db, 'users')),
    getDocs(collection(db, 'customers')).catch(() => null),
  ]);
  const shops = usersSnap.docs.map((d) => mapUserDoc(d.id, d.data()));
  const kadaiCustomers = kadaiSnap
    ? kadaiSnap.docs.map((d) => mapKadaiCustomerDoc(d.id, d.data()))
    : [];

  const customersAll: Array<CustomerRecord & { shopId: string; shopName: string }> = [];
  const salesAll: SaleTransaction[] = [];
  const ordersAll: OrderRecord[] = [];
  const productsAll: ProductItem[] = [];
  const purchasesAll: PurchaseInvoice[] = [];
  const salariesAll: StaffSalaryRecord[] = [];
  const expensesAll: FinanceExpenseRecord[] = [];

  await Promise.all(
    shops.map(async (shop) => {
      const [
        custSnap,
        salesSnap,
        localOrdSnap,
        globalOrdSnap,
        invSnap,
        gInvSnap,
        purSnap,
        salSnap,
        expSnap,
      ] = await Promise.allSettled([
        getDocs(collection(db, 'users', shop.id, 'customers')),
        getDocs(collection(db, 'users', shop.id, 'sales')),
        getDocs(collection(db, 'users', shop.id, 'local_orders')),
        getDocs(collection(db, 'users', shop.id, 'global_orders')),
        getDocs(collection(db, 'users', shop.id, 'inventory')),
        getDocs(collection(db, 'users', shop.id, 'global_inventory')),
        getDocs(collection(db, 'users', shop.id, 'invoices')),
        getDocs(collection(db, 'users', shop.id, 'finance_staff_salaries')),
        getDocs(collection(db, 'users', shop.id, 'finance_expenses')),
      ]);

      let shopKhata = 0;
      let shopCustomers = 0;
      if (custSnap.status === 'fulfilled') {
        shopCustomers = custSnap.value.docs.length;
        custSnap.value.docs.forEach((d) => {
          const c = mapCustomerDoc(d.id, d.data());
          shopKhata += c.creditBalance;
          customersAll.push({ ...c, shopId: shop.id, shopName: shop.shopName });
        });
      }

      let shopSalesTotal = 0;
      let shopProfitTotal = 0;
      let shopSalesCount = 0;
      if (salesSnap.status === 'fulfilled') {
        shopSalesCount = salesSnap.value.docs.length;
        salesSnap.value.docs.forEach((d) => {
          const s = mapSaleDoc(d.id, shop.id, shop.shopName, d.data());
          shopSalesTotal += s.total;
          shopProfitTotal += s.profit;
          salesAll.push(s);
        });
      }

      const shopOrdersMap = new Map<string, OrderRecord>();
      if (localOrdSnap.status === 'fulfilled') {
        localOrdSnap.value.docs.forEach((d) => {
          const o = mapOrderDoc(d.id, shop.id, shop.shopName, d.data(), false);
          shopOrdersMap.set(o.orderId, o);
        });
      }
      if (globalOrdSnap.status === 'fulfilled') {
        globalOrdSnap.value.docs.forEach((d) => {
          const o = mapOrderDoc(d.id, shop.id, shop.shopName, d.data(), true);
          if (!shopOrdersMap.has(o.orderId)) shopOrdersMap.set(o.orderId, o);
        });
      }
      const shopOrders = Array.from(shopOrdersMap.values());
      ordersAll.push(...shopOrders);

      let shopProdCount = 0;
      if (invSnap.status === 'fulfilled') {
        shopProdCount += invSnap.value.docs.length;
        invSnap.value.docs.forEach((d) =>
          productsAll.push(mapProductDoc(d.id, shop.id, shop.shopName, d.data(), false))
        );
      }
      if (gInvSnap.status === 'fulfilled') {
        shopProdCount += gInvSnap.value.docs.length;
        gInvSnap.value.docs.forEach((d) =>
          productsAll.push(mapProductDoc(d.id, shop.id, shop.shopName, d.data(), true))
        );
      }

      let shopPurTotal = 0;
      let shopPurCount = 0;
      if (purSnap.status === 'fulfilled') {
        shopPurCount = purSnap.value.docs.length;
        purSnap.value.docs.forEach((d) => {
          const data = d.data();
          const total = Number(data.total || 0);
          shopPurTotal += total;
          purchasesAll.push({
            id: d.id,
            shopId: shop.id,
            shopName: shop.shopName,
            billNo: data.billNo || data.invoiceId || d.id,
            supplierName: data.supplierName || 'Supplier',
            items: Array.isArray(data.items) ? data.items : [],
            total,
            isGlobal: false,
            createdAt: data.createdAt,
          });
        });
      }

      if (salSnap.status === 'fulfilled') {
        salSnap.value.docs.forEach((d) => {
          salariesAll.push(mapSalaryDoc(d.id, shop.id, shop.shopName, d.data()));
        });
      }

      if (expSnap.status === 'fulfilled') {
        expSnap.value.docs.forEach((d) => {
          const exp = mapExpenseDoc(d.id, shop.id, shop.shopName, d.data());
          if (!exp.isDeleted && exp.status.toLowerCase() !== 'rejected') {
            expensesAll.push(exp);
          }
        });
      }

      shop.customerCount = shopCustomers;
      shop.khataDueTotal = shopKhata;
      shop.salesCount = shopSalesCount;
      shop.salesTotal = shopSalesTotal;
      shop.profitTotal = shopProfitTotal;
      shop.ordersCount = shopOrders.length;
      shop.productCount = shopProdCount;
      shop.purchaseCount = shopPurCount;
      shop.purchaseTotal = shopPurTotal;
    })
  );

  salesAll.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  ordersAll.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  purchasesAll.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  customersAll.sort((a, b) => toMillis(b.lastOrderAt) - toMillis(a.lastOrderAt));
  salariesAll.sort((a, b) => toMillis(b.updatedAt || b.createdAt) - toMillis(a.updatedAt || a.createdAt));
  expensesAll.sort((a, b) => toMillis(b.expenseDate || b.createdAt) - toMillis(a.expenseDate || a.createdAt));

  return {
    shops,
    kadaiCustomers,
    customers: customersAll,
    sales: salesAll,
    orders: ordersAll,
    products: productsAll,
    purchases: purchasesAll,
    salaries: salariesAll,
    expenses: expensesAll,
  };
}

export interface CustomerSalesGroup {
  key: string;
  name: string;
  phone: string;
  total: number;
  count: number;
  lastAt: any;
  bills: SaleTransaction[];
}

export interface SupplierPurchaseGroup {
  key: string;
  supplierName: string;
  total: number;
  count: number;
  lastAt: any;
  bills: PurchaseInvoice[];
}

export interface EmployeeSalaryGroup {
  key: string;
  staffId: string;
  staffName: string;
  role: string;
  totalPaid: number;
  monthlySalary: number;
  pending: number;
  count: number;
  lastMonth: string;
  lastAt: any;
  records: StaffSalaryRecord[];
}

export interface ExpenseCategoryGroup {
  category: string;
  total: number;
  count: number;
}

export interface TransactionsSummary {
  salesTotal: number;
  purchaseTotal: number;
  salaryTotal: number;
  expensesTotal: number;
  totalOutflow: number;
  netProfit: number;
  customerSales: CustomerSalesGroup[];
  supplierPurchases: SupplierPurchaseGroup[];
  employeeSalaries: EmployeeSalaryGroup[];
  expenseCategories: ExpenseCategoryGroup[];
  expenseItems: FinanceExpenseRecord[];
}

export function buildTransactionsSummary(params: {
  sales: SaleTransaction[];
  purchases: PurchaseInvoice[];
  salaries: StaffSalaryRecord[];
  expenses: FinanceExpenseRecord[];
}): TransactionsSummary {
  const { sales = [], purchases = [], salaries = [], expenses = [] } = params;

  // 1. Customer-wise Sales
  const custMap = new Map<string, CustomerSalesGroup>();
  let salesTotal = 0;
  for (const s of sales) {
    const amt = Number(s.total || 0);
    salesTotal += amt;
    const cleanPhone = normalizePhone10(s.customerPhone || '');
    const cleanName = String(s.customerName || '').trim() || 'Walk-in Customer';
    const key = cleanPhone || cleanName.toLowerCase();
    const existing = custMap.get(key);
    if (existing) {
      existing.total += amt;
      existing.count += 1;
      if (existing.name === 'Walk-in Customer' && cleanName !== 'Walk-in Customer') {
        existing.name = cleanName;
      }
      if (!existing.phone && cleanPhone) existing.phone = cleanPhone;
      if (toMillis(s.createdAt) > toMillis(existing.lastAt)) existing.lastAt = s.createdAt;
      existing.bills.push(s);
    } else {
      custMap.set(key, {
        key,
        name: cleanName,
        phone: cleanPhone,
        total: amt,
        count: 1,
        lastAt: s.createdAt,
        bills: [s],
      });
    }
  }
  const customerSales = Array.from(custMap.values())
    .map((g) => ({
      ...g,
      bills: [...g.bills].sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)),
    }))
    .sort((a, b) => b.total - a.total);

  // 2. Supplier-wise Purchases
  const supMap = new Map<string, SupplierPurchaseGroup>();
  let purchaseTotal = 0;
  for (const p of purchases) {
    const amt = Number(p.total || 0);
    purchaseTotal += amt;
    const supplierName = String(p.supplierName || '').trim() || 'Walk-in Supplier';
    const key = supplierName.toLowerCase();
    const existing = supMap.get(key);
    if (existing) {
      existing.total += amt;
      existing.count += 1;
      if (toMillis(p.createdAt) > toMillis(existing.lastAt)) existing.lastAt = p.createdAt;
      existing.bills.push(p);
    } else {
      supMap.set(key, {
        key,
        supplierName,
        total: amt,
        count: 1,
        lastAt: p.createdAt,
        bills: [p],
      });
    }
  }
  const supplierPurchases = Array.from(supMap.values())
    .map((g) => ({
      ...g,
      bills: [...g.bills].sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)),
    }))
    .sort((a, b) => b.total - a.total);

  // 3. Employee-wise Salaries
  const salMap = new Map<string, EmployeeSalaryGroup>();
  let salaryTotal = 0;
  for (const r of salaries) {
    const paymentsSum = Array.isArray(r.payments)
      ? r.payments.reduce((acc, pay) => acc + Number(pay?.amount || 0), 0)
      : 0;
    const paid = Number(r.amountPaid || 0) > 0 ? Number(r.amountPaid) : paymentsSum;
    const monthly = Number(r.monthlySalary || 0);
    salaryTotal += paid;
    const staffName = String(r.staffName || '').trim() || 'Employee';
    const key = String(r.staffId || staffName).toLowerCase();
    const latestPayMs = Array.isArray(r.payments)
      ? r.payments.reduce((max, pay) => Math.max(max, Number(pay?.paidAtMs || toMillis(pay?.paymentDate))), 0)
      : 0;
    const recTime = latestPayMs || r.updatedAt || r.createdAt;
    const existing = salMap.get(key);
    if (existing) {
      existing.totalPaid += paid;
      existing.monthlySalary += monthly;
      existing.pending = Math.max(0, existing.monthlySalary - existing.totalPaid);
      existing.count += 1;
      if (!existing.role && r.role) existing.role = r.role;
      if (r.salaryMonth && r.salaryMonth > existing.lastMonth) existing.lastMonth = r.salaryMonth;
      if (toMillis(recTime) > toMillis(existing.lastAt)) existing.lastAt = recTime;
      existing.records.push(r);
    } else {
      salMap.set(key, {
        key,
        staffId: r.staffId || key,
        staffName,
        role: r.role || '',
        totalPaid: paid,
        monthlySalary: monthly,
        pending: Math.max(0, monthly - paid),
        count: 1,
        lastMonth: r.salaryMonth || '',
        lastAt: recTime,
        records: [r],
      });
    }
  }
  const employeeSalaries = Array.from(salMap.values()).sort((a, b) => b.totalPaid - a.totalPaid);

  // 4. Other Expenses (Electricity / Current Bill, Rent, etc.)
  const expenseItems = expenses
    .filter((e) => !e.isDeleted && String(e.status || '').toLowerCase() !== 'rejected' && Number(e.amount || 0) > 0)
    .sort((a, b) => toMillis(b.expenseDate || b.createdAt) - toMillis(a.expenseDate || a.createdAt));

  const expCatMap = new Map<string, ExpenseCategoryGroup>();
  let expensesTotal = 0;
  for (const e of expenseItems) {
    const amt = Number(e.amount || 0);
    expensesTotal += amt;
    const category = String(e.category || 'Other Expenses').trim() || 'Other Expenses';
    const existing = expCatMap.get(category.toLowerCase());
    if (existing) {
      existing.total += amt;
      existing.count += 1;
    } else {
      expCatMap.set(category.toLowerCase(), { category, total: amt, count: 1 });
    }
  }
  const expenseCategories = Array.from(expCatMap.values()).sort((a, b) => b.total - a.total);

  const totalOutflow = purchaseTotal + salaryTotal + expensesTotal;
  const netProfit = salesTotal - totalOutflow;

  return {
    salesTotal,
    purchaseTotal,
    salaryTotal,
    expensesTotal,
    totalOutflow,
    netProfit,
    customerSales,
    supplierPurchases,
    employeeSalaries,
    expenseCategories,
    expenseItems,
  };
}

export function buildOperationalAlerts(params: {
  products: ProductItem[];
  orders: OrderRecord[];
  customers: CustomerRecord[];
  shops?: UserShopRecord[];
}): OperationalAlert[] {
  const alerts: OperationalAlert[] = [];

  params.products.forEach((p) => {
    if (p.quantity <= p.lowStockThreshold) {
      alerts.push({
        id: `lowstock-${p.shopId}-${p.id}`,
        type: 'low_stock',
        severity: p.quantity === 0 ? 'danger' : 'warning',
        title: p.quantity === 0 ? `Out of Stock: ${p.name}` : `Low Stock: ${p.name}`,
        description: `${p.quantity} ${p.unitType} left at ${p.shopName || 'Store'}`,
        shopId: p.shopId,
        shopName: p.shopName,
        targetTab: 'inventory',
      });
    }
  });

  params.orders.forEach((o) => {
    const st = String(o.status || '').toLowerCase();
    if (st.includes('pending') || st.includes('verification')) {
      alerts.push({
        id: `order-${o.shopId}-${o.id}`,
        type: 'pending_order',
        severity: 'info',
        title: `Pending Order #${o.orderId}`,
        description: `${o.customerName} • ${formatINR(o.total)}`,
        shopId: o.shopId,
        shopName: o.shopName,
        targetTab: 'orders',
      });
    }
  });

  const dueTotal = params.customers.reduce((s, c) => s + Number(c.creditBalance || 0), 0);
  if (dueTotal > 0) {
    const dueCount = params.customers.filter((c) => c.creditBalance > 0).length;
    alerts.push({
      id: 'khata-summary',
      type: 'khata_due',
      severity: 'warning',
      title: `${dueCount} Customers Have Khata Due`,
      description: `Total receivable: ${formatINR(dueTotal)}`,
      targetTab: 'customers',
    });
  }

  const now = Date.now();
  const sevenDays = 7 * 24 * 60 * 60 * 1000;
  (params.shops || []).forEach((s) => {
    if (!s.subscriptionExpiry) return;
    const diff = s.subscriptionExpiry - now;
    if (diff <= 0) {
      alerts.push({
        id: `sub-exp-${s.id}`,
        type: 'subscription_expired',
        severity: 'danger',
        title: `Plan Expired: ${s.shopName}`,
        description: `${s.subscriptionPlan} expired on ${formatDateShort(s.subscriptionExpiry)}`,
        shopId: s.id,
        shopName: s.shopName,
        targetTab: 'shops',
      });
    } else if (diff < sevenDays) {
      alerts.push({
        id: `sub-warn-${s.id}`,
        type: 'subscription_expiring',
        severity: 'warning',
        title: `Expiring Soon: ${s.shopName}`,
        description: `${Math.ceil(diff / (24 * 60 * 60 * 1000))} day(s) left on ${s.subscriptionPlan}`,
        shopId: s.id,
        shopName: s.shopName,
        targetTab: 'shops',
      });
    }
  });

  return alerts;
}

/* ==================== CUSTOMER CRM & KHATA MUTATIONS ==================== */

export async function upsertShopCustomer(
  shopId: string,
  payload: {
    phone: string;
    name?: string;
    email?: string;
    customerUid?: string;
    source?: string;
    gstin?: string;
    creditLimit?: number;
    notes?: string;
    defaultAddress?: string;
    tags?: string[];
  }
): Promise<CustomerRecord> {
  const phone10 = normalizePhone10(payload.phone);
  if (!shopId || phone10.length !== 10) {
    throw new Error('Please enter a valid 10-digit mobile number.');
  }

  const ref = doc(db, 'users', shopId, 'customers', phone10);
  const cleanName = String(payload.name || '').trim() || 'Customer';

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const existing = snap.exists() ? snap.data() || {} : {};
    const existingTags = Array.isArray(existing.tags) ? existing.tags : [];
    const nextTags = Array.isArray(payload.tags) ? payload.tags : existingTags;
    const nextSource =
      existing.source && payload.source && existing.source !== payload.source
        ? 'both'
        : existing.source || payload.source || 'pos';

    const nextDoc = {
      id: phone10,
      phone: phone10,
      phoneE164: formatPhoneE164(phone10),
      name: cleanName || existing.name || 'Customer',
      email: String(payload.email ?? existing.email ?? '').trim(),
      customerUid: String(payload.customerUid ?? existing.customerUid ?? ''),
      source: nextSource,
      tags: [...new Set(nextTags)],
      notes: String(payload.notes ?? existing.notes ?? '').trim(),
      defaultAddress: String(payload.defaultAddress ?? existing.defaultAddress ?? '').trim(),
      gstin: String(payload.gstin ?? existing.gstin ?? '').trim().toUpperCase(),
      creditLimit: Number(payload.creditLimit ?? existing.creditLimit ?? DEFAULT_CREDIT_LIMIT),
      creditBalance: Number(existing.creditBalance || 0),
      loyaltyPoints: Number(existing.loyaltyPoints || 0),
      totalOrders: Number(existing.totalOrders || 0),
      posOrders: Number(existing.posOrders || 0),
      onlineOrders: Number(existing.onlineOrders || 0),
      totalSpent: Number(existing.totalSpent || 0),
      updatedAt: serverTimestamp(),
      createdAt: existing.createdAt || serverTimestamp(),
    };

    tx.set(ref, nextDoc, { merge: true });
    return mapCustomerDoc(phone10, nextDoc);
  });
}

export async function updateShopCustomerMeta(
  shopId: string,
  phone: string,
  updates: Partial<{
    name: string;
    creditLimit: number;
    gstin: string;
    notes: string;
    tags: string[];
  }>
) {
  const phone10 = normalizePhone10(phone);
  if (!shopId || phone10.length !== 10) throw new Error('Valid customer phone is required.');
  const ref = doc(db, 'users', shopId, 'customers', phone10);
  const clean: Record<string, any> = { ...updates, updatedAt: serverTimestamp() };
  if (clean.name !== undefined) clean.name = String(clean.name || '').trim() || 'Customer';
  if (clean.gstin !== undefined) clean.gstin = String(clean.gstin || '').trim().toUpperCase();
  if (clean.creditLimit !== undefined) clean.creditLimit = Math.max(0, Number(clean.creditLimit || 0));
  await updateDoc(ref, clean);
}

export async function recordCreditPayment(params: {
  shopId: string;
  phone: string;
  amount: number;
  paymentMode: string;
  note?: string;
  staffName?: string;
}) {
  const phone10 = normalizePhone10(params.phone);
  const payAmount = Number(params.amount || 0);
  if (!params.shopId || phone10.length !== 10) {
    throw new Error('Invalid customer phone number.');
  }
  if (!Number.isFinite(payAmount) || payAmount <= 0) {
    throw new Error('Enter a valid amount greater than ₹0.');
  }

  const customerRef = doc(db, 'users', params.shopId, 'customers', phone10);
  const ledgerRef = doc(collection(db, 'users', params.shopId, 'customers', phone10, 'ledger'));

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(customerRef);
    if (!snap.exists()) throw new Error('Customer record not found.');
    const existing = snap.data() || {};
    const currentCredit = Math.max(0, Number(existing.creditBalance || 0));
    const applied = Math.min(currentCredit, Number(payAmount.toFixed(2)));
    const nextCredit = Math.max(0, Number((currentCredit - payAmount).toFixed(2)));

    tx.update(customerRef, {
      creditBalance: nextCredit,
      lastPaymentAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    tx.set(ledgerRef, {
      type: 'payment_received',
      amount: payAmount,
      appliedAmount: applied,
      paymentMode: params.paymentMode || 'CASH',
      balanceAfter: nextCredit,
      staffName: params.staffName || 'Owner',
      note: (params.note || '').trim() || `Khata payment received via ${params.paymentMode || 'CASH'}`,
      createdAt: serverTimestamp(),
    });

    return { previousCredit: currentCredit, nextCredit, amount: payAmount };
  });
}

export async function adjustCustomerLoyaltyPoints(params: {
  shopId: string;
  phone: string;
  deltaPoints: number;
  reason?: string;
  staffName?: string;
}) {
  const phone10 = normalizePhone10(params.phone);
  const delta = Math.trunc(Number(params.deltaPoints || 0));
  if (!params.shopId || phone10.length !== 10 || delta === 0) {
    throw new Error('Enter valid non-zero points.');
  }

  const customerRef = doc(db, 'users', params.shopId, 'customers', phone10);
  const ledgerRef = doc(collection(db, 'users', params.shopId, 'customers', phone10, 'ledger'));

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(customerRef);
    if (!snap.exists()) throw new Error('Customer not found.');
    const existing = snap.data() || {};
    const current = Math.max(0, Number(existing.loyaltyPoints || 0));
    const next = Math.max(0, current + delta);

    tx.update(customerRef, {
      loyaltyPoints: next,
      updatedAt: serverTimestamp(),
    });

    tx.set(ledgerRef, {
      type: 'manual_adjust',
      points: delta,
      pointsAfter: next,
      staffName: params.staffName || 'Owner',
      note: (params.reason || '').trim() || 'Manual points adjustment',
      createdAt: serverTimestamp(),
    });

    return { previousPoints: current, nextPoints: next };
  });
}

export async function fetchCustomerLedger(
  shopId: string,
  phone: string,
  maxItems = 50
): Promise<CustomerLedgerEntry[]> {
  const phone10 = normalizePhone10(phone);
  if (!shopId || phone10.length !== 10) return [];
  const q = query(
    collection(db, 'users', shopId, 'customers', phone10, 'ledger'),
    orderBy('createdAt', 'desc'),
    limit(maxItems)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
}

export async function openWhatsAppReminder(params: {
  phone: string;
  customerName: string;
  shopName: string;
  creditBalance: number;
  upiId?: string;
}) {
  const phone10 = normalizePhone10(params.phone);
  if (phone10.length !== 10) throw new Error('Valid 10-digit phone number required.');

  const lines = [
    `Hello ${params.customerName || 'Customer'} 🙏`,
    `Gentle reminder from *${params.shopName || 'Our Store'}*.`,
    ``,
    `Your pending Khata (Credit) balance is *₹${Number(params.creditBalance || 0).toFixed(2)}*.`,
  ];
  if (params.upiId) lines.push(`You can pay via UPI ID: *${params.upiId}*`);
  lines.push(``, `Please ignore if already paid. Thank you!`);

  const encoded = encodeURIComponent(lines.join('\n'));
  const waUrl = `https://wa.me/91${phone10}?text=${encoded}`;
  const supported = await Linking.canOpenURL(waUrl);
  await Linking.openURL(
    supported ? waUrl : `whatsapp://send?phone=91${phone10}&text=${encoded}`
  );
}

/* ==================== ORDER, SHOP & SUBSCRIPTION MUTATIONS ==================== */

export async function updateOrderStatusInDb(
  shopId: string,
  orderDocId: string,
  newStatus: string,
  isGlobalMode: boolean,
  options?: { pendingMessage?: string; pendingUntil?: string }
) {
  const primaryCol = isGlobalMode ? 'global_orders' : 'local_orders';
  const payload: Record<string, any> = {
    status: newStatus,
    updatedAt: serverTimestamp(),
  };
  if (options?.pendingMessage) payload.pendingMessage = options.pendingMessage;
  if (options?.pendingUntil) payload.pendingUntil = options.pendingUntil;

  const ref = doc(db, 'users', shopId, primaryCol, orderDocId);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    await updateDoc(ref, payload);
    return;
  }
  const altCol = isGlobalMode ? 'local_orders' : 'global_orders';
  const altRef = doc(db, 'users', shopId, altCol, orderDocId);
  const altSnap = await getDoc(altRef);
  if (altSnap.exists()) {
    await updateDoc(altRef, payload);
    return;
  }
  const legacyRef = doc(db, 'users', shopId, 'orders', orderDocId);
  await updateDoc(legacyRef, payload);
}

export async function updateShopSettingsInDb(
  shopId: string,
  settings: { isShopOpen?: boolean; isOnlineShoppingEnabled?: boolean }
) {
  const payload: Record<string, any> = { updatedAt: serverTimestamp() };
  if (settings.isShopOpen !== undefined) payload.isShopOpen = Boolean(settings.isShopOpen);
  if (settings.isOnlineShoppingEnabled !== undefined) {
    payload.isOnlineShoppingEnabled = Boolean(settings.isOnlineShoppingEnabled);
  }
  await updateDoc(doc(db, 'users', shopId), payload);
}

export async function updateSubscriptionPlanInDb(
  uid: string,
  newPlan: string,
  durationDays: number
) {
  const newExpiry = Date.now() + durationDays * 24 * 60 * 60 * 1000;
  const invLimit = newPlan.includes('Pro') ? -1 : 10;
  const repLimit = newPlan.includes('Pro') ? -1 : 1;
  await updateDoc(doc(db, 'users', uid), {
    userPlan: newPlan,
    subscriptionPlan: newPlan,
    subscriptionActive: true,
    subscriptionExpiry: newExpiry,
    inventoryLimit: invLimit,
    reportLimitMonths: repLimit,
    updatedAt: serverTimestamp(),
  });
}
