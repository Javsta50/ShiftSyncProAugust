import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { User, Login, InsertUser } from "@shared/schema";
import { useFirebaseAuth } from "@/hooks/use-firebase-auth";

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (data: Login) => Promise<void>;
  register: (data: InsertUser) => Promise<void>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
  isEmailVerified: boolean;
  needsEmailVerification: boolean;
  resendVerification: () => Promise<void>;
  checkVerification: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [needsEmailVerification, setNeedsEmailVerification] = useState<boolean>(false);
  
  // Firebase auth integration
  const {
    firebaseUser,
    isFirebaseLoading,
    registerWithFirebase,
    loginWithFirebase,
    resendVerificationEmail,
    checkEmailVerification,
    signOutFromFirebase
  } = useFirebaseAuth();
  
  // Fetch current user - only when Firebase user is verified
  const { 
    data: user = null, 
    isLoading,
    refetch: refetchUser
  } = useQuery<User | null>({ 
    queryKey: ['/api/auth/user'],
    retry: false,
    enabled: firebaseUser?.emailVerified === true, // Only fetch when verified
    staleTime: 60 * 1000,
    refetchOnWindowFocus: true,
    refetchOnMount: true,
    gcTime: 10 * 60 * 1000,
    queryFn: async ({ queryKey }) => {
      try {
        // Get Firebase auth token
        const idToken = await firebaseUser?.getIdToken();
        
        const res = await fetch(queryKey[0] as string, {
          credentials: 'include',
          headers: {
            'Accept': 'application/json',
            'Authorization': `Bearer ${idToken}`
          }
        });
        
        if (res.status === 401) {
          return null;
        }
        
        if (!res.ok) {
          throw new Error(`Server error: ${res.status}`);
        }
        
        return res.json();
      } catch (error) {
        console.error("Error fetching user:", error);
        return null;
      }
    }
  });
  
  // Set authentication state based on Firebase user and email verification
  // This handles both initial load and refresh scenarios
  useEffect(() => {
    if (firebaseUser) {
      if (firebaseUser.emailVerified) {
        setIsAuthenticated(true);
        setNeedsEmailVerification(false);
        // If user was on auth page and just got verified, redirect to dashboard
        if (window.location.pathname === '/') {
          navigate('/dashboard');
        }
      } else {
        setIsAuthenticated(false);
        setNeedsEmailVerification(true);
        // If user is not verified and tries to access protected routes, redirect to auth
        if (window.location.pathname !== '/') {
          navigate('/');
        }
      }
    } else if (!isFirebaseLoading) {
      setIsAuthenticated(false);
      setNeedsEmailVerification(false);
    }
  }, [firebaseUser, isFirebaseLoading, navigate]);
  
  // Login mutation using Firebase
  const loginMutation = useMutation({
    mutationFn: async (data: Login) => {
      const result = await loginWithFirebase(data.email, data.password);
      
      if (!result.success) {
        throw new Error(result.error);
      }
      
      if (result.requiresVerification) {
        return { requiresVerification: true };
      }
      
      return result;
    },
    onSuccess: async (result) => {
      if (result.requiresVerification) {
        setNeedsEmailVerification(true);
        toast({
          title: "Email verification required",
          description: "Please check your email and click the verification link to continue.",
        });
      } else {
        console.log("Login successful");
        setIsAuthenticated(true);
        await refetchUser();
        navigate('/dashboard');
        toast({
          title: "Logged in successfully",
          description: "Welcome back to ShiftSync!",
        });
      }
    },
    onError: (error: any) => {
      console.error("Login error:", error);
      toast({
        variant: "destructive",
        title: "Login failed",
        description: error.message || "Please check your credentials and try again.",
      });
    }
  });
  
  // Register mutation using Firebase
  const registerMutation = useMutation({
    mutationFn: async (data: InsertUser) => {
      // First register with Firebase
      const firebaseResult = await registerWithFirebase(data.email, data.password);
      
      if (!firebaseResult.success) {
        throw new Error(firebaseResult.error);
      }
      
      // Store user data for later database registration (after email verification)
      sessionStorage.setItem('pendingRegistration', JSON.stringify(data));
      
      return firebaseResult;
    },
    onSuccess: async (result) => {
      console.log("Firebase registration successful");
      setNeedsEmailVerification(true);
      toast({
        title: "Verification email sent",
        description: "Please check your email and click the verification link to complete registration.",
      });
    },
    onError: (error: any) => {
      console.error("Registration error:", error);
      toast({
        variant: "destructive",
        title: "Registration failed",
        description: error.message || "Please check your information and try again.",
      });
    }
  });
  
  // Logout mutation using Firebase
  const logoutMutation = useMutation({
    mutationFn: async () => {
      await signOutFromFirebase();
      // Clear any pending registration data
      sessionStorage.removeItem('pendingRegistration');
    },
    onSuccess: () => {
      setIsAuthenticated(false);
      setNeedsEmailVerification(false);
      navigate('/');
      toast({
        title: "Logged out successfully",
        description: "You have been logged out of ShiftSync.",
      });
    },
    onError: (error: any) => {
      console.error("Logout error:", error);
      toast({
        variant: "destructive",
        title: "Logout failed",
        description: error.message || "Something went wrong. Please try again.",
      });
    }
  });
  
  // Handle email verification completion and database registration
  useEffect(() => {
    const handleVerificationComplete = async () => {
      if (firebaseUser?.emailVerified && needsEmailVerification) {
        // User just verified their email, check if we need to complete database registration
        const pendingData = sessionStorage.getItem('pendingRegistration');
        if (pendingData) {
          try {
            const userData = JSON.parse(pendingData);
            const idToken = await firebaseUser.getIdToken();
            
            // Register in database
            const res = await fetch('/api/auth/register', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${idToken}`
              },
              body: JSON.stringify(userData),
              credentials: 'include'
            });
            
            if (res.ok) {
              sessionStorage.removeItem('pendingRegistration');
              setNeedsEmailVerification(false);
              setIsAuthenticated(true);
              await refetchUser();
              navigate('/dashboard');
              toast({
                title: "Registration completed",
                description: "Welcome to ShiftSync!",
              });
            }
          } catch (error) {
            console.error("Database registration error:", error);
          }
        } else {
          // Existing user just verified, allow access
          setNeedsEmailVerification(false);
          setIsAuthenticated(true);
          await refetchUser();
          navigate('/dashboard');
        }
      }
    };
    
    handleVerificationComplete();
  }, [firebaseUser?.emailVerified, needsEmailVerification]);

  // Check authentication on route change
  useEffect(() => {
    const checkAuth = async () => {
      if (!isAuthenticated && !needsEmailVerification && window.location.pathname !== '/') {
        navigate('/');
      }
    };
    
    checkAuth();
  }, [isAuthenticated, needsEmailVerification]);
  
  const login = async (data: Login) => {
    await loginMutation.mutateAsync(data);
  };
  
  const register = async (data: InsertUser) => {
    await registerMutation.mutateAsync(data);
  };
  
  const logout = async () => {
    await logoutMutation.mutateAsync();
  };

  const resendVerification = async () => {
    try {
      const result = await resendVerificationEmail();
      if (result.success) {
        toast({
          title: "Verification email sent",
          description: "Please check your email for the verification link.",
        });
      } else {
        throw new Error(result.error);
      }
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Failed to send verification email",
        description: error.message || "Please try again later.",
      });
    }
  };

  const checkVerification = async () => {
    try {
      const isVerified = await checkEmailVerification();
      if (isVerified) {
        // Trigger the verification complete flow
        setNeedsEmailVerification(false);
      } else {
        toast({
          variant: "destructive",
          title: "Email not verified yet",
          description: "Please check your email and click the verification link.",
        });
      }
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Verification check failed",
        description: "Please try again later.",
      });
    }
  };
  
  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading: isFirebaseLoading || isLoading || loginMutation.isPending || registerMutation.isPending,
        login,
        register,
        logout,
        isAuthenticated,
        isEmailVerified: firebaseUser?.emailVerified || false,
        needsEmailVerification,
        resendVerification,
        checkVerification
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === null) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
