import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {
  OrderRecord,
  ProductItem,
  PurchaseInvoice,
  StaffMember,
  UserShopRecord,
} from '../types/crm';
import { CRM_COLORS, CRM_SHADOWS } from '../theme/crmTheme';
import { formatDateShort, formatINR, formatOrderAddress } from '../services/crmRepository';

export type ActivitySection = 'orders' | 'inventory' | 'purchases' | 'shops';

interface ActivityScreenProps {
  section: ActivitySection;
  onChangeSection: (s: ActivitySection) => void;
  orders: OrderRecord[];
  products: ProductItem[];
  purchases: PurchaseInvoice[];
  shops: UserShopRecord[];
  activeShop: UserShopRecord | null;
  staff: StaffMember[];
  isMasterMode: boolean;
  onUpdateOrderStatus: (order: OrderRecord, status: string) => Promise<void>;
  onToggleShopOpen: (shopId: string, val: boolean) => Promise<void>;
  onToggleOnlineStore: (shopId: string, val: boolean) => Promise<void>;
  onExtendPlan: (shopId: string, plan: string, days: number) => Promise<void>;
  onSelectShopScope: (shopId: string) => void;
}

export const ActivityScreen: React.FC<ActivityScreenProps> = ({
  section,
  onChangeSection,
  orders,
  products,
  purchases,
  shops,
  activeShop,
  staff,
  isMasterMode,
  onUpdateOrderStatus,
  onToggleShopOpen,
  onToggleOnlineStore,
  onExtendPlan,
  onSelectShopScope,
}) => {
  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [orderFilter, setOrderFilter] = useState<string>('All');

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      const st = String(o.status || '').toLowerCase();
      if (orderFilter === 'Pending' && !st.includes('pending') && !st.includes('verification') && !st.includes('placed')) {
        return false;
      }
      if (orderFilter === 'Accepted' && !st.includes('accepted') && !st.includes('preparing')) return false;
      if (orderFilter === 'Packed' && !st.includes('packed') && !st.includes('ready')) return false;
      if (orderFilter === 'Out For Delivery' && !st.includes('out for delivery')) return false;
      if (orderFilter === 'Delivered' && !st.includes('delivered') && !st.includes('completed')) {
        return false;
      }
      if (!q) return true;
      return (
        o.orderId.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        (o.customerPhone || '').includes(q)
      );
    });
  }, [orders, orderFilter, search]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (lowStockOnly && p.quantity > p.lowStockThreshold) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, lowStockOnly, search]);

  const filteredPurchases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return purchases.filter((p) => {
      if (!q) return true;
      return p.supplierName.toLowerCase().includes(q) || p.billNo.toLowerCase().includes(q);
    });
  }, [purchases, search]);

  const confirmStatus = (order: OrderRecord, status: string) => {
    Alert.alert('Update Order Status', `Mark #${order.orderId} as ${status}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Update',
        onPress: async () => {
          try {
            await onUpdateOrderStatus(order, status);
          } catch (e: any) {
            Alert.alert('Update Failed', e?.message || 'Unable to update order.');
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Activity & Operations</Text>
        <Text style={styles.subtitle}>Orders, Inventory, Purchases & Store Controls</Text>
      </View>

      {/* Segmented Section Tabs */}
      <View style={styles.segWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.segRow}>
          {(
            [
              { id: 'orders', label: `Orders (${orders.length})` },
              { id: 'inventory', label: `Stock (${products.length})` },
              { id: 'purchases', label: `Purchases (${purchases.length})` },
              { id: 'shops', label: isMasterMode ? `Shops (${shops.length})` : 'Store & Plan' },
            ] as const
          ).map((s) => {
            const active = section === s.id;
            return (
              <TouchableOpacity
                key={s.id}
                onPress={() => onChangeSection(s.id)}
                style={[styles.segBtn, active && styles.segBtnActive]}
              >
                <Text style={[styles.segText, active && styles.segTextActive]}>{s.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Search Bar for Orders / Inventory / Purchases */}
      {section !== 'shops' && (
        <View style={styles.searchBox}>
          <Icon name="magnify" size={18} color={CRM_COLORS.textSecondary} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={`Search ${section}...`}
            placeholderTextColor={CRM_COLORS.textMuted}
            style={styles.searchInput}
          />
          {section === 'inventory' && (
            <TouchableOpacity
              onPress={() => setLowStockOnly((p) => !p)}
              style={[styles.lowChip, lowStockOnly && styles.lowChipActive]}
            >
              <Text style={[styles.lowChipText, lowStockOnly && { color: '#FFFFFF' }]}>
                Low Stock
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {section === 'orders' && (
        <>
          <View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {['All', 'Pending', 'Accepted', 'Packed', 'Out For Delivery', 'Delivered'].map((st) => (
                <TouchableOpacity
                  key={st}
                  onPress={() => setOrderFilter(st)}
                  style={[styles.filterPill, orderFilter === st && styles.filterPillActive]}
                >
                  <Text style={[styles.filterText, orderFilter === st && styles.filterTextActive]}>
                    {st}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <FlatList
            data={filteredOrders}
            keyExtractor={(o) => `${o.shopId}-${o.id}`}
            contentContainerStyle={styles.listPad}
            ListEmptyComponent={<Text style={styles.empty}>No orders in queue.</Text>}
            renderItem={({ item }) => {
              const lower = String(item.status || '').toLowerCase();
              const isKadaiApp =
                String(item.orderId || '').startsWith('KADAI-') || Boolean(item.customerUid);
              const addr = formatOrderAddress(item.deliveryAddress);
              const isDone = lower.includes('delivered') || lower.includes('completed');
              const isRejected = lower.includes('rejected') || lower.includes('cancel');
              const statusColor = isDone
                ? CRM_COLORS.success
                : isRejected
                ? CRM_COLORS.danger
                : CRM_COLORS.purplePrimary;

              return (
                <View style={[styles.card, CRM_SHADOWS.soft]}>
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1 }}>
                      <View style={styles.orderTitleRow}>
                        <Text style={styles.cardTitle}>
                          #{item.orderId} • {item.customerName}
                        </Text>
                        {isKadaiApp && (
                          <View style={styles.kadaiChip}>
                            <Text style={styles.kadaiChipText}>Kadai App</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.cardSub}>
                        {item.orderType} • {formatDateShort(item.createdAt)} •{' '}
                        {item.items.length} item(s)
                        {item.customerPhone ? ` • +91 ${item.customerPhone}` : ''}
                      </Text>
                      {addr ? (
                        <Text style={styles.cardSub} numberOfLines={1}>
                          📍 {addr}
                        </Text>
                      ) : null}
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: `${statusColor}18` }]}>
                      <Text style={[styles.statusText, { color: statusColor }]}>{item.status}</Text>
                    </View>
                  </View>

                  <View style={styles.orderBottom}>
                    <Text style={styles.amtText}>{formatINR(item.total)}</Text>
                    <View style={styles.orderActions}>
                      {!isDone && !isRejected && (
                        <>
                          {(lower.includes('pending') || lower.includes('verification') || lower.includes('placed')) && (
                            <>
                              <TouchableOpacity
                                onPress={() => confirmStatus(item, 'Accepted')}
                                style={styles.miniAction}
                              >
                                <Text style={styles.miniActionText}>Accept</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                onPress={() => confirmStatus(item, 'Rejected')}
                                style={[styles.miniAction, { backgroundColor: CRM_COLORS.dangerBg }]}
                              >
                                <Text style={[styles.miniActionText, { color: CRM_COLORS.danger }]}>
                                  Reject
                                </Text>
                              </TouchableOpacity>
                            </>
                          )}
                          {(lower.includes('accepted') || lower.includes('preparing')) && (
                            <TouchableOpacity
                              onPress={() => confirmStatus(item, 'Packed')}
                              style={styles.miniAction}
                            >
                              <Text style={styles.miniActionText}>Pack</Text>
                            </TouchableOpacity>
                          )}
                          {(lower.includes('packed') || lower.includes('ready')) && (
                            <TouchableOpacity
                              onPress={() => confirmStatus(item, 'Out For Delivery')}
                              style={[styles.miniAction, { backgroundColor: CRM_COLORS.infoBg }]}
                            >
                              <Text style={[styles.miniActionText, { color: CRM_COLORS.info }]}>
                                Dispatch
                              </Text>
                            </TouchableOpacity>
                          )}
                          {lower.includes('out for delivery') && (
                            <TouchableOpacity
                              onPress={() => confirmStatus(item, 'Delivered')}
                              style={[styles.miniAction, { backgroundColor: CRM_COLORS.successBg }]}
                            >
                              <Text style={[styles.miniActionText, { color: CRM_COLORS.success }]}>
                                Delivered
                              </Text>
                            </TouchableOpacity>
                          )}
                        </>
                      )}
                    </View>
                  </View>
                </View>
              );
            }}
          />
        </>
      )}

      {section === 'inventory' && (
        <FlatList
          data={filteredProducts}
          keyExtractor={(p) => `${p.shopId}-${p.id}`}
          contentContainerStyle={styles.listPad}
          ListEmptyComponent={<Text style={styles.empty}>No inventory items found.</Text>}
          renderItem={({ item }) => {
            const isOut = item.quantity === 0;
            const isLow = item.quantity <= item.lowStockThreshold;
            const margin =
              item.salesPrice > 0
                ? Math.round(((item.salesPrice - item.purchasePrice) / item.salesPrice) * 100)
                : 0;

            return (
              <View style={[styles.card, CRM_SHADOWS.soft]}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.cardSub}>
                      {item.category} • {item.isGlobal ? 'Global' : 'Local'} • Margin {margin}%
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor: isOut
                          ? CRM_COLORS.dangerBg
                          : isLow
                          ? CRM_COLORS.warningBg
                          : CRM_COLORS.successBg,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        {
                          color: isOut
                            ? CRM_COLORS.danger
                            : isLow
                            ? '#B45309'
                            : CRM_COLORS.success,
                        },
                      ]}
                    >
                      {item.quantity} {item.unitType}
                    </Text>
                  </View>
                </View>

                <View style={styles.invPrices}>
                  <Text style={styles.priceMeta}>Buy: {formatINR(item.purchasePrice)}</Text>
                  <Text style={styles.amtText}>Sell: {formatINR(item.salesPrice)}</Text>
                </View>
              </View>
            );
          }}
        />
      )}

      {section === 'purchases' && (
        <FlatList
          data={filteredPurchases}
          keyExtractor={(p) => `${p.shopId}-${p.id}`}
          contentContainerStyle={styles.listPad}
          ListEmptyComponent={<Text style={styles.empty}>No purchase invoices yet.</Text>}
          renderItem={({ item }) => (
            <View style={[styles.card, CRM_SHADOWS.soft]}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{item.supplierName}</Text>
                  <Text style={styles.cardSub}>
                    Bill #{item.billNo} • {formatDateShort(item.createdAt)} • {item.items.length}{' '}
                    items
                  </Text>
                </View>
                <Text style={styles.amtText}>{formatINR(item.total)}</Text>
              </View>
            </View>
          )}
        />
      )}

      {section === 'shops' && (
        <ScrollView contentContainerStyle={styles.listPad} showsVerticalScrollIndicator={false}>
          {activeShop && (
            <View style={[styles.card, CRM_SHADOWS.soft]}>
              <Text style={styles.sectionHeading}>Active Store Profile</Text>
              <Text style={styles.shopTitle}>{activeShop.shopName}</Text>
              <Text style={styles.cardSub}>
                Owner: {activeShop.ownerName} • {activeShop.shopType}
              </Text>
              <Text style={styles.cardSub}>
                Plan: {activeShop.subscriptionPlan} •{' '}
                {activeShop.subscriptionActive ? 'Active' : 'Expired'}
                {activeShop.subscriptionExpiry
                  ? ` (until ${formatDateShort(activeShop.subscriptionExpiry)})`
                  : ''}
              </Text>
              {activeShop.upiId ? (
                <Text style={styles.cardSub}>UPI ID: {activeShop.upiId}</Text>
              ) : null}

              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Shop Open</Text>
                <Switch
                  value={activeShop.isShopOpen}
                  onValueChange={(v) => onToggleShopOpen(activeShop.id, v)}
                  trackColor={{ false: '#D1D5DB', true: CRM_COLORS.purpleLight }}
                  thumbColor={activeShop.isShopOpen ? CRM_COLORS.purplePrimary : '#F3F4F6'}
                />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Online Storefront Enabled</Text>
                <Switch
                  value={activeShop.isOnlineShoppingEnabled}
                  onValueChange={(v) => onToggleOnlineStore(activeShop.id, v)}
                  trackColor={{ false: '#D1D5DB', true: CRM_COLORS.purpleLight }}
                  thumbColor={
                    activeShop.isOnlineShoppingEnabled ? CRM_COLORS.purplePrimary : '#F3F4F6'
                  }
                />
              </View>
            </View>
          )}

          {staff.length > 0 && (
            <View style={[styles.card, CRM_SHADOWS.soft]}>
              <Text style={styles.sectionHeading}>Staff Team ({staff.length})</Text>
              {staff.map((st) => (
                <View key={st.id} style={styles.staffRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{st.name}</Text>
                    <Text style={styles.cardSub}>
                      {st.role || 'Staff'} {st.phone ? `• +91 ${st.phone}` : ''}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor:
                          st.isActive !== false ? CRM_COLORS.successBg : CRM_COLORS.dangerBg,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        { color: st.isActive !== false ? CRM_COLORS.success : CRM_COLORS.danger },
                      ]}
                    >
                      {st.isActive !== false ? 'Active' : 'Inactive'}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          {isMasterMode &&
            shops.map((s) => (
              <View key={s.id} style={[styles.card, CRM_SHADOWS.soft]}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{s.shopName}</Text>
                    <Text style={styles.cardSub}>
                      {s.ownerName} • {s.subscriptionPlan} • Sales {formatINR(s.salesTotal || 0, false)}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => onSelectShopScope(s.id)}
                    style={styles.miniAction}
                  >
                    <Text style={styles.miniActionText}>Inspect</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.planBtnsRow}>
                  <TouchableOpacity
                    onPress={() => onExtendPlan(s.id, 'Pro (Monthly)', 30)}
                    style={styles.planMiniBtn}
                  >
                    <Text style={styles.planMiniText}>+30d Pro</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => onExtendPlan(s.id, 'Premium (Monthly)', 30)}
                    style={styles.planMiniBtn}
                  >
                    <Text style={styles.planMiniText}>+30d Premium</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
        </ScrollView>
      )}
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
  segWrap: {
    paddingHorizontal: 18,
  },
  segRow: {
    gap: 8,
    paddingVertical: 4,
  },
  segBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 14,
    backgroundColor: CRM_COLORS.surfaceSoft,
  },
  segBtnActive: {
    backgroundColor: CRM_COLORS.purplePrimary,
  },
  segText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: CRM_COLORS.textSecondary,
  },
  segTextActive: {
    color: '#FFFFFF',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CRM_COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: CRM_COLORS.borderSoft,
    marginHorizontal: 18,
    marginTop: 10,
    paddingHorizontal: 13,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
    color: CRM_COLORS.textPrimary,
  },
  lowChip: {
    backgroundColor: CRM_COLORS.warningBg,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  lowChipActive: {
    backgroundColor: CRM_COLORS.danger,
  },
  lowChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#B45309',
  },
  filterRow: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 6,
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: CRM_COLORS.surfaceSoft,
  },
  filterPillActive: {
    backgroundColor: CRM_COLORS.purpleTint,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '700',
    color: CRM_COLORS.textSecondary,
  },
  filterTextActive: {
    color: CRM_COLORS.purplePrimary,
  },
  listPad: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 28,
  },
  empty: {
    textAlign: 'center',
    color: CRM_COLORS.textMuted,
    marginTop: 36,
    fontSize: 13.5,
  },
  card: {
    backgroundColor: CRM_COLORS.surface,
    borderRadius: 20,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: CRM_COLORS.borderSoft,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: CRM_COLORS.textPrimary,
  },
  orderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  kadaiChip: {
    backgroundColor: CRM_COLORS.infoBg,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  kadaiChipText: {
    fontSize: 10,
    fontWeight: '800',
    color: CRM_COLORS.info,
  },
  cardSub: {
    fontSize: 12,
    color: CRM_COLORS.textSecondary,
    marginTop: 3,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '800',
  },
  orderBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: CRM_COLORS.borderSoft,
  },
  amtText: {
    fontSize: 15,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
  },
  orderActions: {
    flexDirection: 'row',
    gap: 8,
  },
  miniAction: {
    backgroundColor: CRM_COLORS.purpleTintSoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  miniActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: CRM_COLORS.purplePrimary,
  },
  invPrices: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  priceMeta: {
    fontSize: 12.5,
    color: CRM_COLORS.textSecondary,
    fontWeight: '600',
  },
  sectionHeading: {
    fontSize: 11.5,
    fontWeight: '800',
    color: CRM_COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 8,
  },
  shopTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: CRM_COLORS.borderSoft,
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: CRM_COLORS.textPrimary,
  },
  staffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: CRM_COLORS.borderSoft,
  },
  planBtnsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  planMiniBtn: {
    backgroundColor: CRM_COLORS.surfaceSoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  planMiniText: {
    fontSize: 12,
    fontWeight: '700',
    color: CRM_COLORS.textPrimary,
  },
});
