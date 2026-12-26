import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  NativeModules,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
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
import { CRM_COLORS, CRM_SHADOWS } from '../theme/crmTheme';
import { CONNECTED_APPS_META } from '../services/appScopeService';
import { formatDateShort, formatINR } from '../services/crmRepository';
import {
  buildPdfPayload,
  buildPrintableHtmlReport,
  buildReportOutput,
  computeReportSnapshot,
  REPORT_TYPE_META,
} from '../services/reportService';

interface ReportModalProps {
  visible: boolean;
  onClose: () => void;
  shopName: string;
  ownerName: string;
  initialApp: ConnectedAppId;
  initialRange?: ReportRange;
  customers: CustomerRecord[];
  kadaiCustomers: KadaiAppCustomer[];
  sales: SaleTransaction[];
  orders: OrderRecord[];
  products: ProductItem[];
  purchases: PurchaseInvoice[];
}

const REPORT_TYPES: ReportType[] = ['executive', 'customers', 'sales', 'operations'];
const APP_SCOPES: ConnectedAppId[] = ['all', 'pos', 'kadai'];
const DATE_RANGES: Array<{ id: ReportRange; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7D' },
  { id: '30d', label: '30D' },
  { id: 'all', label: 'All' },
];

export const ReportModal: React.FC<ReportModalProps> = ({
  visible,
  onClose,
  shopName,
  ownerName,
  initialApp,
  initialRange = '30d',
  customers,
  kadaiCustomers,
  sales,
  orders,
  products,
  purchases,
}) => {
  const [reportType, setReportType] = useState<ReportType>('executive');
  const [appScope, setAppScope] = useState<ConnectedAppId>(initialApp);
  const [range, setRange] = useState<ReportRange>(initialRange);
  const [format, setFormat] = useState<ReportFormat>('summary');
  const [busyAction, setBusyAction] = useState<'print' | 'whatsapp' | 'share' | null>(null);

  useEffect(() => {
    if (visible) {
      setAppScope(initialApp);
      setRange(initialRange);
    }
  }, [visible, initialApp, initialRange]);

  const snapshot = useMemo(
    () =>
      computeReportSnapshot({
        shopName,
        ownerName,
        app: appScope,
        range,
        reportType,
        customers,
        kadaiCustomers,
        sales,
        orders,
        products,
        purchases,
      }),
    [
      shopName,
      ownerName,
      appScope,
      range,
      reportType,
      customers,
      kadaiCustomers,
      sales,
      orders,
      products,
      purchases,
    ]
  );

  const exportText = useMemo(
    () => buildReportOutput(snapshot, reportType, format),
    [snapshot, reportType, format]
  );

  const reportFileBase = useMemo(() => {
    const shopSlug = (snapshot.shopName || 'Upstage')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    return `${shopSlug}_${reportType}_${appScope}_${range}`;
  }, [snapshot.shopName, reportType, appScope, range]);

  const handlePrint = async () => {
    const printMod = NativeModules.ReportPrintModule;
    if (Platform.OS === 'android' && printMod?.printHtml) {
      try {
        setBusyAction('print');
        const html = buildPrintableHtmlReport(snapshot, reportType);
        await printMod.printHtml(html, reportFileBase);
      } catch (e: any) {
        Alert.alert('Print Failed', e?.message || 'Unable to launch print preview.');
      } finally {
        setBusyAction(null);
      }
      return;
    }
    Alert.alert('Print', 'Native print is available on Android/iOS device builds.');
  };

  const handleShare = async () => {
    const printMod = NativeModules.ReportPrintModule;
    const title = `${snapshot.shopName} - ${REPORT_TYPE_META[reportType].label} (${snapshot.rangeLabel})`;
    try {
      setBusyAction('share');
      if (Platform.OS === 'android' && printMod) {
        if (format === 'csv' && printMod.shareCsvFile) {
          await printMod.shareCsvFile(exportText, reportFileBase, title);
          return;
        }
        if (printMod.shareReportPdf) {
          const payload = buildPdfPayload(snapshot, reportType);
          await printMod.shareReportPdf(JSON.stringify(payload), reportFileBase, 'share');
          return;
        }
      }
      await Share.share({
        title,
        message: exportText,
      });
    } catch (e: any) {
      Alert.alert('Share Failed', e?.message || 'Unable to share report right now.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleWhatsAppShare = async () => {
    const printMod = NativeModules.ReportPrintModule;
    try {
      setBusyAction('whatsapp');
      if (Platform.OS === 'android' && printMod?.shareReportPdf) {
        const payload = buildPdfPayload(snapshot, reportType);
        await printMod.shareReportPdf(JSON.stringify(payload), reportFileBase, 'whatsapp');
        return;
      }
      await Share.share({
        title: `${snapshot.shopName} - ${REPORT_TYPE_META[reportType].label}`,
        message: buildReportOutput(snapshot, reportType, 'summary'),
      });
    } catch (e: any) {
      Alert.alert('WhatsApp Share', e?.message || 'Unable to send PDF report.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          {/* Sheet Header */}
          <View style={styles.header}>
            <View style={styles.headerIcon}>
              <Icon name="file-chart-outline" size={22} color={CRM_COLORS.purplePrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Report Studio</Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {snapshot.shopName} • {CONNECTED_APPS_META[appScope].shortName}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Icon name="close" size={18} color={CRM_COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            {/* Report Type Tabs */}
            <Text style={styles.controlLabel}>REPORT TEMPLATE</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.typeRow}
            >
              {REPORT_TYPES.map((id) => {
                const meta = REPORT_TYPE_META[id];
                const active = reportType === id;
                return (
                  <TouchableOpacity
                    key={id}
                    activeOpacity={0.85}
                    onPress={() => setReportType(id)}
                    style={[styles.typeChip, active && styles.typeChipActive]}
                  >
                    <Icon
                      name={meta.icon}
                      size={16}
                      color={active ? '#FFFFFF' : CRM_COLORS.purplePrimary}
                    />
                    <Text style={[styles.typeChipText, active && styles.typeChipTextActive]}>
                      {meta.shortLabel}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* App Scope & Date Range Controls */}
            <View style={styles.controlsGrid}>
              <View style={styles.controlCol}>
                <Text style={styles.controlLabel}>APP SOURCE</Text>
                <View style={styles.segBox}>
                  {APP_SCOPES.map((id) => {
                    const active = appScope === id;
                    const label = id === 'all' ? 'All' : id === 'pos' ? 'POS' : 'Kadai';
                    return (
                      <TouchableOpacity
                        key={id}
                        onPress={() => setAppScope(id)}
                        style={[styles.segPill, active && styles.segPillActive]}
                      >
                        <Text style={[styles.segText, active && styles.segTextActive]}>
                          {label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View style={styles.controlCol}>
                <Text style={styles.controlLabel}>PERIOD</Text>
                <View style={styles.segBox}>
                  {DATE_RANGES.map((r) => {
                    const active = range === r.id;
                    return (
                      <TouchableOpacity
                        key={r.id}
                        onPress={() => setRange(r.id)}
                        style={[styles.segPill, active && styles.segPillActive]}
                      >
                        <Text style={[styles.segText, active && styles.segTextActive]}>
                          {r.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>

            {/* Export Format Toggle */}
            <View style={styles.formatRow}>
              <Text style={styles.controlLabel}>EXPORT FORMAT</Text>
              <View style={styles.formatToggle}>
                <TouchableOpacity
                  onPress={() => setFormat('summary')}
                  style={[styles.formatPill, format === 'summary' && styles.formatPillActive]}
                >
                  <Icon
                    name="text-box-check-outline"
                    size={14}
                    color={format === 'summary' ? CRM_COLORS.purplePrimary : CRM_COLORS.textSecondary}
                  />
                  <Text
                    style={[
                      styles.formatText,
                      format === 'summary' && styles.formatTextActive,
                    ]}
                  >
                    Executive Brief
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setFormat('csv')}
                  style={[styles.formatPill, format === 'csv' && styles.formatPillActive]}
                >
                  <Icon
                    name="file-delimited-outline"
                    size={14}
                    color={format === 'csv' ? CRM_COLORS.purplePrimary : CRM_COLORS.textSecondary}
                  />
                  <Text
                    style={[
                      styles.formatText,
                      format === 'csv' && styles.formatTextActive,
                    ]}
                  >
                    CSV Sheet
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Live Preview Document */}
            {format === 'csv' ? (
              <View style={styles.csvCard}>
                <View style={styles.csvHeader}>
                  <Text style={styles.csvBadge}>
                    CSV • {exportText.split('\n').length} rows
                  </Text>
                  <Text style={styles.csvHint}>Excel & Google Sheets compatible</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <Text style={styles.csvBody}>{exportText}</Text>
                </ScrollView>
              </View>
            ) : (
              <View style={[styles.docCard, CRM_SHADOWS.soft]}>
                <View style={[styles.docBanner, { overflow: 'hidden' }]}>
                  <LinearGradient
                    colors={[CRM_COLORS.purpleLight, CRM_COLORS.purpleDark]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                  <View style={styles.docBannerTop}>
                    <Text style={styles.docType}>
                      {REPORT_TYPE_META[reportType].label.toUpperCase()}
                    </Text>
                    <View style={styles.docPeriodBadge}>
                      <Text style={styles.docPeriodText}>{snapshot.rangeLabel}</Text>
                    </View>
                  </View>
                  <Text style={styles.docShop}>{snapshot.shopName}</Text>
                  <Text style={styles.docMeta}>
                    {snapshot.appName} • {snapshot.generatedAtLabel}
                  </Text>
                </View>

                <View style={styles.docBody}>
                  {reportType === 'executive' && (
                    <>
                      <View style={styles.kpiGrid}>
                        <View style={styles.kpiTile}>
                          <Text style={styles.kpiLab}>Gross Sales</Text>
                          <Text style={styles.kpiVal}>{formatINR(snapshot.grossSales, false)}</Text>
                          <Text style={styles.kpiSub}>{snapshot.billCount} bills</Text>
                        </View>
                        <View style={styles.kpiTile}>
                          <Text style={styles.kpiLab}>Net Profit</Text>
                          <Text style={[styles.kpiVal, { color: CRM_COLORS.success }]}>
                            {formatINR(snapshot.netProfit, false)}
                          </Text>
                          <Text style={styles.kpiSub}>{snapshot.marginPct}% margin</Text>
                        </View>
                        <View style={styles.kpiTile}>
                          <Text style={styles.kpiLab}>Avg Bill</Text>
                          <Text style={styles.kpiVal}>
                            {formatINR(snapshot.avgBillValue, false)}
                          </Text>
                          <Text style={styles.kpiSub}>{snapshot.ordersCount} orders</Text>
                        </View>
                        <View style={styles.kpiTile}>
                          <Text style={styles.kpiLab}>Khata Due</Text>
                          <Text style={[styles.kpiVal, { color: CRM_COLORS.danger }]}>
                            {formatINR(snapshot.khataDueTotal, false)}
                          </Text>
                          <Text style={styles.kpiSub}>{snapshot.dueCustomersCount} accounts</Text>
                        </View>
                      </View>

                      <Text style={styles.docSecTitle}>Payment Mode Split</Text>
                      {snapshot.paymentBreakdown.length === 0 ? (
                        <Text style={styles.emptyPreview}>No bills in this period.</Text>
                      ) : (
                        snapshot.paymentBreakdown.map((p) => (
                          <View key={p.mode} style={styles.tableRow}>
                            <Text style={styles.tableLeft}>
                              {p.mode} ({p.count})
                            </Text>
                            <Text style={styles.tableRight}>
                              {formatINR(p.amount, false)} • {p.pct}%
                            </Text>
                          </View>
                        ))
                      )}

                      {snapshot.topProducts.length > 0 && (
                        <>
                          <Text style={[styles.docSecTitle, { marginTop: 14 }]}>
                            Top Selling Items
                          </Text>
                          {snapshot.topProducts.slice(0, 5).map((p, idx) => (
                            <View key={p.name + idx} style={styles.tableRow}>
                              <Text style={styles.tableLeft} numberOfLines={1}>
                                {idx + 1}. {p.name} ({p.qty})
                              </Text>
                              <Text style={styles.tableRight}>
                                {formatINR(p.revenue, false)}
                              </Text>
                            </View>
                          ))}
                        </>
                      )}
                    </>
                  )}

                  {reportType === 'customers' && (
                    <>
                      <View style={styles.kpiGrid}>
                        <View style={styles.kpiTile}>
                          <Text style={styles.kpiLab}>Scoped Customers</Text>
                          <Text style={styles.kpiVal}>{snapshot.customerCount}</Text>
                          <Text style={styles.kpiSub}>{snapshot.kadaiUsersCount} Kadai users</Text>
                        </View>
                        <View style={styles.kpiTile}>
                          <Text style={styles.kpiLab}>Khata Receivable</Text>
                          <Text style={[styles.kpiVal, { color: CRM_COLORS.danger }]}>
                            {formatINR(snapshot.khataDueTotal, false)}
                          </Text>
                          <Text style={styles.kpiSub}>{snapshot.dueCustomersCount} pending</Text>
                        </View>
                      </View>

                      <Text style={styles.docSecTitle}>Top Customers by Spend</Text>
                      {snapshot.topCustomers.length === 0 ? (
                        <Text style={styles.emptyPreview}>No customers in this app scope.</Text>
                      ) : (
                        snapshot.topCustomers.slice(0, 6).map((c) => (
                          <View key={c.id} style={styles.tableRow}>
                            <View style={{ flex: 1, paddingRight: 8 }}>
                              <Text style={styles.tableLeft} numberOfLines={1}>
                                {c.name}
                              </Text>
                              <Text style={styles.tableMeta}>
                                +91 {c.phone} • {c.totalOrders} orders
                              </Text>
                            </View>
                            <View style={{ alignItems: 'flex-end' }}>
                              <Text style={styles.tableRight}>
                                {formatINR(c.totalSpent, false)}
                              </Text>
                              {c.creditBalance > 0 && (
                                <Text style={[styles.tableMeta, { color: CRM_COLORS.danger }]}>
                                  Due {formatINR(c.creditBalance, false)}
                                </Text>
                              )}
                            </View>
                          </View>
                        ))
                      )}
                    </>
                  )}

                  {reportType === 'sales' && (
                    <>
                      <Text style={styles.docSecTitle}>
                        Bill Register ({snapshot.filteredSales.length} bills)
                      </Text>
                      {snapshot.filteredSales.length === 0 ? (
                        <Text style={styles.emptyPreview}>No bills recorded for this scope.</Text>
                      ) : (
                        snapshot.filteredSales.slice(0, 8).map((s) => (
                          <View key={s.id} style={styles.tableRow}>
                            <View style={{ flex: 1, paddingRight: 8 }}>
                              <Text style={styles.tableLeft} numberOfLines={1}>
                                #{s.billNo} • {s.customerName || 'Walk-in'}
                              </Text>
                              <Text style={styles.tableMeta}>
                                {s.billDate || formatDateShort(s.createdAt)} • {s.paymentMode}
                              </Text>
                            </View>
                            <View style={{ alignItems: 'flex-end' }}>
                              <Text style={styles.tableRight}>{formatINR(s.total, false)}</Text>
                              <Text style={[styles.tableMeta, { color: CRM_COLORS.success }]}>
                                +{formatINR(s.profit, false)}
                              </Text>
                            </View>
                          </View>
                        ))
                      )}
                    </>
                  )}

                  {reportType === 'operations' && (
                    <>
                      <View style={styles.kpiGrid}>
                        <View style={styles.kpiTile}>
                          <Text style={styles.kpiLab}>Orders</Text>
                          <Text style={styles.kpiVal}>{snapshot.ordersCount}</Text>
                          <Text style={styles.kpiSub}>{snapshot.pendingOrdersCount} pending</Text>
                        </View>
                        <View style={styles.kpiTile}>
                          <Text style={styles.kpiLab}>Low Stock</Text>
                          <Text style={[styles.kpiVal, { color: CRM_COLORS.warning }]}>
                            {snapshot.lowStockCount}
                          </Text>
                          <Text style={styles.kpiSub}>{snapshot.outOfStockCount} out of stock</Text>
                        </View>
                      </View>

                      <Text style={styles.docSecTitle}>Low / Out of Stock Alerts</Text>
                      {snapshot.lowStockItems.length === 0 ? (
                        <Text style={styles.emptyPreview}>All stock levels look healthy.</Text>
                      ) : (
                        snapshot.lowStockItems.slice(0, 6).map((p) => (
                          <View key={p.id} style={styles.tableRow}>
                            <Text style={styles.tableLeft} numberOfLines={1}>
                              {p.name}
                            </Text>
                            <Text
                              style={[
                                styles.tableRight,
                                { color: p.quantity === 0 ? CRM_COLORS.danger : '#B45309' },
                              ]}
                            >
                              {p.quantity} {p.unitType}
                            </Text>
                          </View>
                        ))
                      )}
                    </>
                  )}
                </View>
              </View>
            )}
          </ScrollView>

          {/* Footer Export Actions */}
          <View style={styles.footer}>
            <TouchableOpacity
              activeOpacity={0.85}
              disabled={busyAction !== null}
              onPress={handleWhatsAppShare}
              style={styles.waBtn}
            >
              {busyAction === 'whatsapp' ? (
                <ActivityIndicator size="small" color={CRM_COLORS.success} />
              ) : (
                <Icon name="whatsapp" size={18} color={CRM_COLORS.success} />
              )}
              <Text style={styles.waBtnText}>WhatsApp</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              disabled={busyAction !== null}
              onPress={handlePrint}
              style={styles.printBtn}
            >
              {busyAction === 'print' ? (
                <ActivityIndicator size="small" color={CRM_COLORS.purplePrimary} />
              ) : (
                <Icon name="printer-outline" size={18} color={CRM_COLORS.purplePrimary} />
              )}
              <Text style={styles.printBtnText}>Print</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              disabled={busyAction !== null}
              onPress={handleShare}
              style={[styles.shareBtn, CRM_SHADOWS.soft]}
            >
              {busyAction === 'share' ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Icon name="share-variant-outline" size={17} color="#FFFFFF" />
              )}
              <Text style={styles.shareBtnText}>
                {format === 'csv' ? 'CSV' : 'PDF'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: CRM_COLORS.bg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '90%',
    paddingTop: 18,
    paddingHorizontal: 18,
    paddingBottom: 22,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: CRM_COLORS.purpleTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 12,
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
  scrollBody: {
    paddingBottom: 14,
  },
  controlLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: CRM_COLORS.textMuted,
    letterSpacing: 0.7,
    marginBottom: 6,
  },
  typeRow: {
    gap: 8,
    paddingBottom: 12,
  },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: CRM_COLORS.surface,
    borderWidth: 1,
    borderColor: CRM_COLORS.borderSoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
  },
  typeChipActive: {
    backgroundColor: CRM_COLORS.purplePrimary,
    borderColor: CRM_COLORS.purplePrimary,
  },
  typeChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: CRM_COLORS.textPrimary,
  },
  typeChipTextActive: {
    color: '#FFFFFF',
  },
  controlsGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  controlCol: {
    flex: 1,
  },
  segBox: {
    flexDirection: 'row',
    backgroundColor: CRM_COLORS.surfaceSoft,
    borderRadius: 12,
    padding: 3,
  },
  segPill: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 9,
    alignItems: 'center',
  },
  segPillActive: {
    backgroundColor: CRM_COLORS.surface,
  },
  segText: {
    fontSize: 11,
    fontWeight: '700',
    color: CRM_COLORS.textSecondary,
  },
  segTextActive: {
    color: CRM_COLORS.purplePrimary,
  },
  formatRow: {
    marginBottom: 12,
  },
  formatToggle: {
    flexDirection: 'row',
    gap: 8,
  },
  formatPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: CRM_COLORS.surface,
    borderWidth: 1,
    borderColor: CRM_COLORS.borderSoft,
    borderRadius: 12,
    paddingVertical: 8,
  },
  formatPillActive: {
    backgroundColor: CRM_COLORS.purpleTintSoft,
    borderColor: CRM_COLORS.purpleLight,
  },
  formatText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: CRM_COLORS.textSecondary,
  },
  formatTextActive: {
    color: CRM_COLORS.purplePrimary,
  },
  docCard: {
    backgroundColor: CRM_COLORS.surface,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: CRM_COLORS.borderSoft,
  },
  docBanner: {
    padding: 16,
  },
  docBannerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  docType: {
    fontSize: 10.5,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.85)',
    letterSpacing: 0.7,
  },
  docPeriodBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  docPeriodText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  docShop: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 6,
  },
  docMeta: {
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.82)',
    marginTop: 2,
  },
  docBody: {
    padding: 16,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  kpiTile: {
    width: '48.5%',
    backgroundColor: CRM_COLORS.bg,
    borderRadius: 14,
    padding: 11,
  },
  kpiLab: {
    fontSize: 11,
    fontWeight: '600',
    color: CRM_COLORS.textSecondary,
  },
  kpiVal: {
    fontSize: 16.5,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
    marginTop: 2,
  },
  kpiSub: {
    fontSize: 10.5,
    color: CRM_COLORS.textMuted,
    marginTop: 1,
    fontWeight: '600',
  },
  docSecTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
    marginBottom: 8,
  },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: CRM_COLORS.borderSoft,
  },
  tableLeft: {
    fontSize: 13,
    fontWeight: '700',
    color: CRM_COLORS.textPrimary,
    flexShrink: 1,
  },
  tableRight: {
    fontSize: 13,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
  },
  tableMeta: {
    fontSize: 11,
    color: CRM_COLORS.textSecondary,
    marginTop: 1,
  },
  emptyPreview: {
    fontSize: 12.5,
    color: CRM_COLORS.textMuted,
    textAlign: 'center',
    paddingVertical: 14,
  },
  csvCard: {
    backgroundColor: '#111827',
    borderRadius: 18,
    padding: 14,
  },
  csvHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  csvBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: '#A78BFA',
  },
  csvHint: {
    fontSize: 10.5,
    color: '#9CA3AF',
  },
  csvBody: {
    fontFamily: 'Courier',
    fontSize: 11.5,
    lineHeight: 17,
    color: '#E5E7EB',
  },
  footer: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: CRM_COLORS.borderSoft,
  },
  waBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: CRM_COLORS.successBg,
    paddingHorizontal: 13,
    paddingVertical: 13,
    borderRadius: 16,
  },
  waBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: CRM_COLORS.success,
  },
  printBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: CRM_COLORS.purpleTintSoft,
    borderWidth: 1,
    borderColor: CRM_COLORS.purpleTint,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 16,
  },
  printBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: CRM_COLORS.purplePrimary,
  },
  shareBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: CRM_COLORS.purplePrimary,
    paddingVertical: 13,
    borderRadius: 16,
  },
  shareBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
