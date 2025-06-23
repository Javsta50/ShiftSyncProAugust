import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

// Initialize Firebase Admin SDK
let adminApp;

try {
  // Check if Firebase Admin is already initialized
  const existingApps = getApps();
  if (existingApps.length === 0) {
    // For Replit environment, we'll use the project ID from environment
    adminApp = initializeApp({
      projectId: process.env.VITE_FIREBASE_PROJECT_ID,
      // In production, you would typically use a service account key
      // For now, we'll use the project ID which allows basic auth verification
    });
    console.log('Firebase Admin initialized successfully');
  } else {
    adminApp = existingApps[0];
    console.log('Using existing Firebase Admin app');
  }
} catch (error) {
  console.error('Firebase Admin initialization error:', error);
  // Continue without Firebase Admin - fallback to session auth
}

export const adminAuth = adminApp ? getAuth(adminApp) : null;

export async function verifyFirebaseToken(idToken: string) {
  if (!adminAuth) {
    throw new Error('Firebase Admin not initialized');
  }
  
  try {
    const decodedToken = await adminAuth.verifyIdToken(idToken);
    return {
      success: true,
      uid: decodedToken.uid,
      email: decodedToken.email,
      emailVerified: decodedToken.email_verified
    };
  } catch (error) {
    console.error('Token verification error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}