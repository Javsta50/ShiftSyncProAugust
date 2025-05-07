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
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  
  // Fetch current user
  const { 
    data: user, 
    isLoading,
    refetch: refetchUser
  } = useQuery<User | null>({ 
    queryKey: ['/api/auth/user'],
    onError: () => {
      // If not logged in or error, user is null
      setIsAuthenticated(false);
    },
    onSuccess: (data) => {
      if (data) {
        setIsAuthenticated(true);
      } else {
        setIsAuthenticated(false);
      }
    },
    retry: false,
    staleTime: Infinity,
  });
  
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  
  // Login mutation
  const loginMutation = useMutation({
    mutationFn: async (data: Login) => {
      const res = await apiRequest('POST', '/api/auth/login', data);
      return res.json();
    },
    onSuccess: async () => {
      await refetchUser();
      navigate('/dashboard');
      toast({
        title: "Logged in successfully",
        description: "Welcome back to ShiftSync!",
      });
    },
    onError: (error: any) => {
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
      const res = await apiRequest('POST', '/api/auth/register', data);
      return res.json();
    },
    onSuccess: async () => {
      await refetchUser();
      navigate('/dashboard');
      toast({
        title: "Registration successful",
        description: "Welcome to ShiftSync!",
      });
    },
    onError: (error: any) => {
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
      const res = await apiRequest('POST', '/api/auth/logout', {});
      return res.json();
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
    await registerMutation.mutateAsync(data);
  };
  
  const logout = async () => {
    await logoutMutation.mutateAsync();
  };
  
  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading: isLoading || loginMutation.isPending || registerMutation.isPending,
        login,
        register,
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
