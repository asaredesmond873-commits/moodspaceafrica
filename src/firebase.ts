import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';
import firebaseMetadata from '../firebase-applet-config.json';

const firebaseApiKey = String(import.meta.env.VITE_FIREBASE_API_KEY ?? '').trim();
const firebaseDatabaseId = String(
  import.meta.env.VITE_FIREBASE_DATABASE_ID || firebaseMetadata.firestoreDatabaseId || ''
).trim();

const firebaseConfig = {
  apiKey: firebaseApiKey,
  authDomain: String(
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || firebaseMetadata.authDomain || ''
  ).trim(),
  projectId: String(
    import.meta.env.VITE_FIREBASE_PROJECT_ID || firebaseMetadata.projectId || ''
  ).trim(),
  storageBucket: String(
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || firebaseMetadata.storageBucket || ''
  ).trim(),
  messagingSenderId: String(
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseMetadata.messagingSenderId || ''
  ).trim(),
  appId: String(import.meta.env.VITE_FIREBASE_APP_ID || firebaseMetadata.appId || '').trim(),
  measurementId: String(
    import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || firebaseMetadata.measurementId || ''
  ).trim(),
};

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

const app: FirebaseApp | null = isFirebaseConfigured ? initializeApp(firebaseConfig) : null;

export const db: Firestore = app
  ? firebaseDatabaseId
    ? getFirestore(app, firebaseDatabaseId)
    : getFirestore(app)
  : (null as unknown as Firestore);
export const auth: Auth = app ? getAuth(app) : (null as unknown as Auth);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = app ? auth.currentUser : null;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (!app) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (isFirebaseConfigured) {
  if (typeof window !== 'undefined') {
    window.setTimeout(() => {
      void testConnection();
    }, 1500);
  } else {
    void testConnection();
  }
}
