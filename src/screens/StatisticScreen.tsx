import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {
  ConnectedAppId,
  CustomerRecord,
  OrderRecord,
  SaleTransaction,
} from '../types/crm';
import { CRM_COLORS, CRM_SHADOWS } from '../theme/crmTheme';
import { SvgTrendChart } from '../components/SvgTrendChart';
import { CONNECTED_APPS_META } from '../services/appScopeService';
import { formatINR, toMillis } from '../services/crmRepository';

interface StatisticScreenProps {
  sales: SaleTransaction[];
  customers: CustomerRecord[];
  orders: OrderRecord[];
  selectedApp: ConnectedAppId;
  onSelectCustomer: (c: CustomerRecord) => void;
  onOpenReport: (range: '7d' | '30d' | 'all') => void;
}

export const StatisticScreen: React.FC<StatisticScreenProps> = ({
  sales,
  customers,
  orders,
  selectedApp,
  onSelectCustomer,
  onOpenReport,
}) => {
  const [range, setRange] = useState<'7d' | '30d' | 'all'>('30d');

  const filteredSales = useMemo(() => {
    if (range === 'all') return sales;
    const days = range === '7d' ? 7 : 30;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return sales.filter((s) => toMillis(s.createdAt) >= cutoff);
  }, [sales, range]);

  const filteredOrders = useMemo(() => {
    if (range === 'all') return orders;
    const days = range === '7d' ? 7 : 30;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return orders.filter((o) => toMillis(o.createdAt) >= cutoff);
  }, [orders, range]);

  const metrics = useMemo(() => {
    const gross = filteredSales.reduce((s, x) => s + Number(x.total || 0), 0);
    const profit = filteredSales.reduce((s, x) => s + Number(x.profit || 0), 0);
    const avg = filteredSales.length ? gross / filteredSales.length : 0;
    const due = customers.reduce((s, c) => s + Number(c.creditBalance || 0), 0);
    const ordersTotal = filteredOrders.reduce((s, o) => s + Number(o.total || 0), 0);
    return {
      gross,
      profit,
      avg,
      due,
      bills: filteredSales.length,
      ordersCount: filteredOrders.length,
      ordersTotal,
    };
  }, [filteredSales, filteredOrders, customers]);

  const chartPoints = useMemo(() => {
    const days = range === '7d' ? 7 : 10;
    const buckets = new Map<string, number>();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      buckets.set(label, 0);
    }
    filteredSales.forEach((s) => {
      const ms = toMillis(s.createdAt);
      if (!ms) return;
      const label = new Date(ms).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      if (buckets.has(label)) {
        buckets.set(label, (buckets.get(label) || 0) + Number(s.total || 0));
      }
    });
    return Array.from(buckets.entries()).map(([label, value]) => ({
      label,
      value: Math.round(value),
    }));
  }, [filteredSales, range]);

  const paymentBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    let total = 0;
    filteredSales.forEach((s) => {
      const mode = (s.paymentMode || 'CASH').toUpperCase();
      counts[mode] = (counts[mode] || 0) + Number(s.total || 0);
      total += Number(s.total || 0);
    });
    const palette: Record<string, string> = {
      UPI: CRM_COLORS.purplePrimary,
      CASH: CRM_COLORS.success,
      CARD: CRM_COLORS.info,
      ONLINE: '#8B5CF6',
      CREDIT: CRM_COLORS.danger,
    };
    return Object.entries(counts)
      .map(([mode, amount]) => ({
        mode,
        amount,
        pct: total > 0 ? Math.round((amount / total) * 100) : 0,
        color: palette[mode] || CRM_COLORS.purpleLight,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [filteredSales]);

  const topCustomers = useMemo(
    () => [...customers].sort((a, b) => b.totalSpent - a.totalSpent).slice(0, 5),
    [customers]
  );

  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    filteredSales.forEach((s) => {
      (s.items || []).forEach((it) => {
        const name = it.name || it.itemName || 'Product';
        const price = Number(it.salesPrice ?? it.price ?? 0);
        const cur = map.get(name) || { name, qty: 0, revenue: 0 };
        cur.qty += Number(it.qty || 1);
        cur.revenue += price * Number(it.qty || 1);
        map.set(name, cur);
      });
    });
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [filteredSales]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View style={styles.headerTitleCol}>
            <Text style={styles.title}>Statistics</Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              {CONNECTED_APPS_META[selectedApp].name} • Revenue & Profit
            </Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => onOpenReport(range)}
            style={[styles.reportBtn, CRM_SHADOWS.soft]}
            accessibilityLabel="Open Report Studio"
          >
            <Icon name="printer-outline" size={15} color="#FFFFFF" />
            <Text style={styles.reportBtnText}>Report & Print</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.rangeAlignRow}>
          <View style={styles.rangeRow}>
            {(['7d', '30d', 'all'] as const).map((r) => (
              <TouchableOpacity
                key={r}
                onPress={() => setRange(r)}
                style={[styles.rangePill, range === r && styles.rangePillActive]}
              >
                <Text style={[styles.rangeText, range === r && styles.rangeTextActive]}>
                  {r.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollPad}>
        {/* Gradient Summary Banner */}
        <View style={[styles.banner, CRM_SHADOWS.card, { overflow: 'hidden' }]}>
          <LinearGradient
            colors={[CRM_COLORS.purpleLight, CRM_COLORS.purpleDark]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.bannerCol}>
            <Text style={styles.bannerLabel}>Gross Sales ({metrics.bills} bills)</Text>
            <Text style={styles.bannerVal}>{formatINR(metrics.gross, false)}</Text>
          </View>
          <View style={styles.bannerDiv} />
          <View style={styles.bannerCol}>
            <Text style={styles.bannerLabel}>Net Profit</Text>
            <Text style={styles.bannerVal}>{formatINR(metrics.profit, false)}</Text>
          </View>
        </View>

        {/* Secondary KPI Row */}
        <View style={styles.kpiRow}>
          <View style={[styles.kpiCard, CRM_SHADOWS.soft]}>
            <Text style={styles.kpiLabel}>
              {selectedApp === 'kadai' ? 'Kadai Orders' : 'Avg Bill Value'}
            </Text>
            <Text style={styles.kpiVal}>
              {selectedApp === 'kadai'
                ? `${metrics.ordersCount} • ${formatINR(metrics.ordersTotal, false)}`
                : formatINR(metrics.avg, false)}
            </Text>
          </View>
          <View style={[styles.kpiCard, CRM_SHADOWS.soft]}>
            <Text style={styles.kpiLabel}>Khata Due Total</Text>
            <Text style={[styles.kpiVal, { color: CRM_COLORS.danger }]}>
              {formatINR(metrics.due, false)}
            </Text>
          </View>
        </View>

        {/* Trend Chart Card */}
        <View style={[styles.card, CRM_SHADOWS.soft]}>
          <Text style={styles.cardTitle}>Daily Revenue Trend</Text>
          <SvgTrendChart points={chartPoints} />
        </View>

        {/* Payment Mode Breakdown */}
        <View style={[styles.card, CRM_SHADOWS.soft]}>
          <Text style={styles.cardTitle}>Payment Mode Split</Text>
          {paymentBreakdown.length === 0 ? (
            <Text style={styles.emptyText}>No transactions in this range.</Text>
          ) : (
            paymentBreakdown.map((item) => (
              <View key={item.mode} style={styles.barBlock}>
                <View style={styles.barHeader}>
                  <Text style={styles.barLabel}>{item.mode}</Text>
                  <Text style={styles.barValue}>
                    {formatINR(item.amount, false)} ({item.pct}%)
                  </Text>
                </View>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      { width: `${Math.max(4, item.pct)}%`, backgroundColor: item.color },
                    ]}
                  />
                </View>
              </View>
            ))
          )}
        </View>

        {/* Top Customers */}
        <View style={[styles.card, CRM_SHADOWS.soft]}>
          <Text style={styles.cardTitle}>Top VIP Customers</Text>
          {topCustomers.length === 0 ? (
            <Text style={styles.emptyText}>No customer records yet.</Text>
          ) : (
            topCustomers.map((c, idx) => (
              <TouchableOpacity
                key={c.id}
                onPress={() => onSelectCustomer(c)}
                style={styles.rankRow}
              >
                <View style={styles.rankBadge}>
                  <Text style={styles.rankNum}>{idx + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rankName}>{c.name}</Text>
                  <Text style={styles.rankSub}>
                    {c.totalOrders} orders • {c.loyaltyPoints} pts
                  </Text>
                </View>
                <Text style={styles.rankAmt}>{formatINR(c.totalSpent, false)}</Text>
                <Icon name="chevron-right" size={18} color={CRM_COLORS.textMuted} />
              </TouchableOpacity>
            ))
          )}
        </View>

        {/* Top Products */}
        <View style={[styles.card, CRM_SHADOWS.soft]}>
          <Text style={styles.cardTitle}>Best Selling Products</Text>
          {topProducts.length === 0 ? (
            <Text style={styles.emptyText}>No item breakdown available.</Text>
          ) : (
            topProducts.map((p, idx) => (
              <View key={p.name + idx} style={styles.rankRow}>
                <View style={[styles.rankBadge, { backgroundColor: CRM_COLORS.successBg }]}>
                  <Icon name="trending-up" size={15} color={CRM_COLORS.success} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rankName} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={styles.rankSub}>{p.qty} units sold</Text>
                </View>
                <Text style={styles.rankAmt}>{formatINR(p.revenue, false)}</Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: CRM_COLORS.bg,
  },
  header: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 10,
    gap: 10,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitleCol: {
    flex: 1,
    paddingRight: 10,
  },
  rangeAlignRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  reportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: CRM_COLORS.purplePrimary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
  },
  reportBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: CRM_COLORS.textSecondary,
    marginTop: 2,
  },
  rangeRow: {
    flexDirection: 'row',
    backgroundColor: CRM_COLORS.surfaceSoft,
    borderRadius: 12,
    padding: 3,
  },
  rangePill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  rangePillActive: {
    backgroundColor: CRM_COLORS.surface,
  },
  rangeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: CRM_COLORS.textSecondary,
  },
  rangeTextActive: {
    color: CRM_COLORS.purplePrimary,
  },
  scrollPad: {
    paddingHorizontal: 18,
    paddingBottom: 28,
  },
  banner: {
    borderRadius: 22,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
  },
  bannerCol: {
    flex: 1,
  },
  bannerDiv: {
    width: 1,
    height: 40,
    backgroundColor: 'rgba(255,255,255,0.24)',
    marginHorizontal: 14,
  },
  bannerLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.82)',
  },
  bannerVal: {
    fontSize: 21,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 4,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: CRM_COLORS.surface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: CRM_COLORS.borderSoft,
  },
  kpiLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: CRM_COLORS.textSecondary,
  },
  kpiVal: {
    fontSize: 18,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
    marginTop: 4,
  },
  card: {
    marginTop: 14,
    backgroundColor: CRM_COLORS.surface,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: CRM_COLORS.borderSoft,
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 13,
    color: CRM_COLORS.textMuted,
    textAlign: 'center',
    paddingVertical: 14,
  },
  barBlock: {
    marginBottom: 12,
  },
  barHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  barLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: CRM_COLORS.textPrimary,
  },
  barValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: CRM_COLORS.textSecondary,
  },
  barTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: CRM_COLORS.surfaceSoft,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: CRM_COLORS.borderSoft,
    gap: 10,
  },
  rankBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: CRM_COLORS.purpleTintSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankNum: {
    fontSize: 13,
    fontWeight: '800',
    color: CRM_COLORS.purplePrimary,
  },
  rankName: {
    fontSize: 14,
    fontWeight: '700',
    color: CRM_COLORS.textPrimary,
  },
  rankSub: {
    fontSize: 11.5,
    color: CRM_COLORS.textSecondary,
    marginTop: 1,
  },
  rankAmt: {
    fontSize: 14,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
  },
});
