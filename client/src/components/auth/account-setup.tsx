import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RefreshCw } from "lucide-react";

interface AccountSetupProps {
  onSetupComplete: () => void;
}

export default function AccountSetup({ onSetupComplete }: AccountSetupProps) {  
  // BETA MODE: Reduced timer to 2 seconds for faster beta testing experience
  useEffect(() => {
    const timer = setTimeout(() => {
      console.log("BETA MODE: Account setup completing after 2 seconds");
      onSetupComplete();
    }, 2000);

    return () => clearTimeout(timer);
  }, [onSetupComplete]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto flex items-center justify-center mb-6">
              <div className="bg-white p-3 rounded-full shadow-lg">
                <RefreshCw className="h-8 w-8 text-primary-600" />
              </div>
            </div>
            <CardTitle className="text-2xl font-bold text-gray-900">
              ShiftSyncPro
            </CardTitle>
          </CardHeader>
          
          <CardContent className="space-y-6 text-center">
            <div className="space-y-4">
              <h2 className="text-lg font-medium text-gray-900">
                Thanks for signing up!
              </h2>
              
              <p className="text-sm text-gray-600">
                Welcome to the ShiftSyncPro Beta! Your account is being set up and you'll have immediate access to all features.
              </p>

              {/* Loading animation */}
              <div className="flex justify-center items-center py-8">
                <div className="flex space-x-2">
                  <div className="w-3 h-3 bg-primary-600 rounded-full animate-bounce"></div>
                  <div className="w-3 h-3 bg-primary-600 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                  <div className="w-3 h-3 bg-primary-600 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                </div>
              </div>

              <p className="text-xs text-gray-500">
                Setting up your account...
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}