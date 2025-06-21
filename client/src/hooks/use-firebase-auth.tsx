import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { 
  User as FirebaseUser,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  reload,
  onAuthStateChanged,
  signOut
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';

interface FirebaseAuthContextType {
  firebaseUser: FirebaseUser | null;
  isFirebaseLoading: boolean;
  registerWithFirebase: (email: string, password: string) => Promise<{ success: boolean; error?: string; requiresVerification?: boolean }>;
  loginWithFirebase: (email: string, password: string) => Promise<{ success: boolean; error?: string; requiresVerification?: boolean }>;
  resendVerificationEmail: () => Promise<{ success: boolean; error?: string }>;
  checkEmailVerification: () => Promise<boolean>;
  signOutFromFirebase: () => Promise<void>;
}

const FirebaseAuthContext = createContext<FirebaseAuthContextType | null>(null);

// NHS email validation
const isValidNHSEmail = (email: string): boolean => {
  return email.toLowerCase().endsWith('@wmas.nhs.uk');
};

export const FirebaseAuthProvider = ({ children }: { children: ReactNode }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isFirebaseLoading, setIsFirebaseLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    console.log('Setting up Firebase auth listener...');
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      console.log('Firebase auth state changed:', user ? 'User logged in' : 'User logged out');
      setFirebaseUser(user);
      setIsFirebaseLoading(false);
    }, (error) => {
      console.error('Firebase auth error:', error);
      setIsFirebaseLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const registerWithFirebase = async (email: string, password: string) => {
    try {
      // Validate NHS email requirement
      if (!isValidNHSEmail(email)) {
        return {
          success: false,
          error: 'Registration rejected: Email must end with @wmas.nhs.uk'
        };
      }

      // Create user with Firebase
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // Send verification email automatically
      await sendEmailVerification(user);

      return {
        success: true,
        requiresVerification: true
      };

    } catch (error: any) {
      console.error('Firebase registration error:', error);
      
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
        error: errorMessage
      };
    }
  };

  const loginWithFirebase = async (email: string, password: string) => {
    try {
      // Validate NHS email (defensive check)
      if (!isValidNHSEmail(email)) {
        return {
          success: false,
          error: 'Login rejected: Only NHS email addresses are allowed'
        };
      }

      // Authenticate with Firebase
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // Check email verification status
      if (!user.emailVerified) {
        return {
          success: true,
          requiresVerification: true
        };
      }

      return {
        success: true,
        requiresVerification: false
      };

    } catch (error: any) {
      console.error('Firebase login error:', error);
      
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
        error: errorMessage
      };
    }
  };

  const resendVerificationEmail = async () => {
    try {
      if (!firebaseUser) {
        return {
          success: false,
          error: 'No user signed in'
        };
      }

      await sendEmailVerification(firebaseUser);
      
      toast({
        title: "Verification email sent",
        description: "Please check your email inbox for the verification link.",
      });

      return {
        success: true
      };

    } catch (error: any) {
      console.error('Resend verification error:', error);
      
      let errorMessage = 'Failed to send verification email';
      switch (error.code) {
        case 'auth/too-many-requests':
          errorMessage = 'Too many requests. Please wait before requesting another verification email';
          break;
        default:
          errorMessage = error.message;
      }

      return {
        success: false,
        error: errorMessage
      };
    }
  };

  const checkEmailVerification = async (): Promise<boolean> => {
    try {
      if (!firebaseUser) {
        return false;
      }

      // Reload user to get fresh email verification status
      await reload(firebaseUser);
      return firebaseUser.emailVerified;

    } catch (error) {
      console.error('Check verification error:', error);
      return false;
    }
  };

  const signOutFromFirebase = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Firebase signout error:', error);
    }
  };

  const value = {
    firebaseUser,
    isFirebaseLoading,
    registerWithFirebase,
    loginWithFirebase,
    resendVerificationEmail,
    checkEmailVerification,
    signOutFromFirebase
  };

  return (
    <FirebaseAuthContext.Provider value={value}>
      {children}
    </FirebaseAuthContext.Provider>
  );
};

export const useFirebaseAuth = () => {
  const context = useContext(FirebaseAuthContext);
  if (!context) {
    throw new Error('useFirebaseAuth must be used within a FirebaseAuthProvider');
  }
  return context;
};