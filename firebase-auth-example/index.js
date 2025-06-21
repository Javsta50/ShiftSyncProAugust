// Firebase Authentication Demo
// Minimal Node.js project demonstrating Firebase Authentication with email verification

import 'dotenv/config';
import { registerUser, loginUser, logoutUser, sendVerificationEmail, getCurrentUser } from './auth-functions.js';

// Demo function to test Firebase Authentication
async function runAuthDemo() {
  console.log('🚀 Firebase Authentication Demo Starting...\n');
  
  // Example user credentials (you can modify these for testing)
  const testEmail = 'test@example.com';
  const testPassword = 'password123';
  
  try {
    // Step 1: Register a new user
    console.log('=== STEP 1: USER REGISTRATION ===');
    const registerResult = await registerUser(testEmail, testPassword);
    
    if (registerResult.success) {
      console.log('✅ Registration successful!');
      console.log('User ID:', registerResult.user.uid);
      console.log('Email:', registerResult.user.email);
      console.log('Email Verified:', registerResult.user.emailVerified);
      console.log('Message:', registerResult.message);
    } else {
      console.log('❌ Registration failed:', registerResult.error);
      
      // If user already exists, proceed with login demo
      if (registerResult.code === 'auth/email-already-in-use') {
        console.log('ℹ️  User already exists, proceeding with login demo...\n');
      } else {
        return; // Exit if other registration error
      }
    }
    
    console.log('\n' + '='.repeat(50) + '\n');
    
    // Step 2: Login user
    console.log('=== STEP 2: USER LOGIN ===');
    const loginResult = await loginUser(testEmail, testPassword);
    
    if (loginResult.success) {
      console.log('✅ Login successful!');
      console.log('User ID:', loginResult.user.uid);
      console.log('Email:', loginResult.user.email);
      console.log('Email Verified:', loginResult.user.emailVerified);
      
      if (loginResult.needsVerification) {
        console.log('⚠️  Warning:', loginResult.warning);
      } else {
        console.log('Message:', loginResult.message);
      }
      
      // Step 3: Get current user info
      console.log('\n=== STEP 3: CURRENT USER INFO ===');
      const currentUser = getCurrentUser();
      if (currentUser) {
        console.log('Current User:', JSON.stringify(currentUser, null, 2));
      }
      
      // Step 4: Resend verification email if needed
      if (loginResult.needsVerification) {
        console.log('\n=== STEP 4: RESEND VERIFICATION EMAIL ===');
        const verificationResult = await sendVerificationEmail();
        if (verificationResult.success) {
          console.log('✅', verificationResult.message);
        } else {
          console.log('❌ Failed to send verification email:', verificationResult.error);
        }
      }
      
      // Step 5: Logout
      console.log('\n=== STEP 5: USER LOGOUT ===');
      const logoutResult = await logoutUser();
      if (logoutResult.success) {
        console.log('✅', logoutResult.message);
      } else {
        console.log('❌ Logout failed:', logoutResult.error);
      }
      
    } else {
      console.log('❌ Login failed:', loginResult.error);
    }
    
  } catch (error) {
    console.error('❌ Demo failed with unexpected error:', error.message);
  }
  
  console.log('\n🏁 Firebase Authentication Demo Complete!');
  console.log('📖 Check the console logs above for detailed information.');
  console.log('📧 Don\'t forget to check your email for verification messages!');
}

// Check if Firebase configuration is set up
function checkConfiguration() {
  const requiredEnvVars = [
    'FIREBASE_API_KEY',
    'FIREBASE_AUTH_DOMAIN', 
    'FIREBASE_PROJECT_ID',
    'FIREBASE_STORAGE_BUCKET',
    'FIREBASE_MESSAGING_SENDER_ID',
    'FIREBASE_APP_ID'
  ];
  
  const missing = requiredEnvVars.filter(varName => !process.env[varName]);
  
  if (missing.length > 0) {
    console.log('⚠️  WARNING: Missing Firebase configuration variables:');
    missing.forEach(varName => console.log(`   - ${varName}`));
    console.log('');
    console.log('📝 Please create a .env file with your Firebase configuration.');
    console.log('📖 See README.md for detailed setup instructions.');
    console.log('');
    console.log('🔄 Using placeholder values for demonstration...');
    return false;
  }
  
  return true;
}

// Main execution
console.log('🔧 Checking Firebase configuration...');
const isConfigured = checkConfiguration();

if (isConfigured) {
  console.log('✅ Firebase configuration found!');
} else {
  console.log('⚠️  Using placeholder configuration values.');
  console.log('🚨 Authentication will fail without proper Firebase config.');
}

console.log('');

// Run the demo
runAuthDemo().catch(error => {
  console.error('💥 Fatal error:', error.message);
  process.exit(1);
});