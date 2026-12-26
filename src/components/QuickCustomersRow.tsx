import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { CustomerRecord } from '../types/crm';
import { CRM_COLORS } from '../theme/crmTheme';
import { getAvatarColor, getInitials } from '../services/crmRepository';

interface QuickCustomersRowProps {
  customers: CustomerRecord[];
  onAddCustomer: () => void;
  onSelectCustomer: (customer: CustomerRecord) => void;
  onSeeMore: () => void;
}

export const QuickCustomersRow: React.FC<QuickCustomersRowProps> = ({
  customers,
  onAddCustomer,
  onSelectCustomer,
  onSeeMore,
}) => {
  const quickList = customers.slice(0, 8);

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Quick Customers</Text>
        <TouchableOpacity onPress={onSeeMore} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={styles.seeMore}>See more</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollRow}
      >
        {/* Dashed Add Circle */}
        <TouchableOpacity activeOpacity={0.8} onPress={onAddCustomer} style={styles.itemCol}>
          <View style={styles.dashedCircle}>
            <Icon name="plus" size={24} color={CRM_COLORS.purplePrimary} />
          </View>
          <Text style={styles.itemLabel}>Add</Text>
        </TouchableOpacity>

        <View style={styles.divider} />

        {quickList.map((customer) => {
          const palette = getAvatarColor(customer.phone || customer.name);
          const firstName = (customer.name || 'Customer').split(' ')[0];
          const hasDue = customer.creditBalance > 0;
          const isVip = customer.tags?.includes('VIP');

          return (
            <TouchableOpacity
              key={customer.id}
              activeOpacity={0.82}
              onPress={() => onSelectCustomer(customer)}
              style={styles.itemCol}
            >
              <View style={[styles.avatarCircle, { backgroundColor: palette.bg }]}>
                <Text style={[styles.avatarInitials, { color: palette.text }]}>
                  {getInitials(customer.name)}
                </Text>
                {(hasDue || isVip) && (
                  <View
                    style={[
                      styles.statusDot,
                      { backgroundColor: hasDue ? CRM_COLORS.danger : CRM_COLORS.warning },
                    ]}
                  />
                )}
              </View>
              <Text style={styles.itemLabel} numberOfLines={1}>
                {firstName}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    marginTop: 22,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: CRM_COLORS.textPrimary,
    letterSpacing: -0.2,
  },
  seeMore: {
    fontSize: 13.5,
    fontWeight: '600',
    color: CRM_COLORS.textSecondary,
  },
  scrollRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingRight: 8,
  },
  itemCol: {
    alignItems: 'center',
    width: 58,
  },
  dashedCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: CRM_COLORS.purpleLight,
    backgroundColor: CRM_COLORS.purpleTintSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    width: 1,
    height: 34,
    backgroundColor: CRM_COLORS.border,
  },
  avatarCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarInitials: {
    fontSize: 17,
    fontWeight: '800',
  },
  statusDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 13,
    height: 13,
    borderRadius: 6.5,
    borderWidth: 2,
    borderColor: CRM_COLORS.bg,
  },
  itemLabel: {
    marginTop: 7,
    fontSize: 12.5,
    fontWeight: '600',
    color: CRM_COLORS.textPrimary,
    textAlign: 'center',
  },
});
