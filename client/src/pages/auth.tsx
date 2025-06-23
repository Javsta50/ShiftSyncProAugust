import { useEffect } from "react";
import { useLocation } from "wouter";
import AuthTabs from "@/components/auth/auth-tabs";
import EmailVerification from "@/components/auth/email-verification";
import { useAuth } from "@/hooks/use-auth";
import { Helmet } from "react-helmet-async";

export default function Auth() {
  const { isAuthenticated, needsEmailVerification, isLoading } = useAuth();
  const [, navigate] = useLocation();
  
  useEffect(() => {
    if (isAuthenticated) {
      navigate("/dashboard");
    }
  }, [isAuthenticated, navigate]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full"></div>
      </div>
    );
  }

  if (needsEmailVerification) {
    return (
      <>
        <Helmet>
          <title>Email Verification - ShiftSyncPro</title>
          <meta name="description" content="Please verify your NHS email address to access ShiftSyncPro." />
        </Helmet>
        <EmailVerification />
      </>
    );
  }
  
  return (
    <>
      <Helmet>
        <title>ShiftSyncpro - Sign In</title>
        <meta name="description" content="Sign in to ShiftSyncpro, the paramedic shift management application. Easily manage your shifts, find swaps, and communicate with colleagues." />
      </Helmet>
      <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="flex justify-center">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                <div className="w-4 h-4 bg-white rounded-sm"></div>
              </div>
              <span className="text-2xl font-bold text-gray-900">ShiftSyncPro</span>
            </div>
          </div>
          <p className="mt-2 text-center text-sm text-gray-600">
            Shift management for paramedics
          </p>
        </div>
        
        <AuthTabs />
      </div>
    </>
  );
}
