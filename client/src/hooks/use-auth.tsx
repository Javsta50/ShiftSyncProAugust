import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { User, Login, InsertUser } from "@shared/schema";

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (data: Login) => Promise<void>;
  register: (data: InsertUser) => Promise<void>;
  logout: () => Promise<void>;
  verifyEmail: (token: string) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  
  // Fetch current user
  const { 
    data: user = null, 
    isLoading,
    refetch: refetchUser
  } = useQuery<User | null>({ 
    queryKey: ['/api/auth/user'],
    retry: false,
    staleTime: 60 * 1000, // 1 minute - periodically check auth status
    refetchOnWindowFocus: true,  // Refetch when user returns to the app
    refetchOnMount: true,        // Refetch when component mounts
    gcTime: 10 * 60 * 1000,      // Keep cache for 10 minutes
    queryFn: async ({ queryKey }) => {
      try {
        const res = await fetch(queryKey[0] as string, {
          credentials: 'include',
          headers: {
            'Accept': 'application/json',
          }
        });
        
        if (res.status === 401) {
          // Not authenticated, return null instead of throwing
          return null;
        }
        
        if (!res.ok) {
          throw new Error(`Server error: ${res.status}`);
        }
        
        return res.json();
      } catch (error) {
        console.error("Error fetching user:", error);
        // Return null on error instead of throwing
        return null;
      }
    }
  });
  
  // Set authentication state based on user data
  useEffect(() => {
    if (user) {
      setIsAuthenticated(true);
    } else if (!isLoading) {
      setIsAuthenticated(false);
    }
  }, [user, isLoading]);
  
  // Login mutation
  const loginMutation = useMutation({
    mutationFn: async (data: Login) => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify(data),
          credentials: 'include'
        });
        
        if (!res.ok) {
          const errorData = await res.json().catch(() => ({ message: 'Unknown error occurred' }));
          throw new Error(errorData.message || `Server error: ${res.status}`);
        }
        
        return await res.json();
      } catch (error: any) {
        console.error("Login error details:", error);
        throw error;
      }
    },
    onSuccess: async (userData) => {
      console.log("Login successful:", userData);
      setIsAuthenticated(true);
      await refetchUser();
      navigate('/dashboard');
      toast({
        title: "Logged in successfully",
        description: "Welcome back to ShiftSync!",
      });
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
  
  // Register mutation
  const registerMutation = useMutation({
    mutationFn: async (data: InsertUser) => {
      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify(data),
          credentials: 'include'
        });
        
        if (!res.ok) {
          const errorData = await res.json().catch(() => ({ message: 'Unknown error occurred' }));
          const error = new Error(errorData.message || `Server error: ${res.status}`);
          // Attach field information for form validation
          (error as any).field = errorData.field;
          throw error;
        }
        
        return await res.json();
      } catch (error: any) {
        console.error("Registration error details:", error);
        throw error;
      }
    },
    onSuccess: async (userData) => {
      console.log("Registration successful:", userData);
      
      // Don't set authenticated or navigate if verification is required
      if (userData.verificationRequired) {
        toast({
          title: "Registration successful",
          description: "Please check your email to verify your account before logging in.",
        });
        // Stay on auth page to allow login after verification
        // Return the data so the form can handle showing verification screen
        return userData;
      } else {
        setIsAuthenticated(true);
        await refetchUser();
        navigate('/dashboard');
        toast({
          title: "Registration successful",
          description: "Welcome to ShiftSync!",
        });
      }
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
  
  // Logout mutation
  const logoutMutation = useMutation({
    mutationFn: async () => {
      try {
        const res = await fetch('/api/auth/logout', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          credentials: 'include'
        });
        
        if (!res.ok) {
          const errorData = await res.json().catch(() => ({ message: 'Unknown error occurred' }));
          throw new Error(errorData.message || `Server error: ${res.status}`);
        }
        
        return await res.json();
      } catch (error: any) {
        console.error("Logout error details:", error);
        throw error;
      }
    },
    onSuccess: () => {
      setIsAuthenticated(false);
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
  
  // Check authentication on route change
  useEffect(() => {
    const checkAuth = async () => {
      if (!isAuthenticated && window.location.pathname !== '/') {
        navigate('/');
      }
    };
    
    checkAuth();
  }, [isAuthenticated]);
  
  const login = async (data: Login) => {
    await loginMutation.mutateAsync(data);
  };
  
  const register = async (data: InsertUser) => {
    return await registerMutation.mutateAsync(data);
  };
  
  // Email verification mutation
  const verifyEmailMutation = useMutation({
    mutationFn: async (token: string) => {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token }),
      });
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ message: 'Unknown error occurred' }));
        throw new Error(errorData.message || `Server error: ${res.status}`);
      }
      
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Email verified",
        description: data.message,
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Verification failed",
        description: error.message,
      });
    }
  });

  // Resend verification mutation
  const resendVerificationMutation = useMutation({
    mutationFn: async (email: string) => {
      const res = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      });
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ message: 'Unknown error occurred' }));
        throw new Error(errorData.message || `Server error: ${res.status}`);
      }
      
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Verification email sent",
        description: data.message,
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Failed to send verification email",
        description: error.message,
      });
    }
  });

  const logout = async () => {
    await logoutMutation.mutateAsync();
  };

  const verifyEmail = async (token: string) => {
    await verifyEmailMutation.mutateAsync(token);
  };

  const resendVerification = async (email: string) => {
    await resendVerificationMutation.mutateAsync(email);
  };
  
  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading: isLoading || loginMutation.isPending || registerMutation.isPending || verifyEmailMutation.isPending || resendVerificationMutation.isPending,
        login,
        register,
        logout,
        verifyEmail,
        resendVerification,
        isAuthenticated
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
