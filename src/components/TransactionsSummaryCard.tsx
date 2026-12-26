import React, { useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {
  FinanceExpenseRecord,
  PurchaseInvoice,
  SaleTransaction,
  StaffSalaryRecord,
} from '../types/crm';
import { CRM_COLORS, CRM_SHADOWS } from '../theme/crmTheme';
import {
  buildTransactionsSummary,
  formatDateShort,
  formatINR,
  getAvatarColor,
  getInitials,
} from '../services/crmRepository';

type DetailTab = 'sales' | 'purchase' | 'salary' | 'expenses' | null;

interface TransactionsSummaryCardProps {
  sales: SaleTransaction[];
  purchases: PurchaseInvoice[];
  salaries: StaffSalaryRecord[];
  expenses: FinanceExpenseRecord[];
  onSeeMore?: () => void;
}

const getExpenseIcon = (category: string): { icon: string; bg: string; color: string } => {
  const lower = String(category || '').toLowerCase();
  if (lower.includes('electr') || lower.includes('current') || lower.includes('power') || lower.includes('eb')) {
    return { icon: 'lightning-bolt-outline', bg: '#FEF9C3', color: '#A16207' };
  }
  if (lower.includes('rent') || lower.includes('lease')) {
    return { icon: 'home-city-outline', bg: '#DBEAFE', color: '#1D4ED8' };
  }
  if (lower.includes('water')) {
    return { icon: 'water-outline', bg: '#CFFAFE', color: '#0E7490' };
  }
  if (lower.includes('internet') || lower.includes('wifi') || lower.includes('phone') || lower.includes('recharge')) {
    return { icon: 'wifi', bg: '#EDE9FE', color: '#6D28D9' };
  }
  if (lower.includes('maint') || lower.includes('repair')) {
    return { icon: 'wrench-outline', bg: '#FFEDD5', color: '#C2410C' };
  }
  if (lower.includes('transport') || lower.includes('fuel') || lower.includes('delivery')) {
    return { icon: 'truck-fast-outline', bg: '#FCE7F3', color: '#BE185D' };
  }
  return { icon: 'receipt-text-outline', bg: '#ECFCCB', color: '#4D7C0F' };
};

const formatSalaryMonthLabel = (monthKey: string): string => {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey || '—';
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, 1);
  return dt.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
};

export const TransactionsSummaryCard: React.FC<TransactionsSummaryCardProps> = ({
  sales,
  purchases,
  salaries,
  expenses,
  onSeeMore,
}) => {
  const [activeDetail, setActiveDetail] = useState<DetailTab>(null);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  const summary = useMemo(
    () => buildTransactionsSummary({ sales, purchases, salaries, expenses }),
    [sales, purchases, salaries, expenses]
  );

  const isProfitPositive = summary.netProfit >= 0;

  const latestSaleDate = sales[0]
    ? sales[0].billDate || formatDateShort(sales[0].createdAt)
    : '';
  const latestPurchaseDate = purchases[0] ? formatDateShort(purchases[0].createdAt) : '';
  const latestSalaryDate = summary.employeeSalaries[0]
    ? formatDateShort(summary.employeeSalaries[0].lastAt)
    : '';
  const latestExpenseDate = summary.expenseItems[0]
    ? formatDateShort(summary.expenseItems[0].expenseDate || summary.expenseItems[0].createdAt)
    : '';

  const openDetail = (tab: DetailTab) => {
    setExpandedKey(null);
    setActiveDetail(tab);
  };

  const expenseSubtitle = useMemo(() => {
    if (summary.expenseItems.length === 0) return 'EB, Rent & misc • No entries';
    const topCats = summary.expenseCategories
      .slice(0, 2)
      .map((c) => c.category)
      .join(', ');
    const countLabel = `${summary.expenseItems.length} ${summary.expenseItems.length === 1 ? 'bill' : 'bills'}`;
    return topCats ? `${topCats} • ${countLabel}` : countLabel;
  }, [summary.expenseCategories, summary.expenseItems.length]);

  const rows: Array<{
    key: Exclude<DetailTab, null>;
    title: string;
    subtitle: string;
    amount: number;
    prefix: '+' | '-';
    amountColor: string;
    icon: string;
    iconBg: string;
    iconColor: string;
  }> = [
    {
      key: 'sales',
      title: 'Sales',
      subtitle: `${summary.customerSales.length} ${summary.customerSales.length === 1 ? 'customer' : 'customers'} • ${sales.length} ${sales.length === 1 ? 'bill' : 'bills'}${latestSaleDate ? ` · ${latestSaleDate}` : ''}`,
      amount: summary.salesTotal,
      prefix: '+',
      amountColor: '#059669',
      icon: 'arrow-bottom-left',
      iconBg: '#DCFCE7',
      iconColor: '#15803D',
    },
    {
      key: 'purchase',
      title: 'Purchase',
      subtitle: `${summary.supplierPurchases.length} ${summary.supplierPurchases.length === 1 ? 'supplier' : 'suppliers'} • ${purchases.length} ${purchases.length === 1 ? 'bill' : 'bills'}${latestPurchaseDate ? ` · ${latestPurchaseDate}` : ''}`,
      amount: summary.purchaseTotal,
      prefix: '-',
      amountColor: CRM_COLORS.textPrimary,
      icon: 'truck-delivery-outline',
      iconBg: '#EDE9FE',
      iconColor: '#6D28D9',
    },
    {
      key: 'salary',
      title: 'Salary',
      subtitle: `${summary.employeeSalaries.length} ${summary.employeeSalaries.length === 1 ? 'employee' : 'employees'}${latestSalaryDate && latestSalaryDate !== '—' ? ` · ${latestSalaryDate}` : ''}`,
      amount: summary.salaryTotal,
      prefix: '-',
      amountColor: '#C2410C',
      icon: 'account-cash-outline',
      iconBg: '#FFE4DC',
      iconColor: '#EA580C',
    },
    {
      key: 'expenses',
      title: 'Other Expenses',
      subtitle: `${expenseSubtitle}${latestExpenseDate && latestExpenseDate !== '—' ? ` · ${latestExpenseDate}` : ''}`,
      amount: summary.expensesTotal,
      prefix: '-',
      amountColor: '#3F6212',
      icon: 'lightning-bolt-outline',
      iconBg: '#ECFCCB',
      iconColor: '#4D7C0F',
    },
  ];

  const modalMeta = useMemo(() => {
    switch (activeDetail) {
      case 'sales':
        return {
          title: 'Sales by Customer',
          subtitle: `${summary.customerSales.length} customers • ${sales.length} bills`,
          total: `+${formatINR(summary.salesTotal)}`,
          accent: '#059669',
          icon: 'arrow-bottom-left',
          iconBg: '#DCFCE7',
        };
      case 'purchase':
        return {
          title: 'Purchases by Supplier',
          subtitle: `${summary.supplierPurchases.length} suppliers • ${purchases.length} bills`,
          total: `-${formatINR(summary.purchaseTotal)}`,
          accent: '#6D28D9',
          icon: 'truck-delivery-outline',
          iconBg: '#EDE9FE',
        };
      case 'salary':
        return {
          title: 'Employee Salaries',
          subtitle: `${summary.employeeSalaries.length} employees paid`,
          total: `-${formatINR(summary.salaryTotal)}`,
          accent: '#EA580C',
          icon: 'account-cash-outline',
          iconBg: '#FFE4DC',
        };
      case 'expenses':
        return {
          title: 'Other Expenses',
          subtitle: `Rent, Electricity & ${summary.expenseItems.length} total bills`,
          total: `-${formatINR(summary.expensesTotal)}`,
          accent: '#4D7C0F',
          icon: 'lightning-bolt-outline',
          iconBg: '#ECFCCB',
        };
      default:
        return null;
    }
  }, [activeDetail, purchases.length, sales.length, summary]);

  return (
    <View style={styles.section}>
      <View style={[styles.card, CRM_SHADOWS.soft]}>
        {/* Card Header matching Auri reference */}
        <View style={styles.headerRow}>
          <Text style={styles.cardTitle}>Transactions</Text>
          {onSeeMore ? (
            <TouchableOpacity
              onPress={onSeeMore}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Category Rows: Sales, Purchase, Salary, Other Expenses */}
        <View style={styles.rowsWrap}>
          {rows.map((row, idx) => (
            <TouchableOpacity
              key={row.key}
              activeOpacity={0.72}
              onPress={() => openDetail(row.key)}
              style={[
                styles.txRow,
                idx < rows.length - 1 && styles.txRowDivider,
              ]}
            >
              <View style={[styles.iconBadge, { backgroundColor: row.iconBg }]}>
                <Icon name={row.icon} size={21} color={row.iconColor} />
              </View>

              <View style={styles.rowCenter}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {row.title}
                </Text>
                <Text style={styles.rowSub} numberOfLines={1}>
                  {row.subtitle}
                </Text>
              </View>

              <View style={styles.rowRight}>
                <Text style={[styles.rowAmount, { color: row.amountColor }]} numberOfLines={1}>
                  {row.prefix}
                  {formatINR(row.amount)}
                </Text>
                <Icon name="chevron-right" size={16} color={CRM_COLORS.textMuted} />
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Net Profit Summary Row inside the same card */}
        <View
          style={[
            styles.profitBox,
            {
              backgroundColor: isProfitPositive ? '#ECFDF5' : '#FEF2F2',
              borderColor: isProfitPositive ? '#A7F3D0' : '#FECACA',
            },
          ]}
        >
          <View
            style={[
              styles.profitIcon,
              { backgroundColor: isProfitPositive ? '#D1FAE5' : '#FEE2E2' },
            ]}
          >
            <Icon
              name={isProfitPositive ? 'trending-up' : 'trending-down'}
              size={20}
              color={isProfitPositive ? '#059669' : '#DC2626'}
            />
          </View>

          <View style={styles.rowCenter}>
            <Text
              style={[
                styles.profitLabel,
                { color: isProfitPositive ? '#065F46' : '#991B1B' },
              ]}
            >
              {isProfitPositive ? 'Net Profit' : 'Net Loss'}
            </Text>
            <Text
              style={[
                styles.profitFormula,
                { color: isProfitPositive ? '#047857' : '#B91C1C' },
              ]}
              numberOfLines={1}
            >
              Outflow: {formatINR(summary.totalOutflow, false)}
            </Text>
          </View>

          <Text
            style={[
              styles.profitAmount,
              { color: isProfitPositive ? '#059669' : '#DC2626' },
            ]}
            numberOfLines={1}
          >
            {isProfitPositive ? '+' : ''}
            {formatINR(summary.netProfit)}
          </Text>
        </View>
      </View>

      {/* Interactive Breakdown Bottom Sheet Modal */}
      <Modal
        visible={Boolean(activeDetail)}
        transparent
        animationType="slide"
        onRequestClose={() => setActiveDetail(null)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setActiveDetail(null)}
          />
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />

            {modalMeta && (
              <View style={styles.sheetHeader}>
                <View style={[styles.sheetIcon, { backgroundColor: modalMeta.iconBg }]}>
                  <Icon name={modalMeta.icon} size={22} color={modalMeta.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sheetTitle}>{modalMeta.title}</Text>
                  <Text style={styles.sheetSub}>{modalMeta.subtitle}</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setActiveDetail(null)}
                  style={styles.closeBtn}
                  accessibilityLabel="Close breakdown"
                >
                  <Icon name="close" size={18} color={CRM_COLORS.textSecondary} />
                </TouchableOpacity>
              </View>
            )}

            {modalMeta && (
              <View style={styles.totalStrip}>
                <Text style={styles.totalStripLabel}>Total Amount</Text>
                <Text style={[styles.totalStripValue, { color: modalMeta.accent }]}>
                  {modalMeta.total}
                </Text>
              </View>
            )}

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.sheetScroll}
            >
              {/* SALES BREAKDOWN BY CUSTOMER */}
              {activeDetail === 'sales' &&
                (summary.customerSales.length === 0 ? (
                  <EmptyBreakdown
                    icon="cash-register"
                    title="No sales recorded yet"
                    desc="Customer sales bills will appear here automatically."
                  />
                ) : (
                  summary.customerSales.map((cust) => {
                    const palette = getAvatarColor(cust.name);
                    const isExpanded = expandedKey === cust.key;
                    return (
                      <View key={cust.key} style={styles.itemCard}>
                        <TouchableOpacity
                          activeOpacity={0.8}
                          onPress={() => setExpandedKey(isExpanded ? null : cust.key)}
                          style={styles.itemMainRow}
                        >
                          <View style={[styles.avatar, { backgroundColor: palette.bg }]}>
                            <Text style={[styles.avatarText, { color: palette.text }]}>
                              {getInitials(cust.name)}
                            </Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.itemTitle} numberOfLines={1}>
                              {cust.name}
                            </Text>
                            <Text style={styles.itemSub} numberOfLines={1}>
                              {cust.phone ? `${cust.phone} • ` : ''}
                              {cust.count} {cust.count === 1 ? 'bill' : 'bills'} •{' '}
                              {formatDateShort(cust.lastAt)}
                            </Text>
                          </View>
                          <View style={styles.itemRight}>
                            <Text style={[styles.itemAmount, { color: '#059669' }]}>
                              +{formatINR(cust.total)}
                            </Text>
                            <Icon
                              name={isExpanded ? 'chevron-up' : 'chevron-down'}
                              size={16}
                              color={CRM_COLORS.textMuted}
                            />
                          </View>
                        </TouchableOpacity>

                        {isExpanded && (
                          <View style={styles.expandedList}>
                            {cust.bills.map((bill) => (
                              <View key={bill.id} style={styles.subLine}>
                                <View style={{ flex: 1 }}>
                                  <Text style={styles.subLineTitle}>Bill #{bill.billNo}</Text>
                                  <Text style={styles.subLineSub}>
                                    {bill.billDate || formatDateShort(bill.createdAt)} •{' '}
                                    {bill.paymentMode}
                                  </Text>
                                </View>
                                <Text style={[styles.subLineAmt, { color: '#059669' }]}>
                                  {formatINR(bill.total)}
                                </Text>
                              </View>
                            ))}
                          </View>
                        )}
                      </View>
                    );
                  })
                ))}

              {/* PURCHASE BREAKDOWN BY SUPPLIER */}
              {activeDetail === 'purchase' &&
                (summary.supplierPurchases.length === 0 ? (
                  <EmptyBreakdown
                    icon="truck-delivery-outline"
                    title="No purchases recorded yet"
                    desc="Supplier purchase invoices will appear here automatically."
                  />
                ) : (
                  summary.supplierPurchases.map((sup) => {
                    const palette = getAvatarColor(sup.supplierName);
                    const isExpanded = expandedKey === sup.key;
                    return (
                      <View key={sup.key} style={styles.itemCard}>
                        <TouchableOpacity
                          activeOpacity={0.8}
                          onPress={() => setExpandedKey(isExpanded ? null : sup.key)}
                          style={styles.itemMainRow}
                        >
                          <View style={[styles.avatar, { backgroundColor: palette.bg }]}>
                            <Text style={[styles.avatarText, { color: palette.text }]}>
                              {getInitials(sup.supplierName)}
                            </Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.itemTitle} numberOfLines={1}>
                              {sup.supplierName}
                            </Text>
                            <Text style={styles.itemSub} numberOfLines={1}>
                              {sup.count} {sup.count === 1 ? 'invoice' : 'invoices'} •{' '}
                              {formatDateShort(sup.lastAt)}
                            </Text>
                          </View>
                          <View style={styles.itemRight}>
                            <Text style={[styles.itemAmount, { color: '#6D28D9' }]}>
                              -{formatINR(sup.total)}
                            </Text>
                            <Icon
                              name={isExpanded ? 'chevron-up' : 'chevron-down'}
                              size={16}
                              color={CRM_COLORS.textMuted}
                            />
                          </View>
                        </TouchableOpacity>

                        {isExpanded && (
                          <View style={styles.expandedList}>
                            {sup.bills.map((bill) => (
                              <View key={bill.id} style={styles.subLine}>
                                <View style={{ flex: 1 }}>
                                  <Text style={styles.subLineTitle}>Invoice #{bill.billNo}</Text>
                                  <Text style={styles.subLineSub}>
                                    {formatDateShort(bill.createdAt)} •{' '}
                                    {(bill.items || []).length} items
                                  </Text>
                                </View>
                                <Text style={styles.subLineAmt}>{formatINR(bill.total)}</Text>
                              </View>
                            ))}
                          </View>
                        )}
                      </View>
                    );
                  })
                ))}

              {/* SALARY BREAKDOWN BY EMPLOYEE */}
              {activeDetail === 'salary' &&
                (summary.employeeSalaries.length === 0 ? (
                  <EmptyBreakdown
                    icon="account-cash-outline"
                    title="No salary payments recorded yet"
                    desc="Staff salaries paid in Upstage POS Finance will sync here automatically."
                  />
                ) : (
                  summary.employeeSalaries.map((emp) => {
                    const palette = getAvatarColor(emp.staffName);
                    const isExpanded = expandedKey === emp.key;
                    return (
                      <View key={emp.key} style={styles.itemCard}>
                        <TouchableOpacity
                          activeOpacity={0.8}
                          onPress={() => setExpandedKey(isExpanded ? null : emp.key)}
                          style={styles.itemMainRow}
                        >
                          <View style={[styles.avatar, { backgroundColor: palette.bg }]}>
                            <Text style={[styles.avatarText, { color: palette.text }]}>
                              {getInitials(emp.staffName)}
                            </Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.itemTitle} numberOfLines={1}>
                              {emp.staffName}
                            </Text>
                            <Text style={styles.itemSub} numberOfLines={1}>
                              {emp.role || 'Staff'}
                              {emp.lastMonth ? ` • ${formatSalaryMonthLabel(emp.lastMonth)}` : ''}
                            </Text>
                            {emp.pending > 0 ? (
                              <Text style={styles.pendingBadge}>
                                Pending: {formatINR(emp.pending, false)}
                              </Text>
                            ) : emp.monthlySalary > 0 ? (
                              <Text style={styles.paidBadge}>Fully Paid</Text>
                            ) : null}
                          </View>
                          <View style={styles.itemRight}>
                            <Text style={[styles.itemAmount, { color: '#EA580C' }]}>
                              -{formatINR(emp.totalPaid)}
                            </Text>
                            <Icon
                              name={isExpanded ? 'chevron-up' : 'chevron-down'}
                              size={16}
                              color={CRM_COLORS.textMuted}
                            />
                          </View>
                        </TouchableOpacity>

                        {isExpanded && (
                          <View style={styles.expandedList}>
                            {emp.records.flatMap((rec) =>
                              rec.payments && rec.payments.length > 0
                                ? rec.payments.map((pay) => (
                                    <View key={pay.id} style={styles.subLine}>
                                      <View style={{ flex: 1 }}>
                                        <Text style={styles.subLineTitle}>
                                          {formatSalaryMonthLabel(rec.salaryMonth)}
                                          {pay.paymentMethod ? ` • ${pay.paymentMethod}` : ''}
                                        </Text>
                                        <Text style={styles.subLineSub}>
                                          {pay.paymentDate || formatDateShort(pay.paidAtMs)}
                                          {pay.note ? ` • ${pay.note}` : ''}
                                        </Text>
                                      </View>
                                      <Text style={[styles.subLineAmt, { color: '#EA580C' }]}>
                                        {formatINR(pay.amount)}
                                      </Text>
                                    </View>
                                  ))
                                : [
                                    <View key={rec.id} style={styles.subLine}>
                                      <View style={{ flex: 1 }}>
                                        <Text style={styles.subLineTitle}>
                                          {formatSalaryMonthLabel(rec.salaryMonth)} ({rec.status})
                                        </Text>
                                        <Text style={styles.subLineSub}>
                                          Monthly: {formatINR(rec.monthlySalary, false)}
                                        </Text>
                                      </View>
                                      <Text style={[styles.subLineAmt, { color: '#EA580C' }]}>
                                        {formatINR(rec.amountPaid)}
                                      </Text>
                                    </View>,
                                  ]
                            )}
                          </View>
                        )}
                      </View>
                    );
                  })
                ))}

              {/* OTHER EXPENSES BREAKDOWN (ELECTRICITY / RENT / ETC.) */}
              {activeDetail === 'expenses' &&
                (summary.expenseItems.length === 0 ? (
                  <EmptyBreakdown
                    icon="lightning-bolt-outline"
                    title="No other expenses recorded yet"
                    desc="Electricity (Current Bill), Rent, Internet & Maintenance expenses from Upstage POS Finance will appear here."
                  />
                ) : (
                  <>
                    {summary.expenseCategories.length > 0 && (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.catChipRow}
                      >
                        {summary.expenseCategories.map((cat) => {
                          const styleMeta = getExpenseIcon(cat.category);
                          return (
                            <View
                              key={cat.category}
                              style={[styles.catChip, { backgroundColor: styleMeta.bg }]}
                            >
                              <Icon name={styleMeta.icon} size={15} color={styleMeta.color} />
                              <Text style={[styles.catChipLabel, { color: styleMeta.color }]}>
                                {cat.category}: {formatINR(cat.total, false)}
                              </Text>
                            </View>
                          );
                        })}
                      </ScrollView>
                    )}

                    {summary.expenseItems.map((exp) => {
                      const styleMeta = getExpenseIcon(exp.category);
                      return (
                        <View key={exp.id} style={styles.itemCard}>
                          <View style={styles.itemMainRow}>
                            <View style={[styles.expIcon, { backgroundColor: styleMeta.bg }]}>
                              <Icon name={styleMeta.icon} size={20} color={styleMeta.color} />
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.itemTitle} numberOfLines={1}>
                                {exp.title}
                              </Text>
                              <Text style={styles.itemSub} numberOfLines={1}>
                                {exp.category}
                                {exp.vendorName ? ` • ${exp.vendorName}` : ''}
                              </Text>
                              <Text style={styles.itemMeta}>
                                {exp.expenseDate || formatDateShort(exp.createdAt)}
                                {exp.paymentMethod ? ` • ${exp.paymentMethod}` : ''}
                              </Text>
                            </View>
                            <Text style={[styles.itemAmount, { color: styleMeta.color }]}>
                              -{formatINR(exp.amount)}
                            </Text>
                          </View>
                        </View>
                      );
                    })}
                  </>
                ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const EmptyBreakdown: React.FC<{ icon: string; title: string; desc: string }> = ({
  icon,
  title,
  desc,
}) => (
  <View style={styles.emptyWrap}>
    <View style={styles.emptyIconWrap}>
      <Icon name={icon} size={28} color={CRM_COLORS.textMuted} />
    </View>
    <Text style={styles.emptyTitle}>{title}</Text>
    <Text style={styles.emptyDesc}>{desc}</Text>
  </View>
);

const styles = StyleSheet.create({
  section: {
    marginTop: 22,
  },
  card: {
    backgroundColor: CRM_COLORS.surface,
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 16,
    borderWidth: 1,
    borderColor: CRM_COLORS.borderSoft,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  seeAll: {
    fontSize: 13.5,
    fontWeight: '600',
    color: CRM_COLORS.textSecondary,
  },
  rowsWrap: {
    marginTop: 2,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  txRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#F2F3F7',
  },
  iconBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  rowCenter: {
    flex: 1,
    paddingRight: 8,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: CRM_COLORS.textPrimary,
    letterSpacing: -0.15,
  },
  rowSub: {
    fontSize: 12,
    fontWeight: '500',
    color: CRM_COLORS.textSecondary,
    marginTop: 2,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  rowAmount: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  profitBox: {
    marginTop: 10,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
  },
  profitIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  profitLabel: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  profitFormula: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 1,
  },
  profitAmount: {
    fontSize: 15.5,
    fontWeight: '900',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    flex: 1,
  },
  sheet: {
    backgroundColor: CRM_COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '80%',
    paddingBottom: 24,
  },
  sheetHandle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D5DB',
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 8,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 12,
    gap: 12,
  },
  sheetIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitle: {
    fontSize: 17.5,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
  },
  sheetSub: {
    fontSize: 12.5,
    color: CRM_COLORS.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: CRM_COLORS.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  totalStrip: {
    marginHorizontal: 20,
    marginBottom: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: CRM_COLORS.bg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalStripLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: CRM_COLORS.textSecondary,
  },
  totalStripValue: {
    fontSize: 17,
    fontWeight: '900',
  },
  sheetScroll: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    gap: 10,
  },
  itemCard: {
    backgroundColor: CRM_COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: CRM_COLORS.borderSoft,
    overflow: 'hidden',
  },
  itemMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    gap: 11,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '800',
  },
  expIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: CRM_COLORS.textPrimary,
  },
  itemSub: {
    fontSize: 12,
    color: CRM_COLORS.textSecondary,
    marginTop: 2,
  },
  itemMeta: {
    fontSize: 11,
    color: CRM_COLORS.textMuted,
    marginTop: 2,
  },
  itemRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  itemAmount: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  pendingBadge: {
    marginTop: 3,
    fontSize: 11,
    fontWeight: '700',
    color: '#B45309',
  },
  paidBadge: {
    marginTop: 3,
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  expandedList: {
    backgroundColor: CRM_COLORS.bg,
    borderTopWidth: 1,
    borderTopColor: CRM_COLORS.borderSoft,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  subLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#ECEEF4',
  },
  subLineTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: CRM_COLORS.textPrimary,
  },
  subLineSub: {
    fontSize: 11.5,
    color: CRM_COLORS.textSecondary,
    marginTop: 1,
  },
  subLineAmt: {
    fontSize: 13.5,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
  },
  catChipRow: {
    gap: 8,
    paddingBottom: 6,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  catChipLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyWrap: {
    paddingVertical: 32,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  emptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: CRM_COLORS.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: CRM_COLORS.textPrimary,
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 12.5,
    color: CRM_COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 5,
    lineHeight: 18,
  },
});
