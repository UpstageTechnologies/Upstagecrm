import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  initializeAuth,
  getAuth,
  Auth,
  // @ts-ignore - exported by firebase/auth react-native bundle
  getReactNativePersistence,
} from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getFirestore } from 'firebase/firestore';

/**
 * Primary Production Firebase Project: scaner-billing
 * Shared directly with Upstage POS (Upstagekadai).
 */
export const primaryFirebaseConfig = {
  apiKey: 'AIzaSyCa0MF38J0Zyjjn26mhFEqifzHKOM2r3lI',
  authDomain: 'scaner-billing.firebaseapp.com',
  projectId: 'scaner-billing',
  storageBucket: 'scaner-billing.firebasestorage.app',
  messagingSenderId: '207862672282',
  appId: '1:207862672282:web:a1465f24b5c14e3a1ae823',
};

/**
 * Secondary Dedicated CRM Admin Auth Project: login-form-9111e
 * Used by UpstageHandel CRM admin accounts.
 */
const adminAuthFirebaseConfig = {
  apiKey: 'AIzaSyAti6Ii3hG3BocKflo0FjyHK7AcaQtodHI',
  authDomain: 'login-form-9111e.firebaseapp.com',
  projectId: 'login-form-9111e',
  storageBucket: 'login-form-9111e.firebasestorage.app',
  messagingSenderId: '803303155404',
  appId: '1:803303155404:web:c7e33c0116001772b04469',
};

export const app: FirebaseApp =
  getApps().some((a) => a.name === '[DEFAULT]') ? getApp() : initializeApp(primaryFirebaseConfig);

const initRnAuth = (firebaseApp: FirebaseApp): Auth => {
  try {
    return initializeAuth(firebaseApp, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch {
    return getAuth(firebaseApp);
  }
};

export const auth: Auth = initRnAuth(app);
export const db = getFirestore(app);

const ADMIN_APP_NAME = 'login-form-9111e-auth';
export const adminApp: FirebaseApp =
  getApps().find((a) => a.name === ADMIN_APP_NAME) ||
  initializeApp(adminAuthFirebaseConfig, ADMIN_APP_NAME);

export const adminAuth: Auth = initRnAuth(adminApp);
