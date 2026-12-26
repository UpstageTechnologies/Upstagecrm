import React, { useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { CustomerRecord } from '../types/crm';
import { CRM_COLORS } from '../theme/crmTheme';
import { formatINR, isValidPhone10, normalizePhone10 } from '../services/crmRepository';

interface QuickActionHubModalProps {
  visible: boolean;
  onClose: () => void;
  customers: CustomerRecord[];
  onSelectCustomer: (customer: CustomerRecord) => void;
  onCreateNewWithPhone: (phone: string) => void;
  onNavigateOrders: () => void;
  onNavigateInventory: () => void;
}

export const QuickActionHubModal: React.FC<QuickActionHubModalProps> = ({
  visible,
  onClose,
  customers,
  onSelectCustomer,
  onCreateNewWithPhone,
  onNavigateOrders,
  onNavigateInventory,
}) => {
  const [lookup, setLookup] = useState('');

  const cleaned = lookup.trim().toLowerCase();
  const matches = cleaned
    ? customers
        .filter(
          (c) =>
            c.name.toLowerCase().includes(cleaned) ||
            c.phone.includes(normalizePhone10(cleaned) || cleaned)
        )
        .slice(0, 4)
    : customers.filter((c) => c.creditBalance > 0).slice(0, 3);

  const phoneDigits = normalizePhone10(lookup);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity activeOpacity={1} onPress={onClose} style={styles.overlay}>
        <TouchableOpacity activeOpacity={1} style={styles.card}>
          <View style={styles.header}>
            <View style={styles.iconPill}>
              <Icon name="line-scan" size={20} color={CRM_COLORS.purplePrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Quick CRM Action</Text>
              <Text style={styles.subtitle}>Instant customer lookup, Khata & shortcuts</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Icon name="close" size={18} color={CRM_COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.searchRow}>
            <Icon name="magnify" size={19} color={CRM_COLORS.textSecondary} />
            <TextInput
              value={lookup}
              onChangeText={setLookup}
              placeholder="Search phone or customer name..."
              placeholderTextColor={CRM_COLORS.textMuted}
              style={styles.searchInput}
            />
          </View>

          <Text style={styles.listLabel}>
            {cleaned ? 'Matching Customers' : 'Priority Khata Dues'}
          </Text>

          {matches.length === 0 ? (
            <View style={styles.emptyLookup}>
              <Text style={styles.emptyLookupText}>No matching customer found.</Text>
              {isValidPhone10(phoneDigits) && (
                <TouchableOpacity
                  style={styles.createQuickBtn}
                  onPress={() => {
                    onClose();
                    onCreateNewWithPhone(phoneDigits);
                  }}
                >
                  <Icon name="account-plus" size={16} color="#FFFFFF" />
                  <Text style={styles.createQuickText}>Add +91 {phoneDigits}</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            matches.map((c) => (
              <TouchableOpacity
                key={c.id}
                style={styles.matchRow}
                onPress={() => {
                  onClose();
                  onSelectCustomer(c);
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.matchName}>{c.name}</Text>
                  <Text style={styles.matchPhone}>+91 {c.phone} • {c.loyaltyPoints} pts</Text>
                </View>
                <Text
                  style={[
                    styles.matchDue,
                    { color: c.creditBalance > 0 ? CRM_COLORS.danger : CRM_COLORS.success },
                  ]}
                >
                  {c.creditBalance > 0 ? `Due ${formatINR(c.creditBalance, false)}` : 'Clear'}
                </Text>
                <Icon name="chevron-right" size={18} color={CRM_COLORS.textMuted} />
              </TouchableOpacity>
            ))
          )}

          <View style={styles.quickGrid}>
            <TouchableOpacity
              style={styles.quickTile}
              onPress={() => {
                onClose();
                onCreateNewWithPhone(phoneDigits);
              }}
            >
              <Icon name="account-plus-outline" size={22} color={CRM_COLORS.purplePrimary} />
              <Text style={styles.quickTileText}>New Customer</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickTile}
              onPress={() => {
                onClose();
                onNavigateOrders();
              }}
            >
              <Icon name="shopping-outline" size={22} color={CRM_COLORS.purplePrimary} />
              <Text style={styles.quickTileText}>Orders Queue</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickTile}
              onPress={() => {
                onClose();
                onNavigateInventory();
              }}
            >
              <Icon name="package-variant" size={22} color={CRM_COLORS.purplePrimary} />
              <Text style={styles.quickTileText}>Low Stock</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: CRM_COLORS.surface,
    borderRadius: 26,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  iconPill: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: CRM_COLORS.purpleTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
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
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CRM_COLORS.bg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: CRM_COLORS.border,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 14,
    color: CRM_COLORS.textPrimary,
  },
  listLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: CRM_COLORS.textSecondary,
    marginTop: 14,
    marginBottom: 8,
  },
  matchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CRM_COLORS.bg,
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    gap: 8,
  },
  matchName: {
    fontSize: 14,
    fontWeight: '700',
    color: CRM_COLORS.textPrimary,
  },
  matchPhone: {
    fontSize: 11.5,
    color: CRM_COLORS.textSecondary,
    marginTop: 2,
  },
  matchDue: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  emptyLookup: {
    padding: 14,
    alignItems: 'center',
    gap: 10,
  },
  emptyLookupText: {
    fontSize: 13,
    color: CRM_COLORS.textSecondary,
  },
  createQuickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: CRM_COLORS.purplePrimary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  createQuickText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  quickGrid: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  quickTile: {
    flex: 1,
    backgroundColor: CRM_COLORS.purpleTintSoft,
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 6,
  },
  quickTileText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: CRM_COLORS.purpleDark,
  },
});
