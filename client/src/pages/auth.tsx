import { useEffect } from "react";
import { useLocation } from "wouter";
import AuthTabs from "@/components/auth/auth-tabs";
import EmailVerification from "@/components/auth/email-verification";
import { useAuth } from "@/hooks/use-auth";
import { useAuth } from "@/hooks/use-auth";
import { Helmet } from "react-helmet-async";

export default function Auth() {
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  
  useEffect(() => {
    if (isAuthenticated) {
      navigate("/dashboard");
    }
  }, [isAuthenticated, navigate]);
  
  return (
    <>
      <Helmet>
        <title>ShiftSyncpro - Sign In</title>
        <meta name="description" content="Sign in to ShiftSyncpro, the paramedic shift management application. Easily manage your shifts, find swaps, and communicate with colleagues." />
      </Helmet>
      <AuthTabs />
    </>
  );
}
