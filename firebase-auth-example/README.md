# Firebase Authentication - Minimal Node.js Project

A minimal Node.js project demonstrating Firebase Authentication with email/password registration, email verification, and login functionality using the latest Firebase SDK (v10+ modular syntax).

## Features

- ✅ User registration with email and password
- ✅ Automatic email verification after registration
- ✅ User login with email verification check
- ✅ Detailed console logging for success/error messages
- ✅ Modern ES modules syntax
- ✅ Latest Firebase SDK (modular v9+)
- ✅ Proper error handling with user-friendly messages

## Setup Instructions

### 1. Firebase Project Setup

1. Go to the [Firebase Console](https://console.firebase.google.com/)
2. Create a new Firebase project or select an existing one
3. Navigate to **Authentication** → **Sign-in method**
4. Enable **Email/Password** authentication
5. Go to **Project Settings** (gear icon) → **General** tab
6. Scroll down to **Your apps** section
7. Click **Add app** and select **Web** (</>) if you haven't already
8. Copy the Firebase configuration object

### 2. Project Configuration

1. Navigate to the `firebase-auth-example` directory:
   ```bash
   cd firebase-auth-example
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create environment file:
   ```bash
   cp .env.example .env
   ```

4. Edit `.env` file and add your Firebase configuration:
   ```env
   FIREBASE_API_KEY=your-api-key-here
   FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
   FIREBASE_PROJECT_ID=your-project-id
   FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com
   FIREBASE_MESSAGING_SENDER_ID=123456789
   FIREBASE_APP_ID=1:123456789:web:abcdef123456
   ```

### 3. Firebase Configuration Values

Get these values from your Firebase project:

| Environment Variable | Firebase Console Path |
|---------------------|----------------------|
| `FIREBASE_API_KEY` | Project Settings → General → Web API Key |
| `FIREBASE_AUTH_DOMAIN` | Project Settings → General → Auth Domain |
| `FIREBASE_PROJECT_ID` | Project Settings → General → Project ID |
| `FIREBASE_STORAGE_BUCKET` | Project Settings → General → Storage Bucket |
| `FIREBASE_MESSAGING_SENDER_ID` | Project Settings → Cloud Messaging → Sender ID |
| `FIREBASE_APP_ID` | Project Settings → General → App ID |

## Running the Project

### Development Mode (with auto-reload)
```bash
npm run dev
```

### Production Mode
```bash
npm start
```

## How It Works

The project demonstrates a complete authentication flow:

1. **Registration**: Creates a new user with email/password
2. **Email Verification**: Automatically sends verification email
3. **Login**: Authenticates user and checks email verification status
4. **Current User**: Retrieves current user information
5. **Logout**: Signs out the current user

## File Structure

```
firebase-auth-example/
├── package.json           # Project dependencies and scripts
├── firebase-config.js     # Firebase initialization and configuration
├── auth-functions.js      # Authentication functions (register, login, etc.)
├── index.js              # Main demo application
├── .env.example          # Environment variables template
├── .env                  # Your Firebase configuration (create this)
└── README.md             # This file
```

## Available Functions

### `registerUser(email, password)`
- Creates new user account
- Automatically sends verification email
- Returns user data and success status

### `loginUser(email, password)`
- Authenticates user with credentials
- Checks email verification status
- Returns user data and verification warning if needed

### `sendVerificationEmail(user?)`
- Sends verification email to current or specified user
- Can be called multiple times if user doesn't receive email

### `logoutUser()`
- Signs out current user
- Clears authentication state

### `getCurrentUser()`
- Returns current user information
- Returns null if no user is signed in

## Error Handling

The project includes comprehensive error handling for common Firebase Authentication errors:

- Invalid email format
- Weak passwords
- Email already in use
- User not found
- Wrong password
- Too many requests
- Account disabled

## Testing the Demo

1. Run the project: `npm start`
2. Check console output for registration and login flow
3. Check your email for verification message
4. Modify the test credentials in `index.js` if needed

## Environment Variables

Create a `.env` file with your Firebase configuration. Never commit this file to version control.

## Security Notes

- Never expose your Firebase API keys in client-side code
- Use environment variables for configuration
- Enable email verification for better security
- Consider implementing additional security rules in Firebase

## Troubleshooting

### "Firebase configuration not found"
- Ensure `.env` file exists with correct values
- Check that all required environment variables are set

### "Email not sent"
- Verify email/password authentication is enabled in Firebase Console
- Check spam/junk folder for verification emails
- Ensure your domain is authorized in Firebase Console

### "Authentication failed"
- Verify Firebase project configuration
- Check that the API key and project ID are correct
- Ensure your Firebase project has email/password auth enabled

## Next Steps

This minimal example can be extended with:
- Password reset functionality
- User profile management  
- Custom email templates
- Social authentication providers
- Admin SDK for server-side operations