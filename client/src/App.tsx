import { Switch, Route, useLocation } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Auth from "@/pages/auth";
import Dashboard from "@/pages/dashboard";
import Calendar from "@/pages/calendar";
import CalendarDemo from "@/pages/calendar-demo"; // Import the demo page
import SwapRequests from "@/pages/swap-requests";
import Messages from "@/pages/messages";
import ProfilePage from "@/pages/profile";
import Header from "@/components/layout/header";
import MobileNavigation from "@/components/layout/mobile-navigation";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { FirebaseAuthProvider, useFirebaseAuth } from "@/hooks/use-firebase-auth";
import { useEffect } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import EmailVerification from "@/components/auth/email-verification";

function ProtectedRoute({ component: Component, path }: { component: React.ComponentType, path: string }) {
  return (
    <Route 
      path={path}
      component={() => {
        const { isAuthenticated, isLoading } = useAuth();
        const { firebaseUser, isFirebaseLoading } = useFirebaseAuth();
        
        if (isLoading || isFirebaseLoading) {
          return (
            <div className="flex items-center justify-center h-screen">
              <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full"></div>
            </div>
          );
        }
        
        // Check Firebase authentication and email verification
        if (firebaseUser && !firebaseUser.emailVerified) {
          return <EmailVerification onVerificationComplete={() => window.location.reload()} />;
        }
        
        if (!isAuthenticated) {
          return <Auth />;
        }
        
        return <Component />;
      }}
    />
  );
}

function Router() {
  const [location] = useLocation();
  
  return (
    <Switch>
      <Route path="/" component={Auth} />
      <Route path="/calendar-demo" component={CalendarDemo} />
      <ProtectedRoute path="/dashboard" component={Dashboard} />
      <ProtectedRoute path="/calendar" component={Calendar} />
      <ProtectedRoute path="/swap-requests" component={SwapRequests} />
      <ProtectedRoute path="/messages" component={Messages} />
      <ProtectedRoute path="/messages/:id" component={Messages} />
      <ProtectedRoute path="/profile" component={ProfilePage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const [location] = useLocation();
  const isMobile = useIsMobile();
  
  // Check if current location is auth page or our special demo page
  const isAuthPage = location === "/" || location === "/forgot-password" || location === "/calendar-demo";
  
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <FirebaseAuthProvider>
          <TooltipProvider>
            <div className="min-h-screen flex flex-col">
              {!isAuthPage && <Header />}
              <main className={`flex-1 ${!isAuthPage ? 'pt-16' : ''} ${isMobile && !isAuthPage ? 'pb-16' : ''}`}>
                <Router />
              </main>
              {!isAuthPage && isMobile && <MobileNavigation />}
              <Toaster />
            </div>
          </TooltipProvider>
        </FirebaseAuthProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
