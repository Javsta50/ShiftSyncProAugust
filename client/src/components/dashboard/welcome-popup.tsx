import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const WELCOME_POPUP_KEY = 'shiftsyncpro-welcome-shown';

export default function WelcomePopup() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Check if popup has been shown before
    const hasBeenShown = localStorage.getItem(WELCOME_POPUP_KEY);
    
    if (!hasBeenShown) {
      // Show popup after a brief delay to ensure smooth dashboard load
      const timer = setTimeout(() => {
        setIsVisible(true);
      }, 500);
      
      return () => clearTimeout(timer);
    }
  }, []);

  const handleClose = () => {
    setIsVisible(false);
    // Mark as shown so it won't appear again
    localStorage.setItem(WELCOME_POPUP_KEY, 'true');
  };

  if (!isVisible) {
    return null;
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-md mx-auto shadow-lg">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-semibold flex items-center">
              👋 Welcome to ShiftSyncPro!
            </CardTitle>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleClose}
              className="h-8 w-8 rounded-full"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-sm text-gray-700 space-y-3">
            <p>
              Thanks for signing up. To get the most out of your experience, please take a moment to read our Guide section, and feel free to watch the short video tutorials on your Profile page which lead to our Shiftsyncpro youtube channel.
            </p>
            <p>
              This will help you quickly understand how ShiftSyncPro works and how to find your shift swaps efficiently.
            </p>
            <p className="text-xs text-gray-500 italic">
              (You can always revisit these at any time from the profile section)
            </p>
          </div>
          <div className="flex justify-end pt-2">
            <Button onClick={handleClose} className="w-full">
              Got it
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}