import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { AppScopeSummary, ConnectedAppId } from '../types/crm';
import { CONNECTED_APPS_META } from '../services/appScopeService';
import { formatINR } from '../services/crmRepository';
import { CRM_COLORS, CRM_SHADOWS } from '../theme/crmTheme';

interface ConnectedAppsModalProps {
  visible: boolean;
  selectedApp: ConnectedAppId;
  appSummaries: Record<ConnectedAppId, AppScopeSummary>;
  onSelectApp: (app: ConnectedAppId) => void;
  onClose: () => void;
}

const APP_ORDER: ConnectedAppId[] = ['all', 'pos', 'kadai'];

export const ConnectedAppsModal: React.FC<ConnectedAppsModalProps> = ({
  visible,
  selectedApp,
  appSummaries,
  onSelectApp,
  onClose,
}) => {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity activeOpacity={1} onPress={onClose} style={styles.overlay}>
        <TouchableOpacity activeOpacity={1} style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerIcon}>
              <Icon name="apps" size={20} color={CRM_COLORS.purplePrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Connected Apps</Text>
              <Text style={styles.subtitle}>
                Switch app workspace to view its customers & sales
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Icon name="close" size={18} color={CRM_COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.list}>
            {APP_ORDER.map((id) => {
              const meta = CONNECTED_APPS_META[id];
              const summary = appSummaries[id];
              const active = selectedApp === id;

              return (
                <TouchableOpacity
                  key={id}
                  activeOpacity={0.86}
                  onPress={() => {
                    onSelectApp(id);
                    onClose();
                  }}
                  style={[
                    styles.appCard,
                    CRM_SHADOWS.soft,
                    active && styles.appCardActive,
                  ]}
                >
                  <View style={styles.cardTop}>
                    <View style={[styles.appIconTile, { backgroundColor: meta.bg }]}>
                      <Icon name={meta.icon} size={22} color={meta.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.titleRow}>
                        <Text style={styles.appName} numberOfLines={1}>
                          {meta.name}
                        </Text>
                        <View style={styles.livePill}>
                          <View style={styles.liveDot} />
                          <Text style={styles.liveText}>Live</Text>
                        </View>
                      </View>
                      <Text style={styles.appSub} numberOfLines={1}>
                        {meta.subtitle}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.checkCircle,
                        active && { backgroundColor: CRM_COLORS.purplePrimary, borderColor: CRM_COLORS.purplePrimary },
                      ]}
                    >
                      {active && <Icon name="check" size={14} color="#FFFFFF" />}
                    </View>
                  </View>

                  <View style={styles.metricsStrip}>
                    <View style={styles.metricCell}>
                      <Text style={styles.metricLabel}>Customers</Text>
                      <Text style={styles.metricVal}>{summary?.customerCount ?? 0}</Text>
                    </View>
                    <View style={styles.metricDiv} />
                    <View style={styles.metricCell}>
                      <Text style={styles.metricLabel}>
                        {id === 'kadai' ? 'Orders / Bills' : 'Sales Bills'}
                      </Text>
                      <Text style={styles.metricVal}>
                        {id === 'kadai'
                          ? `${summary?.ordersCount ?? 0} / ${summary?.salesCount ?? 0}`
                          : summary?.salesCount ?? 0}
                      </Text>
                    </View>
                    <View style={styles.metricDiv} />
                    <View style={styles.metricCell}>
                      <Text style={styles.metricLabel}>Revenue</Text>
                      <Text style={[styles.metricVal, { color: meta.color }]}>
                        {formatINR(summary?.salesTotal ?? 0, false)}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 18,
  },
  sheet: {
    backgroundColor: CRM_COLORS.surface,
    borderRadius: 26,
    padding: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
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
    fontSize: 17.5,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 12,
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
  list: {
    gap: 12,
  },
  appCard: {
    backgroundColor: CRM_COLORS.bg,
    borderRadius: 20,
    padding: 14,
    borderWidth: 1.5,
    borderColor: CRM_COLORS.borderSoft,
  },
  appCardActive: {
    backgroundColor: '#FAF8FF',
    borderColor: CRM_COLORS.purplePrimary,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  appIconTile: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  appName: {
    fontSize: 14,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
    flexShrink: 1,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: CRM_COLORS.successBg,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: CRM_COLORS.success,
  },
  liveText: {
    fontSize: 10,
    fontWeight: '800',
    color: CRM_COLORS.success,
  },
  appSub: {
    fontSize: 11.5,
    color: CRM_COLORS.textSecondary,
    marginTop: 2,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: CRM_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: CRM_COLORS.borderSoft,
  },
  metricCell: {
    flex: 1,
    alignItems: 'center',
  },
  metricDiv: {
    width: 1,
    height: 22,
    backgroundColor: CRM_COLORS.border,
  },
  metricLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: CRM_COLORS.textSecondary,
  },
  metricVal: {
    fontSize: 13.5,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
    marginTop: 2,
  },
});
