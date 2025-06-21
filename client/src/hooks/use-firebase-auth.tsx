import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { 
  User as FirebaseUser, 
  onAuthStateChanged, 
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  signOut,
  reload
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import { User, Login, InsertUser } from "@shared/schema";

interface FirebaseAuthContextType {
  firebaseUser: FirebaseUser | null;
  user: User | null;
  isLoading: boolean;
  login: (data: Login) => Promise<void>;
  register: (data: InsertUser) => Promise<void>;
  logout: () => Promise<void>;
  resendVerification: () => Promise<void>;
  clearPendingRegistration: () => void;
  isAuthenticated: boolean;
  isEmailVerified: boolean;
  pendingRegistrationData: InsertUser | null;
}

const FirebaseAuthContext = createContext<FirebaseAuthContextType | null>(null);

// NHS email validation function
const isValidNHSEmail = (email: string): boolean => {
  return email.endsWith('@wmas.nhs.uk');
};

export const FirebaseAuthProvider = ({ children }: { children: ReactNode }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingRegistrationData, setPendingRegistrationData] = useState<InsertUser | null>(null);
  const { toast } = useToast();

  // Listen to Firebase auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      console.log("Firebase auth state changed:", firebaseUser?.email, "verified:", firebaseUser?.emailVerified);
      setFirebaseUser(firebaseUser);
      
      if (firebaseUser) {
        // If user exists and email is verified, sync with backend
        if (firebaseUser.emailVerified) {
          try {
            // Try to get user from backend, if not exists, create one
            const response = await fetch('/api/auth/user', {
              credentials: 'include'
            });
            
            if (response.ok) {
              const backendUser = await response.json();
              setUser(backendUser);
            } else {
              // User doesn't exist in backend, might need to create
              // For now, we'll handle this in the registration flow
              setUser(null);
            }
          } catch (error) {
            console.error("Error syncing with backend:", error);
            setUser(null);
          }
        } else {
          // Email not verified, don't set user
          setUser(null);
        }
      } else {
        setUser(null);
      }
      
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const register = async (data: InsertUser) => {
    try {
      setIsLoading(true);
      
      // Validate NHS email
      if (!isValidNHSEmail(data.email)) {
        throw new Error('Registration rejected: Email must end with @wmas.nhs.uk');
      }

      console.log('Creating Firebase user account...');
      const userCredential = await createUserWithEmailAndPassword(auth, data.email, data.password);
      const firebaseUser = userCredential.user;
      
      console.log('Firebase user created:', firebaseUser.uid);
      
      // Send verification email automatically
      console.log('Sending verification email...');
      await sendEmailVerification(firebaseUser);
      console.log('Verification email sent successfully');
      
      // Store user data temporarily for after verification
      localStorage.setItem(`pendingUser_${firebaseUser.uid}`, JSON.stringify(data));
      setPendingRegistrationData(data);
      console.log('Firebase user created, email verification required before backend registration');
      
      toast({
        title: "Registration successful",
        description: "Please check your email to verify your account before logging in.",
      });
      
      // Clear any existing Firebase auth state to prevent conflicts
      await signOut(auth);
      
    } catch (error: any) {
      console.error('Registration error:', error);
      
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
      
      toast({
        variant: "destructive",
        title: "Registration failed",
        description: errorMessage,
      });
      
      throw new Error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (data: Login) => {
    try {
      setIsLoading(true);
      
      console.log('Firebase login attempt:', data.email);
      
      // Validate NHS email
      if (!isValidNHSEmail(data.email)) {
        throw new Error('Login rejected: Email must end with @wmas.nhs.uk');
      }
      
      const userCredential = await signInWithEmailAndPassword(auth, data.email, data.password);
      const firebaseUser = userCredential.user;
      
      // Reload user to get latest verification status
      await reload(firebaseUser);
      
      console.log('Firebase login successful:', firebaseUser.email, 'verified:', firebaseUser.emailVerified);
      
      if (!firebaseUser.emailVerified) {
        console.log('Login blocked: Email not verified');
        toast({
          variant: "destructive",
          title: "Email verification required",
          description: "Please verify your email address before logging in. Check your inbox for the verification link.",
        });
        
        // Sign out the user since they can't access the app
        await signOut(auth);
        throw new Error('Please verify your email address before logging in');
      }
      
      // Email is verified, try to get user from backend or create if needed
      try {
        // Clear any existing session conflicts first
        await fetch('/api/auth/clear-session', {
          method: 'POST',
          credentials: 'include'
        });
        
        // First try to get existing user
        let response = await fetch('/api/auth/firebase-login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            firebaseUid: firebaseUser.uid,
            email: firebaseUser.email
          }),
          credentials: 'include'
        });
        
        let backendUser;
        
        if (response.status === 404) {
          // User doesn't exist in backend, need to complete registration
          console.log('User not found in backend, completing registration...');
          
          // Get user data from localStorage (stored during registration)
          const pendingUserData = localStorage.getItem(`pendingUser_${firebaseUser.uid}`);
          if (!pendingUserData) {
            throw new Error('Registration data not found. Please register again.');
          }
          
          const userData = JSON.parse(pendingUserData);
          
          // Create user in backend now that email is verified
          response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              ...userData,
              firebaseUid: firebaseUser.uid,
              username: userData.email
            }),
            credentials: 'include'
          });
          
          if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || 'Failed to complete registration');
          }
          
          backendUser = await response.json();
          
          // Clear pending registration data
          localStorage.removeItem(`pendingUser_${firebaseUser.uid}`);
          console.log('Backend registration completed for verified user');
        } else if (!response.ok) {
          throw new Error('Failed to create backend session');
        } else {
          backendUser = await response.json();
        }
        
        setUser(backendUser);
        
        toast({
          title: "Login successful",
          description: "Welcome back!",
        });
        
      } catch (backendError) {
        console.error('Backend login error:', backendError);
        await signOut(auth);
        throw new Error('Failed to create session');
      }
      
    } catch (error: any) {
      console.error('Login error:', error);
      
      let errorMessage = 'Login failed';
      switch (error.code) {
        case 'auth/user-not-found':
        case 'auth/wrong-password':
          errorMessage = 'Invalid email or password';
          break;
        case 'auth/invalid-email':
          errorMessage = 'Invalid email address format';
          break;
        case 'auth/user-disabled':
          errorMessage = 'This account has been disabled';
          break;
        case 'auth/too-many-requests':
          errorMessage = 'Too many failed attempts. Please try again later.';
          break;
        default:
          errorMessage = error.message || 'Please check your credentials and try again.';
      }
      
      if (!error.message.includes('verify your email')) {
        toast({
          variant: "destructive",
          title: "Login failed",
          description: errorMessage,
        });
      }
      
      throw new Error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      // Sign out from Firebase
      await signOut(auth);
      
      // Clear backend session
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include'
      });
      
      setUser(null);
      
      toast({
        title: "Logged out",
        description: "You have been successfully logged out.",
      });
      
    } catch (error) {
      console.error('Logout error:', error);
      toast({
        variant: "destructive",
        title: "Logout failed",
        description: "There was an error logging you out.",
      });
    }
  };

  const resendVerification = async () => {
    try {
      if (!firebaseUser) {
        throw new Error('No user logged in');
      }
      
      // Reload user first to ensure we have the latest state
      await reload(firebaseUser);
      
      if (firebaseUser.emailVerified) {
        toast({
          title: "Email already verified",
          description: "Your email is already verified. You can now sign in.",
        });
        return;
      }
      
      await sendEmailVerification(firebaseUser);
      
      toast({
        title: "Verification email sent",
        description: "Please check your inbox for the verification link.",
      });
      
    } catch (error: any) {
      console.error('Resend verification error:', error);
      
      let errorMessage = 'Failed to send verification email';
      switch (error.code) {
        case 'auth/too-many-requests':
          errorMessage = 'Too many requests. Please wait before requesting another email.';
          break;
        default:
          errorMessage = error.message || 'Please try again later.';
      }
      
      toast({
        variant: "destructive",
        title: "Failed to send verification email",
        description: errorMessage,
      });
      
      throw new Error(errorMessage);
    }
  };

  const isAuthenticated = !!(firebaseUser && firebaseUser.emailVerified && user);
  const isEmailVerified = !!(firebaseUser?.emailVerified);

  return (
    <FirebaseAuthContext.Provider
      value={{
        firebaseUser,
        user,
        isLoading,
        login,
        register,
        logout,
        resendVerification,
        clearPendingRegistration: () => {
          Object.keys(localStorage).forEach(key => {
            if (key.startsWith('pendingUser_')) {
              localStorage.removeItem(key);
            }
          });
          setPendingRegistrationData(null);
        },
        isAuthenticated,
        isEmailVerified,
        pendingRegistrationData
      }}
    >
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