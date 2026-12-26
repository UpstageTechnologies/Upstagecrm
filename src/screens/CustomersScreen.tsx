import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {
  ConnectedAppId,
  CustomerRecord,
  KadaiAppCustomer,
} from '../types/crm';
import { CRM_COLORS, CRM_SHADOWS } from '../theme/crmTheme';
import { CONNECTED_APPS_META } from '../services/appScopeService';
import {
  formatDateShort,
  formatINR,
  getAvatarColor,
  getInitials,
  normalizePhone10,
  openWhatsAppReminder,
  toMillis,
} from '../services/crmRepository';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'due', label: 'Khata Due' },
  { id: 'vip', label: 'VIP' },
  { id: 'website', label: 'Online' },
  { id: 'kadai', label: 'Kadai App' },
  { id: 'inactive', label: 'Inactive 30d' },
] as const;

interface CustomersScreenProps {
  customers: CustomerRecord[];
  kadaiCustomers: KadaiAppCustomer[];
  shopName: string;
  shopUpiId?: string;
  selectedApp: ConnectedAppId;
  onOpenReport: () => void;
  onAddCustomer: () => void;
  onSelectCustomer: (c: CustomerRecord) => void;
  onSyncKadaiCustomer: (k: KadaiAppCustomer) => Promise<void>;
}

export const CustomersScreen: React.FC<CustomersScreenProps> = ({
  customers,
  kadaiCustomers,
  shopName,
  shopUpiId,
  selectedApp,
  onOpenReport,
  onAddCustomer,
  onSelectCustomer,
  onSyncKadaiCustomer,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('all');

  useEffect(() => {
    if (selectedApp === 'kadai' && kadaiCustomers.length > 0) {
      setFilter('kadai');
    } else if (selectedApp === 'pos' && filter === 'kadai') {
      setFilter('all');
    } else if (selectedApp === 'all' && filter === 'kadai') {
      setFilter('all');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedApp]);

  const kadaiByPhone = useMemo(() => {
    const map = new Map<string, KadaiAppCustomer>();
    kadaiCustomers.forEach((k) => {
      const p = normalizePhone10(k.mobile);
      if (p) map.set(p, k);
    });
    return map;
  }, [kadaiCustomers]);

  const shopPhoneSet = useMemo(() => {
    const set = new Set<string>();
    customers.forEach((c) => {
      const p = normalizePhone10(c.phone);
      if (p) set.add(p);
    });
    return set;
  }, [customers]);

  const kpis = useMemo(() => {
    const count = customers.length;
    const due = customers.reduce((s, c) => s + Number(c.creditBalance || 0), 0);
    const pts = customers.reduce((s, c) => s + Number(c.loyaltyPoints || 0), 0);
    return { count, due, pts, kadaiCount: kadaiCustomers.length };
  }, [customers, kadaiCustomers]);

  const filteredKadai = useMemo(() => {
    const q = search.trim().toLowerCase();
    return kadaiCustomers.filter((k) => {
      if (!q) return true;
      return (
        k.name.toLowerCase().includes(q) ||
        k.mobile.includes(q) ||
        (k.address?.city || '').toLowerCase().includes(q) ||
        (k.address?.area || '').toLowerCase().includes(q)
      );
    });
  }, [kadaiCustomers, search]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const cutoff30 = Date.now() - 30 * 24 * 60 * 60 * 1000;

    return customers.filter((c) => {
      if (filter === 'due' && c.creditBalance <= 0) return false;
      if (filter === 'vip' && !c.tags?.includes('VIP')) return false;
      if (filter === 'website' && c.source !== 'website' && c.source !== 'both') return false;
      if (filter === 'inactive') {
        const last = toMillis(c.lastOrderAt || c.createdAt);
        if (!last || last >= cutoff30) return false;
      }

      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.gstin || '').toLowerCase().includes(q)
      );
    });
  }, [customers, search, filter]);

  const handleQuickWhatsApp = async (c: CustomerRecord) => {
    try {
      await openWhatsAppReminder({
        phone: c.phone,
        customerName: c.name,
        shopName,
        creditBalance: c.creditBalance,
        upiId: shopUpiId,
      });
    } catch (e: any) {
      Alert.alert('WhatsApp', e?.message || 'Unable to launch WhatsApp.');
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text style={styles.title}>Customers & Khata</Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {CONNECTED_APPS_META[selectedApp].name} • 360° Profiles
          </Text>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={onOpenReport}
            style={[styles.iconSoftBtn, CRM_SHADOWS.soft]}
            accessibilityLabel="Customer report"
          >
            <Icon name="file-chart-outline" size={20} color={CRM_COLORS.purplePrimary} />
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={onAddCustomer}
            style={[styles.addBtn, CRM_SHADOWS.soft]}
          >
            <Icon name="plus" size={21} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Summary Strip */}
      <View style={styles.kpiRow}>
        <View style={styles.kpiTile}>
          <Text style={styles.kpiLabel}>POS / Kadai</Text>
          <Text style={styles.kpiVal}>
            {kpis.count} / {kpis.kadaiCount}
          </Text>
        </View>
        <View style={styles.kpiTile}>
          <Text style={styles.kpiLabel}>Khata Due</Text>
          <Text style={[styles.kpiVal, { color: CRM_COLORS.danger }]}>
            {formatINR(kpis.due, false)}
          </Text>
        </View>
        <View style={styles.kpiTile}>
          <Text style={styles.kpiLabel}>Loyalty Pts</Text>
          <Text style={[styles.kpiVal, { color: CRM_COLORS.purplePrimary }]}>{kpis.pts}</Text>
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchBox}>
        <Icon name="magnify" size={19} color={CRM_COLORS.textSecondary} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search name, phone or GSTIN..."
          placeholderTextColor={CRM_COLORS.textMuted}
          style={styles.searchInput}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Icon name="close-circle" size={18} color={CRM_COLORS.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Pills */}
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <TouchableOpacity
                key={f.id}
                onPress={() => setFilter(f.id)}
                style={[styles.filterPill, active && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Customer List (Kadai App Users OR Shop POS CRM Customers) */}
      {filter === 'kadai' ? (
        <FlatList
          data={filteredKadai}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listPad}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Icon name="cellphone-link" size={34} color={CRM_COLORS.textMuted} />
              <Text style={styles.emptyTitle}>No Kadai App customers synced yet</Text>
            </View>
          }
          renderItem={({ item }) => {
            const palette = getAvatarColor(item.mobile || item.name);
            const p10 = normalizePhone10(item.mobile);
            const isLinked = p10 ? shopPhoneSet.has(p10) : false;
            const locText = [item.address?.area, item.address?.city, item.address?.pincode]
              .filter(Boolean)
              .join(', ');

            return (
              <View style={[styles.card, CRM_SHADOWS.soft]}>
                <View style={[styles.avatar, { backgroundColor: palette.bg }]}>
                  <Text style={[styles.avatarText, { color: palette.text }]}>
                    {getInitials(item.name)}
                  </Text>
                </View>

                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <View style={[styles.tagBadge, { backgroundColor: CRM_COLORS.infoBg }]}>
                      <Text style={[styles.tagText, { color: CRM_COLORS.info }]}>Kadai App</Text>
                    </View>
                    {Boolean(item.fcmToken) && (
                      <View style={[styles.tagBadge, { backgroundColor: CRM_COLORS.successBg }]}>
                        <Text style={[styles.tagText, { color: CRM_COLORS.success }]}>Push ON</Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.metaText}>
                    {p10 ? `+91 ${p10}` : 'No mobile'} {item.profession ? `• ${item.profession}` : ''}
                  </Text>
                  {locText ? (
                    <Text style={styles.metaText} numberOfLines={1}>
                      {locText}
                    </Text>
                  ) : null}
                </View>

                <TouchableOpacity
                  disabled={isLinked || !p10}
                  onPress={async () => {
                    try {
                      await onSyncKadaiCustomer(item);
                      Alert.alert('Synced', `${item.name} added to Shop CRM!`);
                    } catch (e: any) {
                      Alert.alert('Sync Error', e?.message || 'Unable to sync customer.');
                    }
                  }}
                  style={[
                    styles.syncBtn,
                    isLinked && { backgroundColor: CRM_COLORS.successBg },
                  ]}
                >
                  <Text
                    style={[
                      styles.syncBtnText,
                      isLinked && { color: CRM_COLORS.success },
                    ]}
                  >
                    {isLinked ? 'Linked' : '+ Sync'}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          }}
        />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listPad}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Icon name="account-search-outline" size={34} color={CRM_COLORS.textMuted} />
              <Text style={styles.emptyTitle}>No customers match this filter</Text>
              <TouchableOpacity onPress={onAddCustomer} style={styles.emptyBtn}>
                <Text style={styles.emptyBtnText}>+ Add First Customer</Text>
              </TouchableOpacity>
            </View>
          }
          renderItem={({ item }) => {
            const palette = getAvatarColor(item.phone || item.name);
            const hasDue = item.creditBalance > 0;
            const isKadaiLinked = Boolean(
              item.customerUid || kadaiByPhone.has(normalizePhone10(item.phone))
            );

            return (
              <TouchableOpacity
                activeOpacity={0.86}
                onPress={() => onSelectCustomer(item)}
                style={[styles.card, CRM_SHADOWS.soft]}
              >
                <View style={[styles.avatar, { backgroundColor: palette.bg }]}>
                  <Text style={[styles.avatarText, { color: palette.text }]}>
                    {getInitials(item.name)}
                  </Text>
                </View>

                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name} numberOfLines={1}>
                      {item.name}
                    </Text>
                    {isKadaiLinked && (
                      <View style={[styles.tagBadge, { backgroundColor: CRM_COLORS.infoBg }]}>
                        <Text style={[styles.tagText, { color: CRM_COLORS.info }]}>Kadai</Text>
                      </View>
                    )}
                    {item.tags?.slice(0, 2).map((t) => (
                      <View key={t} style={styles.tagBadge}>
                        <Text style={styles.tagText}>{t}</Text>
                      </View>
                    ))}
                  </View>

                  <Text style={styles.metaText}>
                    +91 {item.phone} • {item.totalOrders} orders • Last{' '}
                    {formatDateShort(item.lastOrderAt)}
                  </Text>

                  <View style={styles.bottomMetrics}>
                    <Text style={styles.spentText}>
                      Spent {formatINR(item.totalSpent, false)}
                    </Text>
                    <Text style={styles.ptsText}>{item.loyaltyPoints} pts</Text>
                    {hasDue && (
                      <Text style={styles.dueText}>Due {formatINR(item.creditBalance, false)}</Text>
                    )}
                  </View>
                </View>

                {hasDue ? (
                  <TouchableOpacity
                    onPress={() => handleQuickWhatsApp(item)}
                    style={styles.waBtn}
                    accessibilityLabel="Send WhatsApp Khata reminder"
                  >
                    <Icon name="whatsapp" size={19} color={CRM_COLORS.success} />
                  </TouchableOpacity>
                ) : (
                  <Icon name="chevron-right" size={20} color={CRM_COLORS.textMuted} />
                )}
              </TouchableOpacity>
            );
          }}
        />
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  addBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: CRM_COLORS.purplePrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconSoftBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: CRM_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: CRM_COLORS.borderSoft,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    marginTop: 4,
  },
  kpiTile: {
    flex: 1,
    backgroundColor: CRM_COLORS.surface,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: CRM_COLORS.borderSoft,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: CRM_COLORS.textSecondary,
  },
  kpiVal: {
    fontSize: 16,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
    marginTop: 3,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CRM_COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: CRM_COLORS.borderSoft,
    marginHorizontal: 18,
    marginTop: 12,
    paddingHorizontal: 13,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 14,
    color: CRM_COLORS.textPrimary,
  },
  filterRow: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 99,
    backgroundColor: CRM_COLORS.surfaceSoft,
  },
  filterPillActive: {
    backgroundColor: CRM_COLORS.purplePrimary,
  },
  filterText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: CRM_COLORS.textSecondary,
  },
  filterTextActive: {
    color: '#FFFFFF',
  },
  listPad: {
    paddingHorizontal: 18,
    paddingBottom: 28,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CRM_COLORS.surface,
    borderRadius: 20,
    padding: 14,
    marginBottom: 10,
    gap: 12,
    borderWidth: 1,
    borderColor: CRM_COLORS.borderSoft,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '800',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  name: {
    fontSize: 15,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
    maxWidth: 150,
  },
  tagBadge: {
    backgroundColor: CRM_COLORS.purpleTint,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '800',
    color: CRM_COLORS.purplePrimary,
  },
  metaText: {
    fontSize: 11.5,
    color: CRM_COLORS.textSecondary,
    marginTop: 3,
  },
  bottomMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  spentText: {
    fontSize: 12,
    fontWeight: '700',
    color: CRM_COLORS.textPrimary,
  },
  ptsText: {
    fontSize: 12,
    fontWeight: '700',
    color: CRM_COLORS.purplePrimary,
  },
  dueText: {
    fontSize: 12,
    fontWeight: '800',
    color: CRM_COLORS.danger,
  },
  waBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: CRM_COLORS.successBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 11,
    backgroundColor: CRM_COLORS.purpleTintSoft,
  },
  syncBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: CRM_COLORS.purplePrimary,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 14,
    color: CRM_COLORS.textSecondary,
    fontWeight: '600',
  },
  emptyBtn: {
    backgroundColor: CRM_COLORS.purpleTintSoft,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  emptyBtnText: {
    color: CRM_COLORS.purplePrimary,
    fontWeight: '700',
  },
});
