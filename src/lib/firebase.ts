import { getApp, getApps, initializeApp } from 'firebase/app'
import {
  browserLocalPersistence,
  getAuth,
  setPersistence,
  type User,
} from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

// Firebase web configuration is a public client identifier, protected by
// Firebase Auth settings and authorized-domain restrictions.
const firebaseConfig = {
  apiKey: 'AIzaSyBcjbLnpdlzklpfEdoPFyu0n7BpscfrvYc',
  authDomain: 'hinkah-58756.firebaseapp.com',
  projectId: 'hinkah-58756',
  messagingSenderId: '699538728761',
  appId: '1:699538728761:web:56c233f4866850c6e8eae8',
}

const app = getApps().length ? getApp() : initializeApp(firebaseConfig)
export const firebaseAuth = getAuth(app)
/** Cloud Firestore: stores privacy-minimised UX telemetry, task metrics, feedback and SUS responses. */
export const firestore = getFirestore(app)
export const authPersistenceReady = setPersistence(firebaseAuth, browserLocalPersistence)

export function currentFirebaseUser(): User | null {
  return firebaseAuth.currentUser
}
