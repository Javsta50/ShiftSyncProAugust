import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { User, Login, InsertUser } from "@shared/schema";

/** Pages that signed-out visitors can open directly; anywhere else sends them to "/" */
export const SIGNED_OUT_PATHS = ["/", "/login", "/signup"];

// Posts to an auth endpoint, throwing the server's message if it fails
async function postAuth<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`/api/auth/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify(body),
    credentials: 'include'
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.message || "Something went wrong. Please try again.");
  }
  return data;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (data: Login) => Promise<void>;
  /** Emails a sign-up code and returns the id to confirm it with */
  startSignup: (data: Omit<InsertUser, "username">) => Promise<string>;
  confirmSignup: (id: string, code: string) => Promise<void>;
  /** Emails a reset code and returns the id to confirm it with */
  startPasswordReset: (email: string) => Promise<string>;
  confirmPasswordReset: (id: string, code: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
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
      // Forget the cached user, or "/" would treat them as still signed in
      queryClient.setQueryData(['/api/auth/user'], null);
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
      if (!isAuthenticated && !SIGNED_OUT_PATHS.includes(window.location.pathname)) {
        navigate('/');
      }
    };
    
    checkAuth();
  }, [isAuthenticated]);
  
  const login = async (data: Login) => {
    await loginMutation.mutateAsync(data);
  };
  
  // The server has already logged the user in; load them and go to the dashboard
  const enterApp = async (title: string, description: string) => {
    await refetchUser();
    setIsAuthenticated(true);
    navigate('/dashboard');
    toast({ title, description });
  };

  const startSignup = async (data: Omit<InsertUser, "username">) =>
    (await postAuth<{ id: string }>('register', data)).id;

  const confirmSignup = async (id: string, code: string) => {
    await postAuth('register/verify', { id, code });
    await enterApp("Registration successful", "Welcome to ShiftSync!");
  };

  const startPasswordReset = async (email: string) =>
    (await postAuth<{ id: string }>('password-reset', { email })).id;

  const confirmPasswordReset = async (id: string, code: string, password: string) => {
    await postAuth('password-reset/verify', { id, code, password });
    await enterApp("Password changed", "You've been signed out on your other devices.");
  };
  
  const logout = async () => {
    await logoutMutation.mutateAsync();
  };
  
  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading: isLoading || loginMutation.isPending,
        login,
        startSignup,
        confirmSignup,
        startPasswordReset,
        confirmPasswordReset,
        logout,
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
