import React, { useState } from 'react';
import {
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {
  ConnectedAppId,
  CustomerRecord,
  FinanceExpenseRecord,
  OperationalAlert,
  OrderRecord,
  ProductItem,
  PurchaseInvoice,
  SaleTransaction,
  StaffSalaryRecord,
  UserShopRecord,
} from '../types/crm';
import { CRM_COLORS, CRM_SHADOWS } from '../theme/crmTheme';
import { WalletHeroCard } from '../components/WalletHeroCard';
import { QuickCustomersRow } from '../components/QuickCustomersRow';
import { TransactionsSummaryCard } from '../components/TransactionsSummaryCard';
import { TopAppSwitcherPill } from '../components/AppScopeBar';
import { CONNECTED_APPS_META } from '../services/appScopeService';
import { formatDateShort, formatINR } from '../services/crmRepository';
import { ActivitySection } from './ActivityScreen';

interface HomeScreenProps {
  shopName: string;
  ownerName: string;
  shopCode: string;
  planLabel: string;
  isDemo?: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  selectedApp: ConnectedAppId;
  onOpenAppSwitcher: () => void;
  onOpenReport: () => void;
  customers: CustomerRecord[];
  sales: SaleTransaction[];
  orders: OrderRecord[];
  products: ProductItem[];
  purchases: PurchaseInvoice[];
  salaries?: StaffSalaryRecord[];
  expenses?: FinanceExpenseRecord[];
  shopsCount: number;
  alerts: OperationalAlert[];
  onOpenDrawer: () => void;
  onAddCustomer: () => void;
  onSelectCustomer: (c: CustomerRecord) => void;
  onSeeMoreCustomers: () => void;
  onSeeMoreTransactions: () => void;
  onNavigateActivity: (section: ActivitySection) => void;
  onCollectDueShortcut: () => void;
  activeShop: UserShopRecord | null;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  shopName,
  ownerName,
  shopCode,
  planLabel,
  isDemo,
  refreshing,
  onRefresh,
  selectedApp,
  onOpenAppSwitcher,
  onOpenReport,
  customers,
  sales,
  orders,
  products,
  purchases,
  salaries = [],
  expenses = [],
  shopsCount,
  alerts,
  onOpenDrawer,
  onAddCustomer,
  onSelectCustomer,
  onSeeMoreCustomers,
  onSeeMoreTransactions,
  onNavigateActivity,
  onCollectDueShortcut,
  activeShop,
}) => {
  const [selectedSale, setSelectedSale] = useState<SaleTransaction | null>(null);

  const totalRevenue = sales.reduce((sum, s) => sum + Number(s.total || 0), 0);
  const totalProfit = sales.reduce((sum, s) => sum + Number(s.profit || 0), 0);
  const totalKhataDue = customers.reduce((sum, c) => sum + Number(c.creditBalance || 0), 0);
  const pendingOrders = orders.filter((o) => {
    const st = String(o.status || '').toLowerCase();
    return st.includes('pending') || st.includes('verification') || st.includes('preparing');
  }).length;
  const lowStockCount = products.filter((p) => p.quantity <= p.lowStockThreshold).length;
  const totalPurchaseSpend = purchases.reduce((sum, p) => sum + Number(p.total || 0), 0);

  return (
    <View style={styles.container}>
      {/* Clean Top Bar matching 2nd reference UI */}
      <View style={styles.topBar}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onOpenDrawer}
          style={[styles.circleBtn, CRM_SHADOWS.soft]}
          accessibilityLabel="Open menu"
        >
          <Icon name="menu" size={22} color={CRM_COLORS.textPrimary} />
        </TouchableOpacity>

        <View style={styles.titleBlock}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            Upstage CRM
          </Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            {shopName || 'POS Customer & Store Hub'} • {CONNECTED_APPS_META[selectedApp].shortName}
          </Text>
        </View>

        <TopAppSwitcherPill selectedApp={selectedApp} onPress={onOpenAppSwitcher} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollPad}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={CRM_COLORS.purplePrimary}
          />
        }
      >
        {/* Signature Purple Wallet Card */}
        <WalletHeroCard
          ownerName={ownerName}
          shopName={shopName}
          shopCode={shopCode}
          planLabel={planLabel}
          appBadge={
            selectedApp === 'all'
              ? undefined
              : selectedApp === 'pos'
              ? 'UPSTAGE POS'
              : 'KADAI APP'
          }
          totalRevenue={totalRevenue}
          totalKhataDue={totalKhataDue}
          totalProfit={totalProfit}
          isDemo={isDemo}
          onPrimaryAction={totalKhataDue > 0 ? onCollectDueShortcut : onAddCustomer}
          onCardPress={onSeeMoreTransactions}
        />

        {/* Quick Customers Row (Matches Quick Top-Up) */}
        <QuickCustomersRow
          customers={customers}
          onAddCustomer={onAddCustomer}
          onSelectCustomer={onSelectCustomer}
          onSeeMore={onSeeMoreCustomers}
        />

        {/* Professional Transactions Summary Card (Sales, Purchase, Salary, Other Expenses & Profit) */}
        <TransactionsSummaryCard
          sales={sales}
          purchases={purchases}
          salaries={salaries}
          expenses={expenses}
          onSeeMore={onSeeMoreTransactions}
        />

        {/* Operational Alerts Strip */}
        {alerts.length > 0 && (
          <View style={styles.alertsSection}>
            <Text style={styles.sectionTitle}>Live Alerts</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.alertsRow}
            >
              {alerts.slice(0, 6).map((al) => {
                const bg =
                  al.severity === 'danger'
                    ? CRM_COLORS.dangerBg
                    : al.severity === 'warning'
                    ? CRM_COLORS.warningBg
                    : CRM_COLORS.infoBg;
                const fg =
                  al.severity === 'danger'
                    ? CRM_COLORS.danger
                    : al.severity === 'warning'
                    ? '#B45309'
                    : CRM_COLORS.info;

                return (
                  <TouchableOpacity
                    key={al.id}
                    activeOpacity={0.85}
                    onPress={() => {
                      if (al.targetTab === 'customers') onSeeMoreCustomers();
                      else if (al.targetTab === 'orders') onNavigateActivity('orders');
                      else if (al.targetTab === 'inventory') onNavigateActivity('inventory');
                      else onNavigateActivity('shops');
                    }}
                    style={[styles.alertChip, { backgroundColor: bg }]}
                  >
                    <Icon name="bell-ring-outline" size={16} color={fg} />
                    <View style={{ maxWidth: 205 }}>
                      <Text style={[styles.alertTitle, { color: fg }]} numberOfLines={1}>
                        {al.title}
                      </Text>
                      <Text style={styles.alertDesc} numberOfLines={1}>
                        {al.description}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Store CRM Modules Grid */}
        <View style={styles.modulesSection}>
          <Text style={styles.sectionTitle}>Store Operations</Text>
          <View style={styles.grid}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => onNavigateActivity('orders')}
              style={[styles.modCard, CRM_SHADOWS.soft]}
            >
              <View style={[styles.modIcon, { backgroundColor: CRM_COLORS.purpleTintSoft }]}>
                <Icon name="shopping-outline" size={21} color={CRM_COLORS.purplePrimary} />
              </View>
              <Text style={styles.modTitle}>Orders Queue</Text>
              <Text style={styles.modVal}>
                {orders.length} total •{' '}
                <Text style={{ color: pendingOrders > 0 ? CRM_COLORS.warning : CRM_COLORS.success }}>
                  {pendingOrders} pending
                </Text>
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => onNavigateActivity('inventory')}
              style={[styles.modCard, CRM_SHADOWS.soft]}
            >
              <View style={[styles.modIcon, { backgroundColor: CRM_COLORS.warningBg }]}>
                <Icon name="package-variant-closed" size={21} color="#D97706" />
              </View>
              <Text style={styles.modTitle}>Inventory</Text>
              <Text style={styles.modVal}>
                {products.length} items •{' '}
                <Text style={{ color: lowStockCount > 0 ? CRM_COLORS.danger : CRM_COLORS.success }}>
                  {lowStockCount} low
                </Text>
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => onNavigateActivity('purchases')}
              style={[styles.modCard, CRM_SHADOWS.soft]}
            >
              <View style={[styles.modIcon, { backgroundColor: CRM_COLORS.infoBg }]}>
                <Icon name="truck-delivery-outline" size={21} color={CRM_COLORS.info} />
              </View>
              <Text style={styles.modTitle}>Purchases</Text>
              <Text style={styles.modVal}>
                {purchases.length} bills • {formatINR(totalPurchaseSpend, false)}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => onNavigateActivity('shops')}
              style={[styles.modCard, CRM_SHADOWS.soft]}
            >
              <View style={[styles.modIcon, { backgroundColor: CRM_COLORS.successBg }]}>
                <Icon name="storefront-outline" size={21} color={CRM_COLORS.success} />
              </View>
              <Text style={styles.modTitle}>Shops & Plans</Text>
              <Text style={styles.modVal} numberOfLines={1}>
                {shopsCount > 1
                  ? `${shopsCount} stores`
                  : activeShop?.isShopOpen
                  ? 'Shop Open • Active'
                  : 'Shop Closed'}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            activeOpacity={0.86}
            onPress={onOpenReport}
            style={[styles.reportBanner, CRM_SHADOWS.soft]}
          >
            <View style={styles.reportIconWrap}>
              <Icon name="file-chart-outline" size={22} color={CRM_COLORS.purplePrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.reportTitle}>Executive Reports & Export</Text>
              <Text style={styles.reportSub}>
                Download or share sales, profit, Khata & CSV reports
              </Text>
            </View>
            <Icon name="chevron-right" size={20} color={CRM_COLORS.purplePrimary} />
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Sale Bill Receipt Inspector Modal */}
      <Modal
        visible={Boolean(selectedSale)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedSale(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.receiptCard}>
            {selectedSale && (
              <>
                <View style={styles.receiptHeader}>
                  <View>
                    <Text style={styles.receiptTitle}>Bill #{selectedSale.billNo}</Text>
                    <Text style={styles.receiptSub}>
                      {selectedSale.billDate || formatDateShort(selectedSale.createdAt)} •{' '}
                      {selectedSale.paymentMode}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setSelectedSale(null)}
                    style={styles.receiptClose}
                  >
                    <Icon name="close" size={18} color={CRM_COLORS.textSecondary} />
                  </TouchableOpacity>
                </View>

                {selectedSale.customerName ? (
                  <View style={styles.custStrip}>
                    <Icon name="account-outline" size={16} color={CRM_COLORS.purplePrimary} />
                    <Text style={styles.custStripText}>
                      {selectedSale.customerName}
                      {selectedSale.customerPhone ? ` (+91 ${selectedSale.customerPhone})` : ''}
                    </Text>
                  </View>
                ) : null}

                <ScrollView style={{ maxHeight: 210, marginTop: 10 }}>
                  {(selectedSale.items || []).map((item, idx) => {
                    const price = Number(item.salesPrice ?? item.price ?? 0);
                    return (
                      <View key={idx} style={styles.lineRow}>
                        <Text style={styles.lineName} numberOfLines={1}>
                          {item.qty}x {item.name || item.itemName || 'Item'}
                        </Text>
                        <Text style={styles.lineAmt}>{formatINR(price * item.qty)}</Text>
                      </View>
                    );
                  })}
                </ScrollView>

                <View style={styles.receiptFooter}>
                  <View>
                    <Text style={styles.footerLabel}>Gross Total</Text>
                    <Text style={styles.footerTotal}>{formatINR(selectedSale.total)}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.footerLabel}>Profit Margin</Text>
                    <Text style={[styles.footerTotal, { color: CRM_COLORS.success }]}>
                      +{formatINR(selectedSale.profit)}
                    </Text>
                  </View>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: CRM_COLORS.bg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 12,
  },
  circleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: CRM_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  headerSub: {
    fontSize: 12,
    fontWeight: '500',
    color: CRM_COLORS.textSecondary,
    marginTop: 2,
  },
  scrollPad: {
    paddingHorizontal: 18,
    paddingBottom: 28,
  },
  reportBanner: {
    marginTop: 12,
    backgroundColor: CRM_COLORS.surface,
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: CRM_COLORS.purpleTint,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  reportIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: CRM_COLORS.purpleTintSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reportTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
  },
  reportSub: {
    fontSize: 11.5,
    color: CRM_COLORS.textSecondary,
    marginTop: 2,
  },
  alertsSection: {
    marginTop: 22,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: CRM_COLORS.textPrimary,
    marginBottom: 12,
    letterSpacing: -0.2,
  },
  alertsRow: {
    gap: 10,
    paddingRight: 8,
  },
  alertChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 16,
  },
  alertTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  alertDesc: {
    fontSize: 11.5,
    color: CRM_COLORS.textSecondary,
    marginTop: 1,
  },
  modulesSection: {
    marginTop: 22,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  modCard: {
    width: '48%',
    backgroundColor: CRM_COLORS.surface,
    borderRadius: 20,
    padding: 15,
    borderWidth: 1,
    borderColor: CRM_COLORS.borderSoft,
  },
  modIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  modTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: CRM_COLORS.textPrimary,
  },
  modVal: {
    fontSize: 12,
    fontWeight: '600',
    color: CRM_COLORS.textSecondary,
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    justifyContent: 'center',
    padding: 20,
  },
  receiptCard: {
    backgroundColor: CRM_COLORS.surface,
    borderRadius: 24,
    padding: 20,
  },
  receiptHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  receiptTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
  },
  receiptSub: {
    fontSize: 12,
    color: CRM_COLORS.textSecondary,
    marginTop: 2,
  },
  receiptClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: CRM_COLORS.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  custStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: CRM_COLORS.purpleTintSoft,
    borderRadius: 12,
    padding: 10,
    marginTop: 12,
  },
  custStripText: {
    fontSize: 13,
    fontWeight: '700',
    color: CRM_COLORS.purplePrimary,
  },
  lineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: CRM_COLORS.borderSoft,
  },
  lineName: {
    flex: 1,
    fontSize: 13.5,
    color: CRM_COLORS.textPrimary,
    paddingRight: 10,
  },
  lineAmt: {
    fontSize: 13.5,
    fontWeight: '700',
    color: CRM_COLORS.textPrimary,
  },
  receiptFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: CRM_COLORS.border,
  },
  footerLabel: {
    fontSize: 11.5,
    color: CRM_COLORS.textSecondary,
    fontWeight: '600',
  },
  footerTotal: {
    fontSize: 18,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
    marginTop: 2,
  },
});
