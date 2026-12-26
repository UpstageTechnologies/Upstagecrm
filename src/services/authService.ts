import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, adminAuth, db } from './firebaseConfig';
import { CrmSession } from '../types/crm';

const SESSION_KEY = 'UPSTAGE_CRM_SESSION_V1';

const ADMIN_WHITELIST = new Set([
  'admin@upstage.com',
  'admin@upstagekadai.com',
  'upstagepos@gmail.com',
]);

export function mapFirebaseAuthError(code?: string, fallback?: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your Upstage POS / CRM credentials.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a few minutes and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Please verify your internet connection.';
    default:
      return fallback || 'Authentication failed. Please try again.';
  }
}

export async function saveCrmSession(session: CrmSession): Promise<void> {
  try {
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch (e) {
    console.warn('saveCrmSession error:', e);
  }
}

export async function getSavedCrmSession(): Promise<CrmSession | null> {
  try {
    const raw = await AsyncStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as CrmSession) : null;
  } catch {
    return null;
  }
}

export async function clearCrmSession(): Promise<void> {
  try {
    await AsyncStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export async function signInCrmUser(emailInput: string, password: string): Promise<CrmSession> {
  const email = emailInput.trim();
  if (!email || !password) {
    throw new Error('Please enter both email and password.');
  }

  // 1. Authenticate against primary Upstage POS Firebase project (scaner-billing)
  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    const uid = cred.user.uid;
    const snap = await getDoc(doc(db, 'users', uid));

    if (snap.exists()) {
      const data = snap.data() || {};
      const role = String(data.role || 'seller').toLowerCase();
      const isMaster =
        role === 'master' ||
        role === 'admin' ||
        data.isAdmin === true ||
        ADMIN_WHITELIST.has(email.toLowerCase());

      const shopName =
        data.local_shopName ||
        data.shopName ||
        data.global_shopName ||
        data.storeName ||
        'Upstage POS Store';

      const session: CrmSession = {
        uid,
        email: cred.user.email || email,
        displayName: data.ownerName || data.name || cred.user.displayName || shopName,
        role: isMaster ? 'master' : 'seller',
        mode: isMaster ? 'master' : 'shop',
        shopName,
        authSource: 'scaner-billing',
      };
      await saveCrmSession(session);
      return session;
    }

    // Authenticated in scaner-billing without user doc -> allow if whitelisted admin
    if (ADMIN_WHITELIST.has(email.toLowerCase())) {
      const session: CrmSession = {
        uid,
        email: cred.user.email || email,
        displayName: cred.user.displayName || 'CRM Administrator',
        role: 'admin',
        mode: 'master',
        shopName: 'Upstage POS Ecosystem',
        authSource: 'scaner-billing',
      };
      await saveCrmSession(session);
      return session;
    }

    await firebaseSignOut(auth);
    throw new Error('Store profile not found in Upstage POS database.');
  } catch (primaryErr: any) {
    const code = primaryErr?.code;
    const canTryAdminFallback =
      code === 'auth/user-not-found' ||
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password';

    if (!canTryAdminFallback) {
      throw new Error(mapFirebaseAuthError(code, primaryErr?.message));
    }

    // 2. Fallback: Authenticate against dedicated CRM Admin Firebase project (login-form-9111e)
    try {
      const adminCred = await signInWithEmailAndPassword(adminAuth, email, password);
      const tokenResult = await adminCred.user.getIdTokenResult(true);
      if (tokenResult.claims.disabled === true || tokenResult.claims.admin === false) {
        await firebaseSignOut(adminAuth);
        throw new Error('This account does not have CRM administrator permissions.');
      }

      const session: CrmSession = {
        uid: adminCred.user.uid,
        email: adminCred.user.email || email,
        displayName:
          adminCred.user.displayName || email.split('@')[0] || 'CRM Administrator',
        role: 'admin',
        mode: 'master',
        shopName: 'Upstage POS Ecosystem',
        authSource: 'login-form',
      };
      await saveCrmSession(session);
      return session;
    } catch (adminErr: any) {
      throw new Error(mapFirebaseAuthError(adminErr?.code || code, adminErr?.message));
    }
  }
}

export async function createDemoSession(): Promise<CrmSession> {
  const session: CrmSession = {
    uid: 'demo-shop-upstage',
    email: 'owner@upstagekadai.com',
    displayName: 'Karthik Rajan',
    role: 'demo',
    mode: 'demo',
    shopName: 'Upstage Super Mart',
    authSource: 'demo',
  };
  await saveCrmSession(session);
  return session;
}

export async function sendCrmPasswordReset(emailInput: string): Promise<void> {
  const email = emailInput.trim();
  if (!email) {
    throw new Error('Enter your email address first to reset password.');
  }
  await sendPasswordResetEmail(auth, email);
}

export async function signOutCrmUser(): Promise<void> {
  await Promise.allSettled([firebaseSignOut(auth), firebaseSignOut(adminAuth)]);
  await clearCrmSession();
}
