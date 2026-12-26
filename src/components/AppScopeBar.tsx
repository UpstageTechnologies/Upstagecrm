import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { AppScopeSummary, ConnectedAppId } from '../types/crm';
import { CONNECTED_APPS_META } from '../services/appScopeService';
import { CRM_COLORS, CRM_SHADOWS } from '../theme/crmTheme';

interface TopAppSwitcherPillProps {
  selectedApp: ConnectedAppId;
  onPress: () => void;
}

export const TopAppSwitcherPill: React.FC<TopAppSwitcherPillProps> = ({
  selectedApp,
  onPress,
}) => {
  const meta = CONNECTED_APPS_META[selectedApp];
  const shortLabel =
    selectedApp === 'all' ? 'Apps' : selectedApp === 'pos' ? 'POS' : 'Kadai';

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={[styles.topPill, CRM_SHADOWS.soft]}
      accessibilityLabel="Switch connected app"
    >
      {selectedApp === 'all' ? (
        <View style={styles.dualIcons}>
          <View style={[styles.miniDotBadge, { backgroundColor: '#EDE9FE' }]}>
            <Icon name="point-of-sale" size={12} color={CRM_COLORS.purplePrimary} />
          </View>
          <View
            style={[
              styles.miniDotBadge,
              styles.miniDotOverlap,
              { backgroundColor: '#DBEAFE' },
            ]}
          >
            <Icon name="shopping-outline" size={12} color="#2563EB" />
          </View>
        </View>
      ) : (
        <View style={[styles.miniDotBadge, { backgroundColor: meta.bg }]}>
          <Icon name={meta.icon} size={13} color={meta.color} />
        </View>
      )}
      <Text style={styles.topPillText}>{shortLabel}</Text>
      <Icon name="chevron-down" size={15} color={CRM_COLORS.textSecondary} />
    </TouchableOpacity>
  );
};

interface AppScopeBarProps {
  selectedApp: ConnectedAppId;
  appSummaries?: Record<ConnectedAppId, AppScopeSummary>;
  onSelectApp: (app: ConnectedAppId) => void;
  compact?: boolean;
}

const APP_ITEMS: ConnectedAppId[] = ['all', 'pos', 'kadai'];

export const AppScopeBar: React.FC<AppScopeBarProps> = ({
  selectedApp,
  appSummaries,
  onSelectApp,
  compact = false,
}) => {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.barRow, compact && styles.barRowCompact]}
    >
      {APP_ITEMS.map((id) => {
        const meta = CONNECTED_APPS_META[id];
        const active = selectedApp === id;
        const count = appSummaries?.[id]?.customerCount;

        return (
          <TouchableOpacity
            key={id}
            activeOpacity={0.85}
            onPress={() => onSelectApp(id)}
            style={[
              styles.chip,
              compact && styles.chipCompact,
              active && {
                backgroundColor: meta.color,
                borderColor: meta.color,
              },
            ]}
          >
            <View
              style={[
                styles.chipIconWrap,
                { backgroundColor: active ? 'rgba(255,255,255,0.22)' : meta.bg },
              ]}
            >
              <Icon name={meta.icon} size={compact ? 13 : 14} color={active ? '#FFFFFF' : meta.color} />
            </View>
            <Text
              style={[
                styles.chipText,
                compact && styles.chipTextCompact,
                active && styles.chipTextActive,
              ]}
            >
              {meta.shortName}
            </Text>
            {typeof count === 'number' && !compact && (
              <View
                style={[
                  styles.countPill,
                  { backgroundColor: active ? 'rgba(255,255,255,0.22)' : CRM_COLORS.surfaceSoft },
                ]}
              >
                <Text
                  style={[
                    styles.countText,
                    { color: active ? '#FFFFFF' : CRM_COLORS.textSecondary },
                  ]}
                >
                  {count}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  topPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 40,
    paddingHorizontal: 10,
    borderRadius: 20,
    backgroundColor: CRM_COLORS.surface,
    borderWidth: 1,
    borderColor: CRM_COLORS.borderSoft,
  },
  dualIcons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniDotBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniDotOverlap: {
    marginLeft: -7,
    borderWidth: 1.5,
    borderColor: CRM_COLORS.surface,
  },
  topPillText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  barRowCompact: {
    gap: 6,
    paddingVertical: 0,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: CRM_COLORS.surface,
    borderWidth: 1,
    borderColor: CRM_COLORS.borderSoft,
    paddingLeft: 6,
    paddingRight: 10,
    paddingVertical: 6,
    borderRadius: 99,
  },
  chipCompact: {
    paddingLeft: 5,
    paddingRight: 9,
    paddingVertical: 4,
    gap: 5,
  },
  chipIconWrap: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: CRM_COLORS.textPrimary,
  },
  chipTextCompact: {
    fontSize: 11.5,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  countPill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 99,
  },
  countText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
});
