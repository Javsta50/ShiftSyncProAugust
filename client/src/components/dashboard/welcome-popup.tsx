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
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[60] p-4">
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
              Hi, thanks for signing up to try ShiftSyncPro! 👋
            </p>
            <div>
              <p className="font-semibold text-amber-700 mb-2">⚠️ Before searching for swaps:</p>
              <ol className="list-none space-y-3 ml-1">
                <li>
                  <span className="font-semibold">1️⃣ Turn on the "Seeking swaps" switch at the bottom left of any page</span>
                  <span className="text-gray-600"> so other clinicians can see you.</span>
                </li>
                <li>
                  <span className="font-semibold">2️⃣ Add availability to your calendar:</span>
                  <ul className="list-disc ml-6 mt-1 text-gray-600">
                    <li>At least one Seeking Coverage shift</li>
                    <li>At least one Available Off Day</li>
                  </ul>
                </li>
                <li>
                  <span className="font-semibold">3️⃣ Go to Home → Browse by Hub → View Clinicians</span>
                  <p className="text-gray-600 mt-1">Look for:</p>
                  <ul className="list-disc ml-6 text-gray-600">
                    <li>Seeking Coverage shifts you can work</li>
                    <li>Available Off Day matches</li>
                  </ul>
                </li>
              </ol>
            </div>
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