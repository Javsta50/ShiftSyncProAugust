import { Switch, Route, useLocation } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Auth from "@/pages/auth";
import Dashboard from "@/pages/dashboard";
import Calendar from "@/pages/calendar";
import SwapRequests from "@/pages/swap-requests";
import Messages from "@/pages/messages";
import ProfilePage from "@/pages/profile";
import Header from "@/components/layout/header";
import { AuthProvider } from "@/hooks/use-auth";
import { useEffect } from "react";

function Router() {
  const [location] = useLocation();
  
  return (
    <Switch>
      <Route path="/" component={Auth} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/calendar" component={Calendar} />
      <Route path="/swap-requests" component={SwapRequests} />
      <Route path="/messages" component={Messages} />
      <Route path="/messages/:id" component={Messages} />
      <Route path="/profile" component={ProfilePage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const [location] = useLocation();
  
  // Check if current location is auth page
  const isAuthPage = location === "/" || location === "/forgot-password";
  
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <div className="min-h-screen flex flex-col">
            {!isAuthPage && <Header />}
            <main className={`flex-1 ${!isAuthPage ? 'pt-16' : ''}`}>
              <Router />
            </main>
            <Toaster />
          </div>
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
