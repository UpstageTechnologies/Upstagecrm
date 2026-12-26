import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { CRM_COLORS, CRM_SHADOWS } from '../theme/crmTheme';
import {
  createDemoSession,
  sendCrmPasswordReset,
  signInCrmUser,
} from '../services/authService';
import { CrmSession } from '../types/crm';

const LOGO = require('../assets/logo.png');

interface LoginScreenProps {
  onSuccess: (session: CrmSession) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onSuccess }) => {
  const { width } = useWindowDimensions();
  const isTablet = width >= 700;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      const session = await signInCrmUser(email, password);
      onSuccess(session);
    } catch (e: any) {
      setError(e?.message || 'Sign in failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async () => {
    try {
      await sendCrmPasswordReset(email);
      Alert.alert(
        'Reset Email Sent',
        `Password reset instructions sent to ${email.trim()}.`
      );
    } catch (e: any) {
      Alert.alert('Reset Password', e?.message || 'Unable to send reset email.');
    }
  };

  const handleDemo = async () => {
    setLoading(true);
    try {
      const demo = await createDemoSession();
      onSuccess(demo);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={['#F5F3FF', '#F7F7FB', '#FFFFFF']}
        style={StyleSheet.absoluteFill}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            isTablet && { paddingHorizontal: 40, paddingVertical: 48 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.formShell, isTablet && styles.formShellTablet]}>
          {/* Logo & Brand */}
          <View style={[styles.brandBlock, isTablet && { marginBottom: 34 }]}>
            <View style={[styles.logoShadow, CRM_SHADOWS.card]}>
              <Image
                source={LOGO}
                style={[styles.logo, isTablet && { width: 96, height: 96, borderRadius: 26 }]}
              />
            </View>
            <Text style={[styles.appTitle, isTablet && { fontSize: 32, marginTop: 18 }]}>
              Upstage CRM
            </Text>
            <Text style={[styles.appSubtitle, isTablet && { fontSize: 15.5, marginTop: 6 }]}>
              Smart CRM, Khata & Analytics for Upstage POS
            </Text>
          </View>

          {/* Login Card */}
          <View style={[styles.card, CRM_SHADOWS.soft, isTablet && { padding: 32, borderRadius: 30 }]}>
            <View style={styles.dbPill}>
              <Icon name="database-check-outline" size={15} color={CRM_COLORS.purplePrimary} />
              <Text style={styles.dbPillText}>Connected to Upstage POS (scaner-billing)</Text>
            </View>

            {error && (
              <View style={styles.errorBox}>
                <Icon name="alert-circle-outline" size={18} color={CRM_COLORS.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <Text style={styles.label}>POS / Admin Email</Text>
            <View style={styles.inputWrap}>
              <Icon name="email-outline" size={19} color={CRM_COLORS.textSecondary} />
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="owner@yourshop.com"
                placeholderTextColor={CRM_COLORS.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />
            </View>

            <View style={styles.passHeader}>
              <Text style={styles.label}>Password</Text>
              <TouchableOpacity onPress={handleForgot}>
                <Text style={styles.forgotText}>Forgot?</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.inputWrap}>
              <Icon name="lock-outline" size={19} color={CRM_COLORS.textSecondary} />
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••••••"
                placeholderTextColor={CRM_COLORS.textMuted}
                secureTextEntry={!showPass}
                style={styles.input}
              />
              <TouchableOpacity onPress={() => setShowPass((p) => !p)}>
                <Icon
                  name={showPass ? 'eye-off-outline' : 'eye-outline'}
                  size={19}
                  color={CRM_COLORS.textSecondary}
                />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              activeOpacity={0.88}
              onPress={handleSignIn}
              disabled={loading}
              style={[styles.primaryBtnShadow, CRM_SHADOWS.fab]}
            >
              <View style={styles.primaryBtn}>
                <LinearGradient
                  colors={[CRM_COLORS.purpleLight, CRM_COLORS.purplePrimary]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.primaryBtnText}>Sign In to CRM</Text>
                    <Icon name="arrow-right" size={19} color="#FFFFFF" />
                  </>
                )}
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleDemo}
              disabled={loading}
              style={styles.demoBtn}
            >
              <Icon name="play-circle-outline" size={18} color={CRM_COLORS.purplePrimary} />
              <Text style={styles.demoBtnText}>Preview with Sample Store Data</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.footerText}>
            Supports Upstage POS Merchant Owners & Master Administrators
          </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: CRM_COLORS.bg,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 36,
  },
  formShell: {
    width: '100%',
    alignSelf: 'center',
  },
  formShellTablet: {
    maxWidth: 480,
  },
  brandBlock: {
    alignItems: 'center',
    marginBottom: 26,
  },
  logoShadow: {
    borderRadius: 24,
    padding: 2,
    backgroundColor: '#FFFFFF',
  },
  logo: {
    width: 82,
    height: 82,
    borderRadius: 22,
  },
  appTitle: {
    marginTop: 14,
    fontSize: 26,
    fontWeight: '800',
    color: CRM_COLORS.textPrimary,
    letterSpacing: -0.5,
  },
  appSubtitle: {
    marginTop: 4,
    fontSize: 13.5,
    color: CRM_COLORS.textSecondary,
    textAlign: 'center',
  },
  card: {
    backgroundColor: CRM_COLORS.surface,
    borderRadius: 26,
    padding: 22,
    borderWidth: 1,
    borderColor: CRM_COLORS.borderSoft,
  },
  dbPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: CRM_COLORS.purpleTintSoft,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 14,
  },
  dbPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: CRM_COLORS.purplePrimary,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: CRM_COLORS.dangerBg,
    borderRadius: 12,
    padding: 11,
    marginBottom: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    color: CRM_COLORS.danger,
    fontWeight: '600',
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: CRM_COLORS.textSecondary,
    marginTop: 10,
    marginBottom: 6,
  },
  passHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  forgotText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: CRM_COLORS.purplePrimary,
    marginTop: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CRM_COLORS.bg,
    borderWidth: 1,
    borderColor: CRM_COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 13,
    gap: 10,
  },
  input: {
    flex: 1,
    paddingVertical: 13,
    fontSize: 14.5,
    color: CRM_COLORS.textPrimary,
  },
  primaryBtnShadow: {
    marginTop: 20,
    borderRadius: 16,
  },
  primaryBtn: {
    borderRadius: 16,
    minHeight: 54,
    paddingVertical: 15,
    paddingHorizontal: 18,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '800',
  },
  demoBtn: {
    marginTop: 12,
    borderRadius: 14,
    paddingVertical: 13,
    backgroundColor: CRM_COLORS.purpleTintSoft,
    borderWidth: 1,
    borderColor: CRM_COLORS.purpleTint,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  demoBtnText: {
    color: CRM_COLORS.purplePrimary,
    fontSize: 13.5,
    fontWeight: '700',
  },
  footerText: {
    marginTop: 22,
    textAlign: 'center',
    fontSize: 12,
    color: CRM_COLORS.textMuted,
  },
});
