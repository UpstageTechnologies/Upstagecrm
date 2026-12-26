import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { SaleTransaction } from '../types/crm';
import { CRM_COLORS } from '../theme/crmTheme';
import { formatDateShort, formatINR, getAvatarColor, getInitials } from '../services/crmRepository';

interface LatestTransactionsRowProps {
  sales: SaleTransaction[];
  onSelectSale: (sale: SaleTransaction) => void;
  onSeeMore: () => void;
}

export const LatestTransactionsRow: React.FC<LatestTransactionsRowProps> = ({
  sales,
  onSelectSale,
  onSeeMore,
}) => {
  const recent = sales.slice(0, 10);

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Latest Transactions</Text>
        <TouchableOpacity onPress={onSeeMore} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={styles.seeMore}>See more</Text>
        </TouchableOpacity>
      </View>

      {recent.length === 0 ? (
        <View style={styles.emptyBox}>
          <Icon name="receipt-text-outline" size={24} color={CRM_COLORS.textMuted} />
          <Text style={styles.emptyText}>No POS bills recorded yet</Text>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.cardsRow}
        >
          {recent.map((sale) => {
            const label = sale.customerName || `Bill #${sale.billNo}`;
            const palette = getAvatarColor(label);
            const isCredit = sale.paymentMode === 'CREDIT';
            const amountPrefix = isCredit ? '-' : '+';
            const amountColor = isCredit ? CRM_COLORS.danger : CRM_COLORS.success;

            return (
              <TouchableOpacity
                key={sale.id}
                activeOpacity={0.85}
                onPress={() => onSelectSale(sale)}
                style={styles.txCard}
              >
                <View style={[styles.txAvatar, { backgroundColor: palette.bg }]}>
                  <Text style={[styles.txInitials, { color: palette.text }]}>
                    {getInitials(label)}
                  </Text>
                </View>

                <Text style={styles.txName} numberOfLines={1}>
                  {label}
                </Text>
                <Text style={styles.txDate} numberOfLines={1}>
                  {sale.billDate || formatDateShort(sale.createdAt)}
                </Text>

                <Text style={[styles.txAmount, { color: amountColor }]} numberOfLines={1}>
                  {amountPrefix}
                  {formatINR(sale.total)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    marginTop: 24,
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
  cardsRow: {
    gap: 12,
    paddingRight: 8,
  },
  txCard: {
    width: 144,
    backgroundColor: CRM_COLORS.surfaceSoft,
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8E8F0',
  },
  txAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  txInitials: {
    fontSize: 15,
    fontWeight: '800',
  },
  txName: {
    fontSize: 14,
    fontWeight: '700',
    color: CRM_COLORS.textPrimary,
    textAlign: 'center',
  },
  txDate: {
    marginTop: 3,
    fontSize: 11.5,
    color: CRM_COLORS.textSecondary,
    textAlign: 'center',
  },
  txAmount: {
    marginTop: 10,
    fontSize: 13.5,
    fontWeight: '800',
  },
  emptyBox: {
    backgroundColor: CRM_COLORS.surface,
    borderRadius: 18,
    padding: 22,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: CRM_COLORS.borderSoft,
  },
  emptyText: {
    fontSize: 13,
    color: CRM_COLORS.textSecondary,
    fontWeight: '500',
  },
});
