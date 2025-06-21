# Firebase Authentication Script for NHS Users

## Quick Start

### 1. Set Environment Variables

Set these environment variables with your Firebase configuration:

```bash
export FIREBASE_API_KEY="your-api-key-here"
export FIREBASE_AUTH_DOMAIN="your-project.firebaseapp.com"
export FIREBASE_PROJECT_ID="your-project-id"
export FIREBASE_STORAGE_BUCKET="your-project.appspot.com"
export FIREBASE_MESSAGING_SENDER_ID="123456789"
export FIREBASE_APP_ID="1:123456789:web:abcdef"
```

### 2. Install Firebase Dependency

```bash
npm install firebase@^10.7.1
```

### 3. Run the Script

```bash
node firebase-auth-nhs.js
```

## Features

- **NHS Email Validation**: Only accepts emails ending with `@wmas.nhs.uk`
- **User Registration**: Creates Firebase account with email/password
- **Automatic Email Verification**: Sends verification email immediately after registration
- **Login with Verification Check**: Validates email verification status on login
- **Clear Console Logging**: Detailed success and error messages
- **ES Modules**: Modern JavaScript import/export syntax

## Functions Available

### `registerNHSUser(email, password)`
- Validates NHS email format
- Creates Firebase user account
- Sends verification email automatically
- Returns detailed result object

### `loginNHSUser(email, password)`  
- Validates NHS email format
- Authenticates with Firebase
- Checks email verification status
- Returns user info and verification status

### `resendVerificationEmail()`
- Resends verification email to current user
- Can be called if user doesn't receive email

## Example Usage

```javascript
import { registerNHSUser, loginNHSUser } from './firebase-auth-nhs.js';

// Register new NHS user
const registerResult = await registerNHSUser('john.doe@wmas.nhs.uk', 'SecurePassword123!');

if (registerResult.success) {
  console.log('Registration successful:', registerResult.user);
} else {
  console.error('Registration failed:', registerResult.error);
}

// Login NHS user
const loginResult = await loginNHSUser('john.doe@wmas.nhs.uk', 'SecurePassword123!');

if (loginResult.success) {
  if (loginResult.requiresVerification) {
    console.log('Please verify your email address');
  } else {
    console.log('Login successful with verified email');
  }
}
```

## Error Handling

The script handles common Firebase errors:
- Email already in use
- Invalid email format  
- Weak password
- User not found
- Wrong password
- Too many requests
- Account disabled

## Security Features

- NHS email domain validation (`@wmas.nhs.uk` only)
- Firebase Authentication security
- Email verification requirement
- Clear error messages without exposing sensitive information

## Environment Setup

Your Firebase project must have:
1. Email/Password authentication enabled
2. Proper CORS/domain configuration
3. Email verification templates configured