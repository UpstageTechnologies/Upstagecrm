import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {
  CustomerLedgerEntry,
  CustomerRecord,
  OrderRecord,
  SaleTransaction,
} from '../types/crm';
import { CRM_COLORS } from '../theme/crmTheme';
import {
  fetchCustomerLedger,
  formatDateShort,
  formatINR,
  getAvatarColor,
  getInitials,
  normalizePhone10,
  openWhatsAppReminder,
} from '../services/crmRepository';
import { DEMO_LEDGER } from '../data/demoData';

const AVAILABLE_TAGS = ['VIP', 'Regular', 'Wholesale', 'Credit'];

interface Customer360ModalProps {
  customer: CustomerRecord | null;
  shopId: string;
  shopName: string;
  shopUpiId?: string;
  isDemo?: boolean;
  sales: SaleTransaction[];
  orders: OrderRecord[];
  onClose: () => void;
  onRecordPayment: (payload: {
    phone: string;
    amount: number;
    paymentMode: string;
    note: string;
  }) => Promise<void>;
  onAdjustPoints: (payload: {
    phone: string;
    deltaPoints: number;
    reason: string;
  }) => Promise<void>;
  onUpdateMeta: (
    phone: string,
    updates: { name: string; creditLimit: number; gstin: string; notes: string; tags: string[] }
  ) => Promise<void>;
}

export const Customer360Modal: React.FC<Customer360ModalProps> = ({
  customer,
  shopId,
  shopName,
  shopUpiId,
  isDemo,
  sales,
  orders,
  onClose,
  onRecordPayment,
  onAdjustPoints,
  onUpdateMeta,
}) => {
  const [tab, setTab] = useState<'pos' | 'online' | 'ledger'>('pos');
  const [ledger, setLedger] = useState<CustomerLedgerEntry[]>([]);
  const [loadingLedger, setLoadingLedger] = useState(false);

  // Payment modal
  const [payOpen, setPayOpen] = useState(false);
  const [payAmt, setPayAmt] = useState('');
  const [payMode, setPayMode] = useState('CASH');
  const [payNote, setPayNote] = useState('');
  const [savingPay, setSavingPay] = useState(false);

  // Loyalty modal
  const [ptsOpen, setPtsOpen] = useState(false);
  const [ptsDelta, setPtsDelta] = useState('');
  const [ptsReason, setPtsReason] = useState('');
  const [savingPts, setSavingPts] = useState(false);

  // Edit Meta modal
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editLimit, setEditLimit] = useState('');
  const [editGstin, setEditGstin] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editTags, setEditTags] = useState<string[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    if (!customer) return;
    let mounted = true;
    const load = async () => {
      if (isDemo) {
        setLedger(DEMO_LEDGER[customer.phone] || []);
        return;
      }
      setLoadingLedger(true);
      try {
        const items = await fetchCustomerLedger(shopId, customer.phone);
        if (mounted) setLedger(items);
      } catch {
        if (mounted) setLedger([]);
      } finally {
        if (mounted) setLoadingLedger(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [customer, shopId, isDemo, customer?.creditBalance, customer?.loyaltyPoints]);

  const customerBills = useMemo(() => {
    if (!customer) return [];
    const target = normalizePhone10(customer.phone);
    return sales.filter((s) => normalizePhone10(s.customerPhone) === target);
  }, [sales, customer]);

  const customerOrders = useMemo(() => {
    if (!customer) return [];
    const target = normalizePhone10(customer.phone);
    return orders.filter((o) => normalizePhone10(o.customerPhone) === target);
  }, [orders, customer]);

  if (!customer) return null;

  const palette = getAvatarColor(customer.phone || customer.name);

  const handleOpenEdit = () => {
    setEditName(customer.name || '');
    setEditLimit(String(customer.creditLimit ?? 5000));
    setEditGstin(customer.gstin || '');
    setEditNotes(customer.notes || '');
    setEditTags(Array.isArray(customer.tags) ? [...customer.tags] : []);
    setEditOpen(true);
  };

  const toggleTag = (tag: string) => {
    setEditTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const handleWhatsApp = async () => {
    try {
      await openWhatsAppReminder({
        phone: customer.phone,
        customerName: customer.name,
        shopName,
        creditBalance: customer.creditBalance,
        upiId: shopUpiId,
      });
    } catch (e: any) {
      Alert.alert('WhatsApp Error', e?.message || 'Unable to open WhatsApp.');
    }
  };

  return (
    <Modal visible={Boolean(customer)} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.topRow}>
            <View style={[styles.avatar, { backgroundColor: palette.bg }]}>
              <Text style={[styles.avatarText, { color: palette.text }]}>
                {getInitials(customer.name)}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>
                {customer.name}
              </Text>
              <Text style={styles.phone}>+91 {customer.phone}</Text>
              {customer.tags?.length > 0 && (
                <View style={styles.tagsRow}>
                  {customer.tags.map((t) => (
                    <View key={t} style={styles.tagPill}>
                      <Text style={styles.tagText}>{t}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Icon name="close" size={20} color={CRM_COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Quick Contact Actions */}
          <View style={styles.actionBar}>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: CRM_COLORS.infoBg }]}
              onPress={() => Linking.openURL(`tel:+91${customer.phone}`)}
            >
              <Icon name="phone" size={16} color={CRM_COLORS.info} />
              <Text style={[styles.actionText, { color: CRM_COLORS.info }]}>Call</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: CRM_COLORS.successBg }]}
              onPress={handleWhatsApp}
            >
              <Icon name="whatsapp" size={17} color={CRM_COLORS.success} />
              <Text style={[styles.actionText, { color: CRM_COLORS.success }]}>WhatsApp</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: CRM_COLORS.purpleTintSoft }]}
              onPress={handleOpenEdit}
            >
              <Icon name="pencil-outline" size={16} color={CRM_COLORS.purplePrimary} />
              <Text style={[styles.actionText, { color: CRM_COLORS.purplePrimary }]}>Edit</Text>
            </TouchableOpacity>
          </View>

          {/* 3 Metric Cards */}
          <View style={styles.metricsRow}>
            <View style={styles.metricCard}>
              <Text style={styles.metricLabel}>Total Spent</Text>
              <Text style={styles.metricVal}>{formatINR(customer.totalSpent, false)}</Text>
              <Text style={styles.metricSub}>{customer.totalOrders} orders</Text>
            </View>

            <View style={styles.metricCard}>
              <Text style={styles.metricLabel}>Khata Due</Text>
              <Text
                style={[
                  styles.metricVal,
                  { color: customer.creditBalance > 0 ? CRM_COLORS.danger : CRM_COLORS.success },
                ]}
              >
                {formatINR(customer.creditBalance, false)}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setPayAmt(customer.creditBalance > 0 ? String(customer.creditBalance) : '');
                  setPayOpen(true);
                }}
              >
                <Text style={styles.metricAction}>+ Collect</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.metricCard}>
              <Text style={styles.metricLabel}>Loyalty Pts</Text>
              <Text style={[styles.metricVal, { color: CRM_COLORS.purplePrimary }]}>
                {customer.loyaltyPoints}
              </Text>
              <TouchableOpacity onPress={() => setPtsOpen(true)}>
                <Text style={styles.metricAction}>± Adjust</Text>
              </TouchableOpacity>
            </View>
          </View>

          {customer.notes ? (
            <View style={styles.noteBanner}>
              <Icon name="note-text-outline" size={15} color={CRM_COLORS.textSecondary} />
              <Text style={styles.noteText} numberOfLines={2}>
                {customer.notes}
              </Text>
            </View>
          ) : null}

          {/* Sub-Tabs */}
          <View style={styles.segRow}>
            {(
              [
                { id: 'pos', label: `POS Bills (${customerBills.length})` },
                { id: 'online', label: `Orders (${customerOrders.length})` },
                { id: 'ledger', label: `Khata Ledger (${ledger.length})` },
              ] as const
            ).map((t) => {
              const active = tab === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  onPress={() => setTab(t.id)}
                  style={[styles.segBtn, active && styles.segBtnActive]}
                >
                  <Text style={[styles.segText, active && styles.segTextActive]}>{t.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <ScrollView style={styles.listScroll} showsVerticalScrollIndicator={false}>
            {tab === 'pos' &&
              (customerBills.length === 0 ? (
                <Text style={styles.emptyList}>No POS bills found for this customer.</Text>
              ) : (
                customerBills.map((b) => (
                  <View key={b.id} style={styles.itemCard}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>Bill #{b.billNo}</Text>
                      <Text style={styles.itemSub}>
                        {b.billDate || formatDateShort(b.createdAt)} • {b.paymentMode}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.itemAmt,
                        { color: b.paymentMode === 'CREDIT' ? CRM_COLORS.danger : CRM_COLORS.success },
                      ]}
                    >
                      {formatINR(b.total)}
                    </Text>
                  </View>
                ))
              ))}

            {tab === 'online' &&
              (customerOrders.length === 0 ? (
                <Text style={styles.emptyList}>No online/store orders for this customer.</Text>
              ) : (
                customerOrders.map((o) => (
                  <View key={o.id} style={styles.itemCard}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>Order #{o.orderId}</Text>
                      <Text style={styles.itemSub}>
                        {formatDateShort(o.createdAt)} • {o.status}
                      </Text>
                    </View>
                    <Text style={styles.itemAmt}>{formatINR(o.total)}</Text>
                  </View>
                ))
              ))}

            {tab === 'ledger' &&
              (loadingLedger ? (
                <ActivityIndicator color={CRM_COLORS.purplePrimary} style={{ marginTop: 24 }} />
              ) : ledger.length === 0 ? (
                <Text style={styles.emptyList}>No Khata or loyalty ledger entries yet.</Text>
              ) : (
                ledger.map((entry) => {
                  const isPayment = entry.type === 'payment_received';
                  const isPoints = entry.type.includes('loyalty') || entry.type === 'manual_adjust';
                  return (
                    <View key={entry.id} style={styles.itemCard}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemTitle}>{entry.note || entry.type}</Text>
                        <Text style={styles.itemSub}>
                          {formatDateShort(entry.createdAt)} • {entry.staffName || 'Owner'}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.itemAmt,
                          {
                            color: isPoints
                              ? CRM_COLORS.purplePrimary
                              : isPayment
                              ? CRM_COLORS.success
                              : CRM_COLORS.danger,
                          },
                        ]}
                      >
                        {isPoints
                          ? `${(entry.points || 0) >= 0 ? '+' : ''}${entry.points || 0} pts`
                          : `${isPayment ? '+' : '-'}${formatINR(entry.amount || 0)}`}
                      </Text>
                    </View>
                  );
                })
              ))}
          </ScrollView>
        </View>
      </View>

      {/* Collect Payment Sub-Modal */}
      <Modal visible={payOpen} transparent animationType="fade">
        <View style={styles.subOverlay}>
          <View style={styles.subCard}>
            <Text style={styles.subTitle}>Record Khata Payment</Text>
            <Text style={styles.subHint}>
              Current Due: {formatINR(customer.creditBalance)}
            </Text>
            <TextInput
              value={payAmt}
              onChangeText={setPayAmt}
              placeholder="Amount received (₹)"
              keyboardType="numeric"
              style={styles.subInput}
            />
            <View style={styles.modeRow}>
              {['CASH', 'UPI', 'CARD'].map((m) => (
                <TouchableOpacity
                  key={m}
                  onPress={() => setPayMode(m)}
                  style={[styles.modeChip, payMode === m && styles.modeChipActive]}
                >
                  <Text style={[styles.modeText, payMode === m && styles.modeTextActive]}>{m}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              value={payNote}
              onChangeText={setPayNote}
              placeholder="Note (optional)"
              style={styles.subInput}
            />
            <View style={styles.subBtns}>
              <TouchableOpacity onPress={() => setPayOpen(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={savingPay}
                onPress={async () => {
                  try {
                    setSavingPay(true);
                    await onRecordPayment({
                      phone: customer.phone,
                      amount: Number(payAmt),
                      paymentMode: payMode,
                      note: payNote,
                    });
                    setPayOpen(false);
                    setPayNote('');
                  } catch (e: any) {
                    Alert.alert('Payment Error', e?.message || 'Failed to record payment.');
                  } finally {
                    setSavingPay(false);
                  }
                }}
                style={styles.confirmBtn}
              >
                {savingPay ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.confirmText}>Save Payment</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Adjust Points Sub-Modal */}
      <Modal visible={ptsOpen} transparent animationType="fade">
        <View style={styles.subOverlay}>
          <View style={styles.subCard}>
            <Text style={styles.subTitle}>Adjust Loyalty Points</Text>
            <Text style={styles.subHint}>
              Use positive (e.g. 50) to add or negative (e.g. -20) to deduct.
            </Text>
            <TextInput
              value={ptsDelta}
              onChangeText={setPtsDelta}
              placeholder="Points delta (e.g. 50 or -20)"
              keyboardType="numbers-and-punctuation"
              style={styles.subInput}
            />
            <TextInput
              value={ptsReason}
              onChangeText={setPtsReason}
              placeholder="Reason (e.g. Festival bonus)"
              style={styles.subInput}
            />
            <View style={styles.subBtns}>
              <TouchableOpacity onPress={() => setPtsOpen(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={savingPts}
                onPress={async () => {
                  try {
                    setSavingPts(true);
                    await onAdjustPoints({
                      phone: customer.phone,
                      deltaPoints: Number(ptsDelta),
                      reason: ptsReason,
                    });
                    setPtsOpen(false);
                    setPtsDelta('');
                    setPtsReason('');
                  } catch (e: any) {
                    Alert.alert('Points Error', e?.message || 'Unable to adjust points.');
                  } finally {
                    setSavingPts(false);
                  }
                }}
                style={styles.confirmBtn}
              >
                {savingPts ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.confirmText}>Update Points</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Meta Sub-Modal */}
      <Modal visible={editOpen} transparent animationType="fade">
        <View style={styles.subOverlay}>
          <View style={styles.subCard}>
            <Text style={styles.subTitle}>Edit Customer Details</Text>
            <TextInput
              value={editName}
              onChangeText={setEditName}
              placeholder="Name"
              style={styles.subInput}
            />
            <TextInput
              value={editLimit}
              onChangeText={setEditLimit}
              placeholder="Khata Credit Limit"
              keyboardType="numeric"
              style={styles.subInput}
            />
            <TextInput
              value={editGstin}
              onChangeText={setEditGstin}
              placeholder="GSTIN"
              autoCapitalize="characters"
              style={styles.subInput}
            />
            <TextInput
              value={editNotes}
              onChangeText={setEditNotes}
              placeholder="Notes"
              style={styles.subInput}
            />
            <View style={styles.modeRow}>
              {AVAILABLE_TAGS.map((t) => {
                const selected = editTags.includes(t);
                return (
                  <TouchableOpacity
                    key={t}
                    onPress={() => toggleTag(t)}
                    style={[styles.modeChip, selected && styles.modeChipActive]}
                  >
                    <Text style={[styles.modeText, selected && styles.modeTextActive]}>{t}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={styles.subBtns}>
              <TouchableOpacity onPress={() => setEditOpen(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={savingEdit}
                onPress={async () => {
                  try {
                    setSavingEdit(true);
                    await onUpdateMeta(customer.phone, {
                      name: editName,
                      creditLimit: Number(editLimit || 0),
                      gstin: editGstin,
                      notes: editNotes,
                      tags: editTags,
                    });
                    setEditOpen(false);
                  } catch (e: any) {
                    Alert.alert('Update Error', e?.message || 'Unable to update customer.');
                  } finally {
                    setSavingEdit(false);
                  }
                }}
                style={styles.confirmBtn}
              >
                {savingEdit ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.confirmText}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: CRM_COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    maxHeight: '90%',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '800',
  },
  name: {
    fontSize: 18,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
  },
  phone: {
    fontSize: 13,
    color: CRM_COLORS.textSecondary,
    marginTop: 2,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  tagPill: {
    backgroundColor: CRM_COLORS.purpleTint,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
  },
  tagText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: CRM_COLORS.purplePrimary,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: CRM_COLORS.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBar: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  metricCard: {
    flex: 1,
    backgroundColor: CRM_COLORS.bg,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: CRM_COLORS.borderSoft,
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: CRM_COLORS.textSecondary,
  },
  metricVal: {
    fontSize: 16,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
    marginTop: 4,
  },
  metricSub: {
    fontSize: 11,
    color: CRM_COLORS.textMuted,
    marginTop: 2,
  },
  metricAction: {
    fontSize: 12,
    fontWeight: '700',
    color: CRM_COLORS.purplePrimary,
    marginTop: 4,
  },
  noteBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: CRM_COLORS.purpleTintSoft,
    borderRadius: 12,
    padding: 10,
    marginTop: 12,
  },
  noteText: {
    flex: 1,
    fontSize: 12.5,
    color: CRM_COLORS.textSecondary,
  },
  segRow: {
    flexDirection: 'row',
    backgroundColor: CRM_COLORS.surfaceSoft,
    borderRadius: 14,
    padding: 4,
    marginTop: 14,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  segBtnActive: {
    backgroundColor: CRM_COLORS.surface,
  },
  segText: {
    fontSize: 12,
    fontWeight: '600',
    color: CRM_COLORS.textSecondary,
  },
  segTextActive: {
    color: CRM_COLORS.purplePrimary,
    fontWeight: '700',
  },
  listScroll: {
    marginTop: 12,
    maxHeight: 260,
  },
  emptyList: {
    textAlign: 'center',
    color: CRM_COLORS.textMuted,
    fontSize: 13,
    paddingVertical: 24,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CRM_COLORS.bg,
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    gap: 10,
  },
  itemTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: CRM_COLORS.textPrimary,
  },
  itemSub: {
    fontSize: 11.5,
    color: CRM_COLORS.textSecondary,
    marginTop: 2,
  },
  itemAmt: {
    fontSize: 14,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
  },
  subOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  subCard: {
    backgroundColor: CRM_COLORS.surface,
    borderRadius: 22,
    padding: 20,
  },
  subTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
  },
  subHint: {
    fontSize: 12.5,
    color: CRM_COLORS.textSecondary,
    marginTop: 4,
    marginBottom: 10,
  },
  subInput: {
    backgroundColor: CRM_COLORS.bg,
    borderWidth: 1,
    borderColor: CRM_COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: CRM_COLORS.textPrimary,
    marginTop: 8,
  },
  modeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  modeChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: CRM_COLORS.surfaceSoft,
  },
  modeChipActive: {
    backgroundColor: CRM_COLORS.purplePrimary,
  },
  modeText: {
    fontSize: 12,
    fontWeight: '700',
    color: CRM_COLORS.textSecondary,
  },
  modeTextActive: {
    color: '#FFFFFF',
  },
  subBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: CRM_COLORS.surfaceSoft,
    alignItems: 'center',
  },
  cancelText: {
    fontWeight: '700',
    color: CRM_COLORS.textSecondary,
  },
  confirmBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: CRM_COLORS.purplePrimary,
    alignItems: 'center',
  },
  confirmText: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
