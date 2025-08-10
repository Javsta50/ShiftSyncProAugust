import { useState, useEffect } from 'react';
import { X, AlertTriangle, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useLocation } from 'wouter';
import { useAuth } from '@/hooks/use-auth';

export default function WelcomePopup() {
  const [isVisible, setIsVisible] = useState(false);
  const [, setLocation] = useLocation();
  const { user } = useAuth();

  useEffect(() => {
    // Only show if user is authenticated
    if (!user) return;
    
    // Create user-specific key
    const userSpecificKey = `shiftsyncpro-welcome-shown-${user.id}`;
    const hasBeenShown = localStorage.getItem(userSpecificKey);
    
    if (!hasBeenShown) {
      // Show popup after a brief delay to ensure smooth dashboard load
      const timer = setTimeout(() => {
        setIsVisible(true);
      }, 500);
      
      return () => clearTimeout(timer);
    }
  }, [user]);

  const handleClose = () => {
    setIsVisible(false);
    // Mark as shown for this specific user
    if (user) {
      const userSpecificKey = `shiftsyncpro-welcome-shown-${user.id}`;
      localStorage.setItem(userSpecificKey, 'true');
    }
  };

  const handleGoToProfile = () => {
    setIsVisible(false);
    // Mark as shown for this specific user
    if (user) {
      const userSpecificKey = `shiftsyncpro-welcome-shown-${user.id}`;
      localStorage.setItem(userSpecificKey, 'true');
    }
    // Navigate to profile page
    setLocation('/profile');
  };

  if (!isVisible) {
    return null;
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-2xl mx-auto shadow-2xl border-2 border-red-200">
        <CardHeader className="pb-4 bg-red-50 rounded-t-lg">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xl font-bold flex items-center text-gray-900">
              👋 Welcome to ShiftSyncPro!
            </CardTitle>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleClose}
              className="h-8 w-8 rounded-full hover:bg-red-100"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          
          {/* Red Attention Banner */}
          <div className="flex items-center space-x-2 mt-3 p-3 bg-red-100 border border-red-300 rounded-lg">
            <AlertTriangle className="h-5 w-5 text-red-600 flex-shrink-0" />
            <p className="text-red-700 font-semibold text-sm">
              ATTENTION: Please read this important information before using ShiftSyncPro
            </p>
          </div>
        </CardHeader>
        
        <CardContent className="space-y-6 p-6">
          <div className="text-sm text-gray-700 space-y-4 leading-relaxed">
            <p className="text-base font-medium">
              Thanks for signing up! To get the most out of your experience, you need to understand how ShiftSyncPro works.
            </p>
            <p>
              <strong>Please go to your Profile section</strong> to read our comprehensive Guide and watch the short video tutorials which lead to our ShiftSyncPro YouTube channel.
            </p>
            <p>
              This will help you quickly understand how ShiftSyncPro works and how to find your shift swaps efficiently. Many users miss important features without reading the guide first.
            </p>
            <p className="text-xs text-gray-500 italic border-l-4 border-gray-300 pl-3">
              You can always revisit the Guide and tutorials at any time from the Profile section
            </p>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t">
            <Button 
              onClick={handleGoToProfile} 
              className="flex-1 bg-primary-600 hover:bg-primary-700 text-white"
            >
              <User className="mr-2 h-4 w-4" />
              Go to Profile & Read Guide
            </Button>
            <Button 
              onClick={handleClose} 
              variant="outline" 
              className="flex-1"
            >
              I'll Read Later
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}