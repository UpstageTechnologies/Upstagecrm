import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { CRM_COLORS } from '../theme/crmTheme';
import { isValidPhone10, normalizePhone10 } from '../services/crmRepository';

interface AddCustomerModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (payload: {
    phone: string;
    name: string;
    gstin: string;
    creditLimit: number;
    notes: string;
  }) => Promise<void>;
}

export const AddCustomerModal: React.FC<AddCustomerModalProps> = ({
  visible,
  onClose,
  onSave,
}) => {
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [gstin, setGstin] = useState('');
  const [creditLimit, setCreditLimit] = useState('5000');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    if (!isValidPhone10(phone)) {
      Alert.alert('Invalid Phone', 'Please enter a valid 10-digit mobile number.');
      return;
    }
    try {
      setSaving(true);
      await onSave({
        phone: normalizePhone10(phone),
        name: name.trim() || 'Customer',
        gstin: gstin.trim().toUpperCase(),
        creditLimit: Number(creditLimit || 5000),
        notes: notes.trim(),
      });
      setPhone('');
      setName('');
      setGstin('');
      setCreditLimit('5000');
      setNotes('');
      onClose();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Unable to save customer.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Add POS Customer</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Icon name="close" size={20} color={CRM_COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.label}>Mobile Number (10 digits) *</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="e.g. 9876543210"
              placeholderTextColor={CRM_COLORS.textMuted}
              keyboardType="phone-pad"
              maxLength={13}
              style={styles.input}
            />

            <Text style={styles.label}>Customer Name *</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Karthik Rajan"
              placeholderTextColor={CRM_COLORS.textMuted}
              style={styles.input}
            />

            <Text style={styles.label}>Khata Credit Limit (₹)</Text>
            <TextInput
              value={creditLimit}
              onChangeText={setCreditLimit}
              placeholder="5000"
              placeholderTextColor={CRM_COLORS.textMuted}
              keyboardType="numeric"
              style={styles.input}
            />

            <Text style={styles.label}>GSTIN (Optional)</Text>
            <TextInput
              value={gstin}
              onChangeText={setGstin}
              placeholder="33AABCU9603R1ZM"
              placeholderTextColor={CRM_COLORS.textMuted}
              autoCapitalize="characters"
              style={styles.input}
            />

            <Text style={styles.label}>Notes</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Preferred items, delivery instructions..."
              placeholderTextColor={CRM_COLORS.textMuted}
              multiline
              style={[styles.input, { minHeight: 72, textAlignVertical: 'top' }]}
            />

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleSubmit}
              disabled={saving}
              style={styles.saveBtn}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Icon name="account-plus-outline" size={19} color="#FFFFFF" />
                  <Text style={styles.saveText}>Save to CRM Database</Text>
                </>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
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
    padding: 22,
    maxHeight: '88%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: CRM_COLORS.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: CRM_COLORS.textSecondary,
    marginTop: 12,
    marginBottom: 6,
  },
  input: {
    backgroundColor: CRM_COLORS.bg,
    borderWidth: 1,
    borderColor: CRM_COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14.5,
    color: CRM_COLORS.textPrimary,
  },
  saveBtn: {
    marginTop: 20,
    marginBottom: 12,
    backgroundColor: CRM_COLORS.purplePrimary,
    borderRadius: 16,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
