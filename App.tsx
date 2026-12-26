import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { CRM_COLORS } from './src/theme/crmTheme';
import {
  ConnectedAppId,
  CrmSession,
  CustomerRecord,
  FinanceExpenseRecord,
  KadaiAppCustomer,
  OrderRecord,
  ProductItem,
  PurchaseInvoice,
  ReportRange,
  SaleTransaction,
  StaffMember,
  StaffSalaryRecord,
  UserShopRecord,
} from './src/types/crm';
import { scopeCrmDataByApp } from './src/services/appScopeService';
import { getSavedCrmSession, signOutCrmUser } from './src/services/authService';
import {
  adjustCustomerLoyaltyPoints,
  buildOperationalAlerts,
  loadEcosystemSnapshot,
  normalizePhone10,
  recordCreditPayment,
  subscribeToKadaiAppCustomers,
  subscribeToShopCrmData,
  updateOrderStatusInDb,
  updateShopCustomerMeta,
  updateShopSettingsInDb,
  updateSubscriptionPlanInDb,
  upsertShopCustomer,
} from './src/services/crmRepository';
import {
  DEMO_CUSTOMERS,
  DEMO_EXPENSES,
  DEMO_KADAI_CUSTOMERS,
  DEMO_ORDERS,
  DEMO_PRODUCTS,
  DEMO_PURCHASES,
  DEMO_SALARIES,
  DEMO_SALES,
  DEMO_SHOP,
  DEMO_STAFF,
} from './src/data/demoData';
import { LoginScreen } from './src/screens/LoginScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { StatisticScreen } from './src/screens/StatisticScreen';
import { CustomersScreen } from './src/screens/CustomersScreen';
import { ActivityScreen, ActivitySection } from './src/screens/ActivityScreen';
import { BottomTabBar, MainTabKey } from './src/components/BottomTabBar';
import { Customer360Modal } from './src/components/Customer360Modal';
import { AddCustomerModal } from './src/components/AddCustomerModal';
import { QuickActionHubModal } from './src/components/QuickActionHubModal';
import { SideDrawerModal } from './src/components/SideDrawerModal';
import { ConnectedAppsModal } from './src/components/ConnectedAppsModal';
import { ReportModal } from './src/components/ReportModal';

export default function App() {
  const { width: windowWidth } = useWindowDimensions();
  const isTablet = windowWidth >= 700;
  const [booting, setBooting] = useState(true);
  const [session, setSession] = useState<CrmSession | null>(null);
  const [activeTab, setActiveTab] = useState<MainTabKey>('home');
  const [activitySection, setActivitySection] = useState<ActivitySection>('orders');

  const [refreshing, setRefreshing] = useState(false);
  const [shops, setShops] = useState<UserShopRecord[]>([]);
  const [selectedShopId, setSelectedShopId] = useState<string | null>(null);
  const [activeShopProfile, setActiveShopProfile] = useState<UserShopRecord | null>(null);
  const [selectedApp, setSelectedApp] = useState<ConnectedAppId>('all');

  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [kadaiCustomers, setKadaiCustomers] = useState<KadaiAppCustomer[]>([]);
  const [sales, setSales] = useState<SaleTransaction[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [purchases, setPurchases] = useState<PurchaseInvoice[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [salaries, setSalaries] = useState<StaffSalaryRecord[]>([]);
  const [expenses, setExpenses] = useState<FinanceExpenseRecord[]>([]);

  // Modals
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [hubOpen, setHubOpen] = useState(false);
  const [appsModalOpen, setAppsModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportInitialRange, setReportInitialRange] = useState<ReportRange>('30d');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  useEffect(() => {
    getSavedCrmSession()
      .then((saved) => setSession(saved))
      .finally(() => setBooting(false));
  }, []);

  const loadMasterData = useCallback(async () => {
    setRefreshing(true);
    try {
      const snap = await loadEcosystemSnapshot();
      setShops(snap.shops);
      setKadaiCustomers(snap.kadaiCustomers || []);
      setCustomers(snap.customers);
      setSales(snap.sales);
      setOrders(snap.orders);
      setProducts(snap.products);
      setPurchases(snap.purchases);
      setSalaries(snap.salaries || []);
      setExpenses(snap.expenses || []);
      if (snap.shops.length > 0 && !activeShopProfile) {
        setActiveShopProfile(snap.shops[0]);
      }
    } catch (e: any) {
      Alert.alert('Database Sync Error', e?.message || 'Unable to load Firebase data.');
    } finally {
      setRefreshing(false);
    }
  }, [activeShopProfile]);

  useEffect(() => {
    if (!session) return;

    if (session.mode === 'demo') {
      setActiveShopProfile(DEMO_SHOP);
      setShops([DEMO_SHOP]);
      setCustomers(DEMO_CUSTOMERS);
      setKadaiCustomers(DEMO_KADAI_CUSTOMERS);
      setSales(DEMO_SALES);
      setOrders(DEMO_ORDERS);
      setProducts(DEMO_PRODUCTS);
      setPurchases(DEMO_PURCHASES);
      setStaff(DEMO_STAFF);
      setSalaries(DEMO_SALARIES);
      setExpenses(DEMO_EXPENSES);
      return;
    }

    if (session.mode === 'master' && !selectedShopId) {
      loadMasterData();
      const unsubKadai = subscribeToKadaiAppCustomers(setKadaiCustomers);
      return () => unsubKadai();
    }

    const targetShopId = selectedShopId || session.uid;
    const unsub = subscribeToShopCrmData(targetShopId, {
      onShopProfile: (s) => setActiveShopProfile(s),
      onCustomers: setCustomers,
      onSales: setSales,
      onOrders: setOrders,
      onProducts: setProducts,
      onPurchases: setPurchases,
      onStaff: setStaff,
      onSalaries: setSalaries,
      onExpenses: setExpenses,
      onError: (err) => console.warn('Shop CRM listener error:', err.message),
    });
    const unsubKadai = subscribeToKadaiAppCustomers(setKadaiCustomers);

    return () => {
      unsub();
      unsubKadai();
    };
  }, [session, selectedShopId, loadMasterData]);

  const effectiveShopId = useMemo(() => {
    if (selectedShopId) return selectedShopId;
    if (activeShopProfile?.id) return activeShopProfile.id;
    return session?.uid || DEMO_SHOP.id;
  }, [selectedShopId, activeShopProfile, session]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  const scopedData = useMemo(
    () =>
      scopeCrmDataByApp({
        app: selectedApp,
        customers,
        kadaiCustomers,
        sales,
        orders,
      }),
    [selectedApp, customers, kadaiCustomers, sales, orders]
  );

  const alerts = useMemo(
    () =>
      buildOperationalAlerts({
        products,
        orders: scopedData.orders,
        customers: scopedData.customers,
        shops: session?.mode === 'master' ? shops : activeShopProfile ? [activeShopProfile] : [],
      }),
    [products, scopedData.orders, scopedData.customers, shops, activeShopProfile, session?.mode]
  );

  const pendingOrdersCount = useMemo(
    () =>
      scopedData.orders.filter((o) => {
        const st = String(o.status || '').toLowerCase();
        return st.includes('pending') || st.includes('verification');
      }).length,
    [scopedData.orders]
  );

  const handleRefresh = async () => {
    if (!session || session.mode === 'demo') return;
    if (session.mode === 'master' && !selectedShopId) {
      await loadMasterData();
    } else {
      setRefreshing(true);
      setTimeout(() => setRefreshing(false), 500);
    }
  };

  const handleSaveCustomer = async (payload: {
    phone: string;
    name: string;
    gstin: string;
    creditLimit: number;
    notes: string;
  }) => {
    if (session?.mode === 'demo') {
      setCustomers((prev) => [
        {
          id: payload.phone,
          phone: payload.phone,
          name: payload.name,
          gstin: payload.gstin,
          creditLimit: payload.creditLimit,
          notes: payload.notes,
          tags: ['Regular'],
          creditBalance: 0,
          loyaltyPoints: 0,
          totalOrders: 0,
          posOrders: 0,
          onlineOrders: 0,
          totalSpent: 0,
          lastOrderAt: Date.now(),
        },
        ...prev.filter((c) => c.phone !== payload.phone),
      ]);
      return;
    }
    await upsertShopCustomer(effectiveShopId, payload);
  };

  const handleRecordPayment = async (payload: {
    phone: string;
    amount: number;
    paymentMode: string;
    note: string;
  }) => {
    if (session?.mode === 'demo') {
      setCustomers((prev) =>
        prev.map((c) =>
          c.phone === payload.phone
            ? { ...c, creditBalance: Math.max(0, c.creditBalance - payload.amount) }
            : c
        )
      );
      return;
    }
    await recordCreditPayment({
      shopId: effectiveShopId,
      phone: payload.phone,
      amount: payload.amount,
      paymentMode: payload.paymentMode,
      note: payload.note,
      staffName: session?.displayName || 'Owner',
    });
  };

  const handleAdjustPoints = async (payload: {
    phone: string;
    deltaPoints: number;
    reason: string;
  }) => {
    if (session?.mode === 'demo') {
      setCustomers((prev) =>
        prev.map((c) =>
          c.phone === payload.phone
            ? { ...c, loyaltyPoints: Math.max(0, c.loyaltyPoints + payload.deltaPoints) }
            : c
        )
      );
      return;
    }
    await adjustCustomerLoyaltyPoints({
      shopId: effectiveShopId,
      phone: payload.phone,
      deltaPoints: payload.deltaPoints,
      reason: payload.reason,
      staffName: session?.displayName || 'Owner',
    });
  };

  const handleUpdateCustomerMeta = async (
    phone: string,
    updates: { name: string; creditLimit: number; gstin: string; notes: string; tags: string[] }
  ) => {
    if (session?.mode === 'demo') {
      setCustomers((prev) =>
        prev.map((c) => (c.phone === phone ? { ...c, ...updates } : c))
      );
      return;
    }
    await updateShopCustomerMeta(effectiveShopId, phone, updates);
  };

  const handleUpdateOrderStatus = async (order: OrderRecord, status: string) => {
    if (session?.mode === 'demo') {
      setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status } : o)));
      return;
    }
    await updateOrderStatusInDb(order.shopId, order.id, status, order.isGlobalMode);
  };

  const handleToggleShopOpen = async (shopId: string, val: boolean) => {
    if (session?.mode === 'demo') {
      setActiveShopProfile((prev) => (prev ? { ...prev, isShopOpen: val } : prev));
      return;
    }
    await updateShopSettingsInDb(shopId, { isShopOpen: val });
  };

  const handleToggleOnlineStore = async (shopId: string, val: boolean) => {
    if (session?.mode === 'demo') {
      setActiveShopProfile((prev) => (prev ? { ...prev, isOnlineShoppingEnabled: val } : prev));
      return;
    }
    await updateShopSettingsInDb(shopId, { isOnlineShoppingEnabled: val });
  };

  const handleToggleAllApps = async (shopId: string, val: boolean) => {
    if (session?.mode === 'demo') {
      setActiveShopProfile((prev) =>
        prev ? { ...prev, isShopOpen: val, isOnlineShoppingEnabled: val } : prev
      );
      return;
    }
    await updateShopSettingsInDb(shopId, { isShopOpen: val, isOnlineShoppingEnabled: val });
  };

  const handleExtendPlan = async (shopId: string, plan: string, days: number) => {
    if (session?.mode === 'demo') return;
    await updateSubscriptionPlanInDb(shopId, plan, days);
    await loadMasterData();
  };

  const kadaiOrdersCount = useMemo(
    () =>
      orders.filter((o) => String(o.orderId || '').startsWith('KADAI-') || Boolean(o.customerUid))
        .length,
    [orders]
  );

  const handleSyncKadaiCustomer = async (k: KadaiAppCustomer) => {
    const phone10 = normalizePhone10(k.mobile);
    if (!phone10) throw new Error('Kadai user has no valid 10-digit mobile number.');
    const addr = k.address?.fullAddress || k.address?.googleFormattedAddress || '';
    if (session?.mode === 'demo') {
      setCustomers((prev) => [
        {
          id: phone10,
          phone: phone10,
          name: k.name,
          email: k.email || '',
          customerUid: k.uid,
          source: 'website',
          tags: ['Online'],
          defaultAddress: addr,
          creditLimit: 5000,
          creditBalance: 0,
          loyaltyPoints: 0,
          totalOrders: 0,
          posOrders: 0,
          onlineOrders: 0,
          totalSpent: 0,
          lastOrderAt: Date.now(),
        },
        ...prev.filter((c) => c.phone !== phone10),
      ]);
      return;
    }
    await upsertShopCustomer(effectiveShopId, {
      phone: phone10,
      name: k.name,
      email: k.email,
      customerUid: k.uid,
      source: 'website',
      defaultAddress: addr,
      tags: ['Online'],
    });
  };

  const handleSignOut = async () => {
    setDrawerOpen(false);
    await signOutCrmUser();
    setSession(null);
    setSelectedShopId(null);
    setActiveShopProfile(null);
  };

  if (booting) {
    return (
      <SafeAreaProvider>
        <View style={styles.bootWrap}>
          <ActivityIndicator size="large" color={CRM_COLORS.purplePrimary} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" backgroundColor={CRM_COLORS.bg} />
      {!session ? (
        <SafeAreaView style={styles.safeRoot}>
          <LoginScreen onSuccess={(s) => setSession(s)} />
        </SafeAreaView>
      ) : (
        <SafeAreaView style={styles.safeRoot} edges={['top']}>
          <View
            style={[
              { flex: 1, width: '100%' },
              isTablet && { maxWidth: 780, alignSelf: 'center' },
            ]}
          >
            {activeTab === 'home' && (
              <HomeScreen
                shopName={
                  selectedShopId === null && session.mode === 'master'
                    ? 'All Ecosystem Shops'
                    : activeShopProfile?.shopName || session.shopName
                }
                ownerName={activeShopProfile?.ownerName || session.displayName}
                shopCode={activeShopProfile?.customShopUid || effectiveShopId}
                planLabel={activeShopProfile?.subscriptionPlan || 'PRO'}
                isDemo={session.mode === 'demo'}
                refreshing={refreshing}
                onRefresh={handleRefresh}
                selectedApp={selectedApp}
                onOpenAppSwitcher={() => setAppsModalOpen(true)}
                onOpenReport={() => {
                  setReportInitialRange('30d');
                  setReportModalOpen(true);
                }}
                customers={scopedData.customers}
                sales={scopedData.sales}
                orders={scopedData.orders}
                products={products}
                purchases={purchases}
                salaries={salaries}
                expenses={expenses}
                shopsCount={shops.length || 1}
                alerts={alerts}
                activeShop={activeShopProfile}
                onOpenDrawer={() => setDrawerOpen(true)}
                onAddCustomer={() => setAddModalOpen(true)}
                onSelectCustomer={(c) => setSelectedCustomerId(c.id)}
                onSeeMoreCustomers={() => setActiveTab('customers')}
                onSeeMoreTransactions={() => setActiveTab('statistic')}
                onNavigateActivity={(sec) => {
                  setActivitySection(sec);
                  setActiveTab('activity');
                }}
                onCollectDueShortcut={() => {
                  const firstDue = scopedData.customers.find((c) => c.creditBalance > 0);
                  if (firstDue) setSelectedCustomerId(firstDue.id);
                  else setAddModalOpen(true);
                }}
              />
            )}

            {activeTab === 'statistic' && (
              <StatisticScreen
                sales={scopedData.sales}
                customers={scopedData.customers}
                orders={scopedData.orders}
                selectedApp={selectedApp}
                onSelectCustomer={(c) => setSelectedCustomerId(c.id)}
                onOpenReport={(range) => {
                  setReportInitialRange(range);
                  setReportModalOpen(true);
                }}
              />
            )}

            {activeTab === 'customers' && (
              <CustomersScreen
                customers={scopedData.customers}
                kadaiCustomers={kadaiCustomers}
                shopName={activeShopProfile?.shopName || session.shopName}
                shopUpiId={activeShopProfile?.upiId}
                selectedApp={selectedApp}
                onOpenReport={() => {
                  setReportInitialRange('30d');
                  setReportModalOpen(true);
                }}
                onAddCustomer={() => setAddModalOpen(true)}
                onSelectCustomer={(c) => setSelectedCustomerId(c.id)}
                onSyncKadaiCustomer={handleSyncKadaiCustomer}
              />
            )}

            {activeTab === 'activity' && (
              <ActivityScreen
                section={activitySection}
                onChangeSection={setActivitySection}
                orders={scopedData.orders}
                products={products}
                purchases={purchases}
                shops={shops}
                activeShop={activeShopProfile}
                staff={staff}
                isMasterMode={session.mode === 'master'}
                onUpdateOrderStatus={handleUpdateOrderStatus}
                onToggleShopOpen={handleToggleShopOpen}
                onToggleOnlineStore={handleToggleOnlineStore}
                onExtendPlan={handleExtendPlan}
                onSelectShopScope={(id) => {
                  setSelectedShopId(id);
                  setActiveTab('home');
                }}
              />
            )}
          </View>

          <BottomTabBar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onPressCenterFab={() => setHubOpen(true)}
            pendingBadgeCount={pendingOrdersCount}
          />

          <Customer360Modal
            customer={selectedCustomer}
            shopId={effectiveShopId}
            shopName={activeShopProfile?.shopName || session.shopName}
            shopUpiId={activeShopProfile?.upiId}
            isDemo={session.mode === 'demo'}
            sales={sales}
            orders={orders}
            onClose={() => setSelectedCustomerId(null)}
            onRecordPayment={handleRecordPayment}
            onAdjustPoints={handleAdjustPoints}
            onUpdateMeta={handleUpdateCustomerMeta}
          />

          <AddCustomerModal
            visible={addModalOpen}
            onClose={() => setAddModalOpen(false)}
            onSave={handleSaveCustomer}
          />

          <QuickActionHubModal
            visible={hubOpen}
            onClose={() => setHubOpen(false)}
            customers={customers}
            onSelectCustomer={(c) => setSelectedCustomerId(c.id)}
            onCreateNewWithPhone={() => setAddModalOpen(true)}
            onNavigateOrders={() => {
              setActivitySection('orders');
              setActiveTab('activity');
            }}
            onNavigateInventory={() => {
              setActivitySection('inventory');
              setActiveTab('activity');
            }}
          />

          <SideDrawerModal
            visible={drawerOpen}
            onClose={() => setDrawerOpen(false)}
            session={session}
            activeShop={activeShopProfile}
            allShops={shops}
            selectedShopId={selectedShopId}
            selectedApp={selectedApp}
            appSummaries={scopedData.appSummaries}
            kadaiUsersCount={kadaiCustomers.length}
            kadaiOrdersCount={kadaiOrdersCount}
            onOpenReport={() => {
              setReportInitialRange('30d');
              setReportModalOpen(true);
            }}
            onSelectShopScope={(id) => setSelectedShopId(id)}
            onToggleShopOpen={(v) =>
              activeShopProfile && handleToggleShopOpen(activeShopProfile.id, v)
            }
            onToggleOnlineStore={(v) =>
              activeShopProfile && handleToggleOnlineStore(activeShopProfile.id, v)
            }
            onToggleAllApps={(v) =>
              activeShopProfile && handleToggleAllApps(activeShopProfile.id, v)
            }
            onRefresh={handleRefresh}
            onSignOut={handleSignOut}
          />

          <ConnectedAppsModal
            visible={appsModalOpen}
            selectedApp={selectedApp}
            appSummaries={scopedData.appSummaries}
            onSelectApp={setSelectedApp}
            onClose={() => setAppsModalOpen(false)}
          />

          <ReportModal
            visible={reportModalOpen}
            onClose={() => setReportModalOpen(false)}
            shopName={
              selectedShopId === null && session.mode === 'master'
                ? 'All Ecosystem Shops'
                : activeShopProfile?.shopName || session.shopName
            }
            ownerName={activeShopProfile?.ownerName || session.displayName}
            initialApp={selectedApp}
            initialRange={reportInitialRange}
            customers={customers}
            kadaiCustomers={kadaiCustomers}
            sales={sales}
            orders={orders}
            products={products}
            purchases={purchases}
          />
        </SafeAreaView>
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
    backgroundColor: CRM_COLORS.bg,
  },
  bootWrap: {
    flex: 1,
    backgroundColor: CRM_COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
