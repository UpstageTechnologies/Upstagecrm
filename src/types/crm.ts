export type ConnectedAppId = 'all' | 'pos' | 'kadai';

export type ReportType = 'executive' | 'customers' | 'sales' | 'operations';
export type ReportRange = 'today' | '7d' | '30d' | 'all';
export type ReportFormat = 'summary' | 'csv';

export interface AppScopeSummary {
  id: ConnectedAppId;
  name: string;
  shortName: string;
  subtitle: string;
  customerCount: number;
  salesCount: number;
  salesTotal: number;
  ordersCount: number;
  isLive: boolean;
}

export type AuthMode = 'master' | 'shop' | 'demo';

export interface CrmSession {
  uid: string;
  email: string;
  displayName: string;
  role: 'master' | 'admin' | 'seller' | 'demo';
  mode: AuthMode;
  shopName: string;
  authSource: 'scaner-billing' | 'login-form' | 'demo';
}

export interface AddressStructure {
  fullAddress?: string;
  country?: string;
  state?: string;
  district?: string;
  city?: string;
  area?: string;
  phoneNumber?: string;
}

export interface UserShopRecord {
  id: string;
  authUid?: string;
  customShopUid?: string;
  shopName: string;
  ownerName: string;
  email: string;
  phone: string;
  role: string;
  shopType: string;
  gstNumber?: string;
  upiId?: string;
  deliveryScope?: string;
  address?: string | AddressStructure;
  subscriptionPlan: string;
  subscriptionActive: boolean;
  subscriptionExpiry: number | null;
  razorpayPaymentId?: string;
  isOnlineShoppingEnabled: boolean;
  isShopOpen: boolean;
  createdAt?: any;
  // Aggregated CRM metrics
  productCount?: number;
  salesCount?: number;
  salesTotal?: number;
  profitTotal?: number;
  ordersCount?: number;
  purchaseCount?: number;
  purchaseTotal?: number;
  customerCount?: number;
  khataDueTotal?: number;
}

export interface KadaiAppCustomer {
  id: string;
  uid: string;
  name: string;
  fullName?: string;
  mobile: string;
  email?: string;
  age?: number;
  profession?: string;
  address?: AddressStructure & {
    pincode?: string;
    googleFormattedAddress?: string;
    formatted_address?: string;
  };
  fcmToken?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface CustomerRecord {
  id: string;
  phone: string;
  phoneE164?: string;
  name: string;
  email?: string;
  customerUid?: string;
  source?: 'pos' | 'website' | 'both' | string;
  tags: string[];
  notes?: string;
  defaultAddress?: string;
  gstin?: string;
  creditLimit: number;
  creditBalance: number;
  loyaltyPoints: number;
  totalOrders: number;
  posOrders: number;
  onlineOrders: number;
  totalSpent: number;
  lastOrderAt?: any;
  lastBillNo?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface CustomerLedgerEntry {
  id: string;
  type:
    | 'credit_sale'
    | 'payment_received'
    | 'loyalty_earn'
    | 'loyalty_redeem'
    | 'manual_adjust'
    | string;
  amount?: number;
  points?: number;
  balanceAfter?: number;
  pointsAfter?: number;
  discountAmount?: number;
  paymentMode?: string;
  billNo?: string;
  staffName?: string;
  note?: string;
  createdAt?: any;
}

export interface SaleLineItem {
  name?: string;
  itemName?: string;
  price?: number;
  salesPrice?: number;
  purchasePrice?: number;
  qty: number;
  unitType?: string;
}

export interface SaleTransaction {
  id: string;
  shopId: string;
  shopName?: string;
  billNo: string;
  invoiceId: string;
  billDate?: string;
  items: SaleLineItem[];
  total: number;
  profit: number;
  paymentMode: string;
  isGlobalMode: boolean;
  source?: string;
  onlineOrderId?: string;
  customerUid?: string;
  customerName?: string;
  customerPhone?: string;
  createdAt: any;
}

export interface ProductItem {
  id: string;
  shopId: string;
  shopName?: string;
  name: string;
  barcode: string;
  salesPrice: number;
  purchasePrice: number;
  quantity: number;
  lowStockThreshold: number;
  category: string;
  unitType: string;
  isGlobal: boolean;
  createdAt?: any;
}

export interface PurchaseInvoice {
  id: string;
  shopId: string;
  shopName?: string;
  billNo: string;
  supplierName: string;
  items: SaleLineItem[];
  total: number;
  isGlobal: boolean;
  createdAt: any;
}

export interface SalaryPaymentItem {
  id: string;
  amount: number;
  paymentDate?: string;
  paymentMethod?: string;
  note?: string;
  paidAtMs?: number;
}

export interface StaffSalaryRecord {
  id: string;
  shopId: string;
  shopName?: string;
  staffId: string;
  staffName: string;
  role?: string;
  salaryMonth: string;
  monthlySalary: number;
  amountPaid: number;
  status: string;
  payments: SalaryPaymentItem[];
  createdAt?: any;
  updatedAt?: any;
}

export interface FinanceExpenseRecord {
  id: string;
  shopId: string;
  shopName?: string;
  title: string;
  category: string;
  description?: string;
  vendorName?: string;
  amount: number;
  expenseDate?: string;
  paymentMethod?: string;
  status: string;
  isDeleted?: boolean;
  createdAt?: any;
}

export interface OrderRecord {
  id: string;
  shopId: string;
  shopName?: string;
  orderId: string;
  orderType: string;
  customerUid?: string;
  customerName: string;
  customerPhone?: string;
  deliveryAddress?: string | AddressStructure;
  items: SaleLineItem[];
  total: number;
  status: string;
  paymentMode?: string;
  paymentStatus?: string;
  isGlobalMode: boolean;
  createdAt: any;
}

export interface StaffMember {
  id: string;
  name: string;
  role?: string;
  phone?: string;
  isActive?: boolean;
  status?: string;
}

export interface OperationalAlert {
  id: string;
  type: 'low_stock' | 'subscription_expired' | 'subscription_expiring' | 'pending_order' | 'khata_due';
  severity: 'danger' | 'warning' | 'info';
  title: string;
  description: string;
  shopId?: string;
  shopName?: string;
  targetTab: 'customers' | 'orders' | 'inventory' | 'shops';
}
