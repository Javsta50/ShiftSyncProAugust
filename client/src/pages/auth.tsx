import { useEffect } from "react";
import { useLocation } from "wouter";
import AuthTabs from "@/components/auth/auth-tabs";
import { useAuth } from "@/hooks/use-auth";
import { Helmet } from "react-helmet-async";

export default function Auth() {
  const { isAuthenticated } = useAuth();
  const [location, navigate] = useLocation();
  
  useEffect(() => {
    if (isAuthenticated) {
      navigate("/dashboard");
    }
  }, [isAuthenticated, navigate]);
  
  return (
    <>
      <Helmet>
        <title>{`ShiftSyncpro - ${location === "/signup" ? "Sign Up" : "Sign In"}`}</title>
        <meta name="description" content="Sign in to ShiftSyncpro, the paramedic shift management application. Easily manage your shifts, find shift swaps, and communicate with colleagues." />
      </Helmet>
      <AuthTabs />
    </>
  );
}
