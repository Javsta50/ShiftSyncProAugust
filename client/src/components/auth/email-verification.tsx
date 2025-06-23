import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Mail, RefreshCw, CheckCircle } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

export default function EmailVerification() {
  const { resendVerification, checkVerification, logout } = useAuth();
  const [isResending, setIsResending] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  const handleResendVerification = async () => {
    setIsResending(true);
    try {
      await resendVerification();
    } finally {
      setIsResending(false);
    }
  };

  const handleCheckVerification = async () => {
    setIsChecking(true);
    try {
      await checkVerification();
    } finally {
      setIsChecking(false);
    }
  };

  const handleLogout = async () => {
    await logout();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 bg-blue-100 rounded-full flex items-center justify-center">
            <Mail className="h-6 w-6 text-blue-600" />
          </div>
          <h2 className="mt-6 text-3xl font-bold text-gray-900">
            Check your email
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            We've sent a verification link to your NHS email address
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-center">Email Verification Required</CardTitle>
            <CardDescription className="text-center">
              Please check your email and click the verification link to continue.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert>
              <Mail className="h-4 w-4" />
              <AlertDescription>
                <strong>Important:</strong> You must verify your NHS email address before you can access ShiftSync. 
                Check your inbox and spam folder for the verification email.
              </AlertDescription>
            </Alert>

            <div className="space-y-3">
              <Button 
                onClick={handleCheckVerification} 
                className="w-full"
                disabled={isChecking}
              >
                {isChecking ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Checking...
                  </>
                ) : (
                  <>
                    <CheckCircle className="mr-2 h-4 w-4" />
                    I've verified my email
                  </>
                )}
              </Button>

              <Button 
                variant="outline" 
                onClick={handleResendVerification}
                className="w-full"
                disabled={isResending}
              >
                {isResending ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Mail className="mr-2 h-4 w-4" />
                    Resend verification email
                  </>
                )}
              </Button>
            </div>

            <div className="text-center pt-4">
              <Button 
                variant="ghost" 
                onClick={handleLogout}
                className="text-sm text-gray-500 hover:text-gray-700"
              >
                Sign out and try different account
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="text-center text-sm text-gray-500">
          <p>
            Having trouble? Check your spam folder or contact support if you don't receive the email within a few minutes.
          </p>
        </div>
      </div>
    </div>
  );
}