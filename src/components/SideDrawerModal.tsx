import React from 'react';
import {
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { AppScopeSummary, ConnectedAppId, CrmSession, UserShopRecord } from '../types/crm';
import { CONNECTED_APPS_META } from '../services/appScopeService';
import { formatINR } from '../services/crmRepository';
import { CRM_COLORS } from '../theme/crmTheme';

const LOGO = require('../assets/logo.png');

interface SideDrawerModalProps {
  visible: boolean;
  onClose: () => void;
  session: CrmSession;
  activeShop: UserShopRecord | null;
  allShops: UserShopRecord[];
  selectedShopId: string | null;
  selectedApp: ConnectedAppId;
  appSummaries: Record<ConnectedAppId, AppScopeSummary>;
  kadaiUsersCount: number;
  kadaiOrdersCount: number;
  onOpenReport: () => void;
  onSelectShopScope: (shopId: string | null) => void;
  onToggleShopOpen: (val: boolean) => void;
  onToggleOnlineStore: (val: boolean) => void;
  onToggleAllApps: (val: boolean) => void;
  onRefresh: () => void;
  onSignOut: () => void;
}

export const SideDrawerModal: React.FC<SideDrawerModalProps> = ({
  visible,
  onClose,
  session,
  activeShop,
  allShops,
  selectedShopId,
  selectedApp,
  appSummaries,
  kadaiUsersCount,
  kadaiOrdersCount,
  onOpenReport,
  onSelectShopScope,
  onToggleShopOpen,
  onToggleOnlineStore,
  onToggleAllApps,
  onRefresh,
  onSignOut,
}) => {
  const activeMeta = CONNECTED_APPS_META[selectedApp];
  const activeSummary = appSummaries[selectedApp];
  const isPosActive = activeShop ? activeShop.isShopOpen : true;
  const isKadaiActive = activeShop ? activeShop.isOnlineShoppingEnabled : true;
  const isAppActive =
    selectedApp === 'pos'
      ? isPosActive
      : selectedApp === 'kadai'
      ? isKadaiActive
      : isPosActive || isKadaiActive;

  const activeSubline =
    selectedApp === 'pos'
      ? isAppActive
        ? `Active • ${activeSummary?.customerCount ?? 0} customers • ${formatINR(
            activeSummary?.salesTotal ?? 0,
            false
          )}`
        : 'Turned Off • POS Counter Paused'
      : selectedApp === 'kadai'
      ? isAppActive
        ? `Active • ${kadaiUsersCount} app users • ${kadaiOrdersCount} orders`
        : 'Turned Off • Online Storefront Paused'
      : isAppActive
      ? `Active • ${activeSummary?.customerCount ?? 0} customers • ${formatINR(
          activeSummary?.salesTotal ?? 0,
          false
        )}`
      : 'Turned Off • All Apps Paused';

  const handleToggleActiveApp = (val: boolean) => {
    if (selectedApp === 'pos') {
      onToggleShopOpen(val);
    } else if (selectedApp === 'kadai') {
      onToggleOnlineStore(val);
    } else {
      onToggleAllApps(val);
    }
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.drawer}>
          <View style={styles.brandHeader}>
            <Image source={LOGO} style={styles.logoImg} />
            <View style={{ flex: 1 }}>
              <Text style={styles.brandTitle}>Upstage CRM</Text>
              <Text style={styles.brandSub} numberOfLines={1}>
                {session.displayName} • {session.mode.toUpperCase()}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Icon name="close" size={19} color={CRM_COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.dbBadge}>
            <View
              style={[
                styles.dot,
                { backgroundColor: session.mode === 'demo' ? CRM_COLORS.warning : CRM_COLORS.success },
              ]}
            />
            <Text style={styles.dbText}>
              {session.mode === 'demo'
                ? 'Sample Store Preview (Offline Demo)'
                : `Connected • scaner-billing (${session.authSource})`}
            </Text>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
            <View style={styles.section}>
              <Text style={styles.secLabel}>ACTIVE SWITCHED APP</Text>
              <View style={[styles.toggleRow, styles.appRowActive]}>
                <View style={[styles.appIconBox, { backgroundColor: activeMeta.bg }]}>
                  <Icon name={activeMeta.icon} size={19} color={activeMeta.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[styles.toggleTitle, { color: CRM_COLORS.purplePrimary }]}
                    numberOfLines={1}
                  >
                    {activeMeta.name}
                  </Text>
                  <Text style={styles.toggleSub} numberOfLines={1}>
                    {activeSubline}
                  </Text>
                </View>
                <Switch
                  value={isAppActive}
                  onValueChange={handleToggleActiveApp}
                  disabled={!activeShop}
                  trackColor={{ false: '#D1D5DB', true: CRM_COLORS.purpleLight }}
                  thumbColor={isAppActive ? CRM_COLORS.purplePrimary : '#F3F4F6'}
                />
              </View>
            </View>

            {activeShop && (
              <View style={styles.section}>
                <Text style={styles.secLabel}>STORE CONTROLS ({activeShop.shopName})</Text>
                <View style={styles.toggleRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.toggleTitle}>Shop Open Status</Text>
                    <Text style={styles.toggleSub}>Accepting counter & customer orders</Text>
                  </View>
                  <Switch
                    value={activeShop.isShopOpen}
                    onValueChange={onToggleShopOpen}
                    trackColor={{ false: '#D1D5DB', true: CRM_COLORS.purpleLight }}
                    thumbColor={activeShop.isShopOpen ? CRM_COLORS.purplePrimary : '#F3F4F6'}
                  />
                </View>

                <View style={styles.toggleRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.toggleTitle}>Online Storefront</Text>
                    <Text style={styles.toggleSub}>Allow online catalog orders</Text>
                  </View>
                  <Switch
                    value={activeShop.isOnlineShoppingEnabled}
                    onValueChange={onToggleOnlineStore}
                    trackColor={{ false: '#D1D5DB', true: CRM_COLORS.purpleLight }}
                    thumbColor={
                      activeShop.isOnlineShoppingEnabled ? CRM_COLORS.purplePrimary : '#F3F4F6'
                    }
                  />
                </View>
              </View>
            )}

            {session.mode === 'master' && allShops.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.secLabel}>SHOP SCOPE ({allShops.length} STORES)</Text>
                <TouchableOpacity
                  onPress={() => {
                    onSelectShopScope(null);
                    onClose();
                  }}
                  style={[styles.shopItem, selectedShopId === null && styles.shopItemActive]}
                >
                  <Icon
                    name="earth"
                    size={18}
                    color={selectedShopId === null ? CRM_COLORS.purplePrimary : CRM_COLORS.textSecondary}
                  />
                  <Text
                    style={[
                      styles.shopName,
                      selectedShopId === null && { color: CRM_COLORS.purplePrimary, fontWeight: '800' },
                    ]}
                  >
                    All Ecosystem Shops
                  </Text>
                </TouchableOpacity>

                {allShops.slice(0, 25).map((s) => {
                  const active = selectedShopId === s.id;
                  return (
                    <TouchableOpacity
                      key={s.id}
                      onPress={() => {
                        onSelectShopScope(s.id);
                        onClose();
                      }}
                      style={[styles.shopItem, active && styles.shopItemActive]}
                    >
                      <Icon
                        name="storefront-outline"
                        size={18}
                        color={active ? CRM_COLORS.purplePrimary : CRM_COLORS.textSecondary}
                      />
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.shopName,
                            active && { color: CRM_COLORS.purplePrimary, fontWeight: '800' },
                          ]}
                          numberOfLines={1}
                        >
                          {s.shopName}
                        </Text>
                        <Text style={styles.shopMeta} numberOfLines={1}>
                          {s.ownerName} • {s.subscriptionPlan}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <View style={styles.section}>
              <Text style={styles.secLabel}>REPORTS & SYNC</Text>
              <TouchableOpacity
                style={styles.menuBtn}
                onPress={() => {
                  onClose();
                  onOpenReport();
                }}
              >
                <Icon name="file-chart-outline" size={19} color={CRM_COLORS.purplePrimary} />
                <Text style={styles.menuBtnText}>Generate & Export Report</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.menuBtn}
                onPress={() => {
                  onRefresh();
                  onClose();
                }}
              >
                <Icon name="refresh" size={19} color={CRM_COLORS.purplePrimary} />
                <Text style={styles.menuBtnText}>Refresh Live Database</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.menuBtn, { backgroundColor: CRM_COLORS.dangerBg }]}
                onPress={onSignOut}
              >
                <Icon name="logout" size={19} color={CRM_COLORS.danger} />
                <Text style={[styles.menuBtnText, { color: CRM_COLORS.danger }]}>Sign Out</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
        <TouchableOpacity style={{ flex: 1 }} onPress={onClose} />
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  drawer: {
    width: '82%',
    maxWidth: 340,
    backgroundColor: CRM_COLORS.surface,
    paddingTop: 52,
    paddingHorizontal: 18,
    paddingBottom: 24,
  },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoImg: {
    width: 44,
    height: 44,
    borderRadius: 12,
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
  },
  brandSub: {
    fontSize: 11.5,
    color: CRM_COLORS.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: CRM_COLORS.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dbBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: CRM_COLORS.bg,
    borderRadius: 12,
    padding: 10,
    marginTop: 14,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  liveDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: CRM_COLORS.success,
  },
  dbText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: CRM_COLORS.textSecondary,
    flex: 1,
  },
  section: {
    marginTop: 20,
  },
  secLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: CRM_COLORS.textMuted,
    letterSpacing: 0.7,
    marginBottom: 10,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CRM_COLORS.bg,
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    gap: 10,
  },
  appRowActive: {
    backgroundColor: CRM_COLORS.purpleTintSoft,
    borderWidth: 1,
    borderColor: CRM_COLORS.purpleLight,
  },
  appIconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: CRM_COLORS.textPrimary,
  },
  toggleSub: {
    fontSize: 11.5,
    color: CRM_COLORS.textSecondary,
    marginTop: 2,
  },
  shopItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 12,
    marginBottom: 6,
    backgroundColor: CRM_COLORS.bg,
  },
  shopItemActive: {
    backgroundColor: CRM_COLORS.purpleTintSoft,
    borderWidth: 1,
    borderColor: CRM_COLORS.purpleLight,
  },
  shopName: {
    fontSize: 13.5,
    fontWeight: '600',
    color: CRM_COLORS.textPrimary,
  },
  shopMeta: {
    fontSize: 11,
    color: CRM_COLORS.textSecondary,
    marginTop: 1,
  },
  menuBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: CRM_COLORS.purpleTintSoft,
    padding: 13,
    borderRadius: 14,
    marginBottom: 8,
  },
  menuBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: CRM_COLORS.purplePrimary,
  },
});
