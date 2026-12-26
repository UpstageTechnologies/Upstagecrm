import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { CRM_COLORS, CRM_SHADOWS } from '../theme/crmTheme';

export type MainTabKey = 'home' | 'statistic' | 'customers' | 'activity';

interface BottomTabBarProps {
  activeTab: MainTabKey;
  onSelectTab: (tab: MainTabKey) => void;
  onPressCenterFab: () => void;
  pendingBadgeCount?: number;
}

export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  activeTab,
  onSelectTab,
  onPressCenterFab,
  pendingBadgeCount = 0,
}) => {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, Platform.OS === 'ios' ? 16 : 10);

  const renderItem = (
    key: MainTabKey,
    label: string,
    iconName: string,
    activeIconName: string,
    badge?: number
  ) => {
    const active = activeTab === key;
    const color = active ? CRM_COLORS.purpleVibrant : CRM_COLORS.textSecondary;

    return (
      <TouchableOpacity
        key={key}
        activeOpacity={0.8}
        onPress={() => onSelectTab(key)}
        style={styles.tabBtn}
      >
        <View style={styles.iconWrap}>
          <Icon name={active ? activeIconName : iconName} size={23} color={color} />
          {Boolean(badge && badge > 0) && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badge! > 9 ? '9+' : badge}</Text>
            </View>
          )}
        </View>
        <Text style={[styles.tabLabel, { color, fontWeight: active ? '700' : '500' }]}>
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.barContainer, { paddingBottom: bottomPad }]}>
      <View style={styles.innerRow}>
        {renderItem('home', 'Home', 'home-outline', 'home')}
        {renderItem('statistic', 'Statistic', 'chart-box-outline', 'chart-box')}

        {/* Elevated Center Purple Scan / Quick CRM Action Button */}
        <View style={styles.fabSlot}>
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={onPressCenterFab}
            style={[styles.centerFab, CRM_SHADOWS.fab]}
            accessibilityLabel="Quick CRM Lookup & Actions"
          >
            <Icon name="line-scan" size={26} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {renderItem('customers', 'Customers', 'account-group-outline', 'account-group')}
        {renderItem('activity', 'Activity', 'credit-card-outline', 'credit-card', pendingBadgeCount)}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  barContainer: {
    backgroundColor: CRM_COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: CRM_COLORS.borderSoft,
    paddingTop: 8,
    shadowColor: '#1E1B4B',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 12,
  },
  innerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 6,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  iconWrap: {
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: CRM_COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
  },
  tabLabel: {
    fontSize: 11,
    marginTop: 3,
  },
  fabSlot: {
    width: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerFab: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: CRM_COLORS.purpleVibrant,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -28,
    borderWidth: 4,
    borderColor: '#FFFFFF',
  },
});
