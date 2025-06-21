// Firebase Authentication Functions
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword,
  sendEmailVerification,
  signOut
} from 'firebase/auth';
import { auth } from './firebase-config.js';

/**
 * Register a new user with email and password
 * Automatically sends verification email after successful registration
 * @param {string} email - User's email address
 * @param {string} password - User's password
 * @returns {Promise<Object>} User object and success status
 */
export async function registerUser(email, password) {
  try {
    console.log(`🔄 Attempting to register user: ${email}`);
    
    // Create user with email and password
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    
    console.log(`✅ User registered successfully: ${user.uid}`);
    console.log(`📧 Email: ${user.email}`);
    console.log(`🔍 Email verified: ${user.emailVerified}`);
    
    // Send verification email automatically
    await sendVerificationEmail(user);
    
    return {
      success: true,
      user: {
        uid: user.uid,
        email: user.email,
        emailVerified: user.emailVerified,
        createdAt: user.metadata.creationTime
      },
      message: 'User registered successfully. Verification email sent.'
    };
    
  } catch (error) {
    console.error('❌ Registration failed:', error.code, error.message);
    
    // Handle specific Firebase auth errors
    let errorMessage = 'Registration failed';
    switch (error.code) {
      case 'auth/email-already-in-use':
        errorMessage = 'Email address is already registered';
        break;
      case 'auth/invalid-email':
        errorMessage = 'Invalid email address format';
        break;
      case 'auth/weak-password':
        errorMessage = 'Password is too weak (minimum 6 characters)';
        break;
      case 'auth/operation-not-allowed':
        errorMessage = 'Email/password accounts are not enabled';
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
 * Send email verification to user
 * @param {Object} user - Firebase user object (optional, uses current user if not provided)
 * @returns {Promise<Object>} Success status
 */
export async function sendVerificationEmail(user = null) {
  try {
    const targetUser = user || auth.currentUser;
    
    if (!targetUser) {
      throw new Error('No user is currently signed in');
    }
    
    console.log(`📧 Sending verification email to: ${targetUser.email}`);
    await sendEmailVerification(targetUser);
    console.log('✅ Verification email sent successfully');
    
    return {
      success: true,
      message: 'Verification email sent successfully'
    };
    
  } catch (error) {
    console.error('❌ Failed to send verification email:', error.message);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Sign in user with email and password
 * Checks if email is verified before allowing full access
 * @param {string} email - User's email address
 * @param {string} password - User's password
 * @returns {Promise<Object>} User object and verification status
 */
export async function loginUser(email, password) {
  try {
    console.log(`🔄 Attempting to sign in user: ${email}`);
    
    // Sign in with email and password
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    
    console.log(`✅ User signed in successfully: ${user.uid}`);
    console.log(`📧 Email: ${user.email}`);
    console.log(`🔍 Email verified: ${user.emailVerified}`);
    
    // Check email verification status
    if (!user.emailVerified) {
      console.log('⚠️  Email not verified. Access may be limited.');
      return {
        success: true,
        user: {
          uid: user.uid,
          email: user.email,
          emailVerified: user.emailVerified,
          lastSignInTime: user.metadata.lastSignInTime
        },
        warning: 'Email not verified. Please check your inbox and verify your email.',
        needsVerification: true
      };
    }
    
    console.log('🎉 Login successful with verified email');
    return {
      success: true,
      user: {
        uid: user.uid,
        email: user.email,
        emailVerified: user.emailVerified,
        lastSignInTime: user.metadata.lastSignInTime
      },
      message: 'Login successful'
    };
    
  } catch (error) {
    console.error('❌ Login failed:', error.code, error.message);
    
    // Handle specific Firebase auth errors
    let errorMessage = 'Login failed';
    switch (error.code) {
      case 'auth/user-not-found':
        errorMessage = 'No account found with this email address';
        break;
      case 'auth/wrong-password':
        errorMessage = 'Incorrect password';
        break;
      case 'auth/invalid-email':
        errorMessage = 'Invalid email address format';
        break;
      case 'auth/user-disabled':
        errorMessage = 'This account has been disabled';
        break;
      case 'auth/too-many-requests':
        errorMessage = 'Too many failed attempts. Please try again later';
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
 * Sign out the current user
 * @returns {Promise<Object>} Success status
 */
export async function logoutUser() {
  try {
    const currentUser = auth.currentUser;
    if (currentUser) {
      console.log(`🔄 Signing out user: ${currentUser.email}`);
      await signOut(auth);
      console.log('✅ User signed out successfully');
    } else {
      console.log('ℹ️  No user is currently signed in');
    }
    
    return {
      success: true,
      message: 'User signed out successfully'
    };
    
  } catch (error) {
    console.error('❌ Sign out failed:', error.message);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Get current user information
 * @returns {Object|null} Current user object or null if not signed in
 */
export function getCurrentUser() {
  const user = auth.currentUser;
  
  if (user) {
    return {
      uid: user.uid,
      email: user.email,
      emailVerified: user.emailVerified,
      createdAt: user.metadata.creationTime,
      lastSignIn: user.metadata.lastSignInTime
    };
  }
  
  return null;
}