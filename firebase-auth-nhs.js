#!/usr/bin/env node

// Simple Firebase Authentication script for NHS users
// Requires Firebase config in environment variables

import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword,
  sendEmailVerification
} from 'firebase/auth';

// Initialize Firebase with environment variables
const firebaseConfig = {
  apiKey: process.env.FIREBASE_API_KEY,
  authDomain: process.env.FIREBASE_AUTH_DOMAIN,
  projectId: process.env.FIREBASE_PROJECT_ID,
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.FIREBASE_APP_ID
};

// Validate required environment variables
const requiredEnvVars = [
  'FIREBASE_API_KEY',
  'FIREBASE_AUTH_DOMAIN', 
  'FIREBASE_PROJECT_ID',
  'FIREBASE_STORAGE_BUCKET',
  'FIREBASE_MESSAGING_SENDER_ID',
  'FIREBASE_APP_ID'
];

const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);
if (missingVars.length > 0) {
  console.error('ERROR: Missing required environment variables:');
  missingVars.forEach(varName => console.error(`  - ${varName}`));
  console.error('\nPlease set these environment variables before running the script.');
  process.exit(1);
}

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

console.log('Firebase initialized successfully');
console.log(`Project ID: ${firebaseConfig.projectId}`);

/**
 * Validates NHS email format
 * @param {string} email - Email address to validate
 * @returns {boolean} True if valid NHS email
 */
function isValidNHSEmail(email) {
  return email.toLowerCase().endsWith('@wmas.nhs.uk');
}

/**
 * Register a new NHS user with email and password
 * @param {string} email - Must end with @wmas.nhs.uk
 * @param {string} password - User password
 * @returns {Promise<Object>} Registration result
 */
export async function registerNHSUser(email, password) {
  console.log(`\n=== REGISTRATION ATTEMPT ===`);
  console.log(`Email: ${email}`);
  
  // Validate NHS email requirement
  if (!isValidNHSEmail(email)) {
    const error = 'Registration rejected: Email must end with @wmas.nhs.uk';
    console.error(`ERROR: ${error}`);
    return {
      success: false,
      error: error,
      code: 'invalid-nhs-email'
    };
  }
  
  console.log('NHS email validation: PASSED');
  
  try {
    // Create user with Firebase
    console.log('Creating Firebase user account...');
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    
    console.log(`SUCCESS: User account created`);
    console.log(`User ID: ${user.uid}`);
    console.log(`Email: ${user.email}`);
    console.log(`Email verified: ${user.emailVerified}`);
    
    // Send verification email automatically
    console.log('\nSending verification email...');
    await sendEmailVerification(user);
    console.log('SUCCESS: Verification email sent');
    console.log('Please check your email inbox for the verification link');
    
    return {
      success: true,
      user: {
        uid: user.uid,
        email: user.email,
        emailVerified: user.emailVerified,
        createdAt: user.metadata.creationTime
      },
      message: 'NHS user registered successfully. Verification email sent.'
    };
    
  } catch (error) {
    console.error(`ERROR: Registration failed - ${error.code}`);
    console.error(`Details: ${error.message}`);
    
    // Handle specific Firebase errors
    let errorMessage = 'Registration failed';
    switch (error.code) {
      case 'auth/email-already-in-use':
        errorMessage = 'This NHS email address is already registered';
        break;
      case 'auth/invalid-email':
        errorMessage = 'Invalid email address format';
        break;
      case 'auth/weak-password':
        errorMessage = 'Password is too weak (minimum 6 characters required)';
        break;
      case 'auth/operation-not-allowed':
        errorMessage = 'Email/password authentication is not enabled';
        break;
      default:
        errorMessage = error.message;
    }
    
    return {
      success: false,
      error: errorMessage,
      code: error.code
    };
  }
}

/**
 * Login NHS user and check email verification
 * @param {string} email - NHS email address
 * @param {string} password - User password
 * @returns {Promise<Object>} Login result
 */
export async function loginNHSUser(email, password) {
  console.log(`\n=== LOGIN ATTEMPT ===`);
  console.log(`Email: ${email}`);
  
  // Validate NHS email (defensive check)
  if (!isValidNHSEmail(email)) {
    const error = 'Login rejected: Only NHS email addresses are allowed';
    console.error(`ERROR: ${error}`);
    return {
      success: false,
      error: error,
      code: 'invalid-nhs-email'
    };
  }
  
  try {
    // Authenticate with Firebase
    console.log('Authenticating with Firebase...');
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    
    console.log(`SUCCESS: Authentication successful`);
    console.log(`User ID: ${user.uid}`);
    console.log(`Email: ${user.email}`);
    console.log(`Email verified: ${user.emailVerified}`);
    console.log(`Last sign in: ${user.metadata.lastSignInTime}`);
    
    // Check email verification status
    if (!user.emailVerified) {
      console.warn('\nWARNING: Email address is not verified');
      console.warn('Please check your email and click the verification link');
      console.warn('Access may be limited until email is verified');
      
      return {
        success: true,
        user: {
          uid: user.uid,
          email: user.email,
          emailVerified: user.emailVerified,
          lastSignInTime: user.metadata.lastSignInTime
        },
        warning: 'Email not verified. Please verify your email address.',
        requiresVerification: true
      };
    }
    
    console.log('SUCCESS: Login completed with verified email');
    return {
      success: true,
      user: {
        uid: user.uid,
        email: user.email,
        emailVerified: user.emailVerified,
        lastSignInTime: user.metadata.lastSignInTime
      },
      message: 'Login successful with verified NHS email'
    };
    
  } catch (error) {
    console.error(`ERROR: Login failed - ${error.code}`);
    console.error(`Details: ${error.message}`);
    
    // Handle specific Firebase errors
    let errorMessage = 'Login failed';
    switch (error.code) {
      case 'auth/user-not-found':
        errorMessage = 'No NHS account found with this email address';
        break;
      case 'auth/wrong-password':
        errorMessage = 'Incorrect password';
        break;
      case 'auth/invalid-email':
        errorMessage = 'Invalid email address format';
        break;
      case 'auth/user-disabled':
        errorMessage = 'This NHS account has been disabled';
        break;
      case 'auth/too-many-requests':
        errorMessage = 'Too many failed login attempts. Please try again later';
        break;
      default:
        errorMessage = error.message;
    }
    
    return {
      success: false,
      error: errorMessage,
      code: error.code
    };
  }
}

/**
 * Resend verification email to current user
 * @returns {Promise<Object>} Result of email send
 */
export async function resendVerificationEmail() {
  console.log(`\n=== RESEND VERIFICATION EMAIL ===`);
  
  const user = auth.currentUser;
  if (!user) {
    const error = 'No user is currently logged in';
    console.error(`ERROR: ${error}`);
    return {
      success: false,
      error: error
    };
  }
  
  try {
    console.log(`Sending verification email to: ${user.email}`);
    await sendEmailVerification(user);
    console.log('SUCCESS: Verification email sent');
    
    return {
      success: true,
      message: 'Verification email sent successfully'
    };
    
  } catch (error) {
    console.error(`ERROR: Failed to send verification email - ${error.code}`);
    console.error(`Details: ${error.message}`);
    
    return {
      success: false,
      error: error.message,
      code: error.code
    };
  }
}

// Demo function for testing
async function runDemo() {
  console.log('='.repeat(60));
  console.log('NHS FIREBASE AUTHENTICATION DEMO');
  console.log('='.repeat(60));
  
  // Test data - modify these for your testing
  const testEmail = 'test.user@wmas.nhs.uk';
  const testPassword = 'TestPassword123!';
  
  try {
    // Test registration
    const registerResult = await registerNHSUser(testEmail, testPassword);
    
    if (registerResult.success) {
      console.log('\nRegistration completed successfully!');
      
      // Test login after registration
      console.log('\nTesting login...');
      const loginResult = await loginNHSUser(testEmail, testPassword);
      
      if (loginResult.success) {
        console.log('\nLogin completed successfully!');
        
        if (loginResult.requiresVerification) {
          console.log('\nTesting verification email resend...');
          const resendResult = await resendVerificationEmail();
          if (resendResult.success) {
            console.log('Verification email resent successfully!');
          }
        }
      }
    } else {
      console.log('\nRegistration failed, testing login with existing account...');
      const loginResult = await loginNHSUser(testEmail, testPassword);
      
      if (loginResult.success && loginResult.requiresVerification) {
        console.log('\nTesting verification email resend...');
        await resendVerificationEmail();
      }
    }
    
    // Test invalid email rejection
    console.log('\n=== TESTING INVALID EMAIL REJECTION ===');
    const invalidResult = await registerNHSUser('invalid@gmail.com', 'password123');
    if (!invalidResult.success) {
      console.log('SUCCESS: Invalid email was properly rejected');
    }
    
  } catch (error) {
    console.error('DEMO ERROR:', error.message);
  }
  
  console.log('\n' + '='.repeat(60));
  console.log('DEMO COMPLETED');
  console.log('='.repeat(60));
}

// Run demo if script is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runDemo().catch(console.error);
}