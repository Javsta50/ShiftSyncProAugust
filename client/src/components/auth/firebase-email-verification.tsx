import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Mail, ArrowLeft, RefreshCw, CheckCircle, AlertCircle } from "lucide-react";
import { useFirebaseAuth } from "@/hooks/use-firebase-auth";
import { reload } from "firebase/auth";

interface FirebaseEmailVerificationProps {
  onBack: () => void;
}

export default function FirebaseEmailVerification({ onBack }: FirebaseEmailVerificationProps) {
  const [isCheckingVerification, setIsCheckingVerification] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const { firebaseUser, resendVerification, isEmailVerified, pendingRegistrationData } = useFirebaseAuth();

  const handleResendVerification = async () => {
    setIsResending(true);
    try {
      await resendVerification();
    } catch (error) {
      // Error handled by auth context
    } finally {
      setIsResending(false);
    }
  };

  const handleCheckVerification = async () => {
    if (!firebaseUser) return;
    
    setIsCheckingVerification(true);
    try {
      // Reload the user to get the latest verification status
      await reload(firebaseUser);
      
      if (firebaseUser.emailVerified) {
        // Verification successful, check if we need to complete registration
        if (pendingRegistrationData) {
          // This will trigger the auth state change and complete backend registration
          console.log('Email verified, completing registration...');
        }
        // Redirect to login/dashboard
        onBack();
      }
    } catch (error) {
      console.error("Error checking verification:", error);
    } finally {
      setIsCheckingVerification(false);
    }
  };

  // Auto-check verification status periodically
  useEffect(() => {
    if (!firebaseUser || isEmailVerified) return;

    const interval = setInterval(async () => {
      try {
        await reload(firebaseUser);
        if (firebaseUser.emailVerified) {
          clearInterval(interval);
          if (pendingRegistrationData) {
            console.log('Email verified, completing registration...');
          }
          onBack();
        }
      } catch (error) {
        console.error("Auto-check verification error:", error);
      }
    }, 5000); // Check every 5 seconds

    return () => clearInterval(interval);
  }, [firebaseUser, isEmailVerified, onBack]);

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <div className="flex items-center gap-3 mb-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={onBack}
            className="p-2"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-blue-600" />
            <h2 className="text-2xl font-bold">Verify Your Email</h2>
          </div>
        </div>
        <p className="text-gray-600">
          Check your email for a verification link to complete your registration.
        </p>
      </div>

      <Alert>
        <Mail className="h-4 w-4" />
        <AlertDescription>
          We've sent a verification email to <strong>{firebaseUser?.email}</strong>. 
          Click the link in the email to verify your account and access ShiftSyncPro.
        </AlertDescription>
      </Alert>

      <div className="text-center space-y-4">
        <p className="text-sm text-gray-600">
          After clicking the verification link, use the button below to continue.
        </p>
        
        <Button
          onClick={handleCheckVerification}
          disabled={isCheckingVerification}
          className="w-full"
        >
          {isCheckingVerification ? (
            <>
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              Checking...
            </>
          ) : (
            <>
              <CheckCircle className="h-4 w-4 mr-2" />
              I've Verified My Email
            </>
          )}
        </Button>

        <div className="text-sm text-gray-500">
          <p>Didn't receive the email? Check your spam folder or:</p>
        </div>
        
        <Button
          variant="outline"
          onClick={handleResendVerification}
          disabled={isResending}
          className="w-full"
        >
          {isResending ? (
            <>
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              Sending...
            </>
          ) : (
            <>
              <RefreshCw className="h-4 w-4 mr-2" />
              Resend Verification Email
            </>
          )}
        </Button>
      </div>

      <Alert className="border-yellow-200 bg-yellow-50">
        <AlertCircle className="h-4 w-4 text-yellow-600" />
        <AlertDescription className="text-yellow-800">
          <strong>Important:</strong> You must verify your email address before you can access ShiftSyncPro. 
          The verification link will expire in 24 hours.
        </AlertDescription>
      </Alert>

      <div className="text-center">
        <Button
          variant="ghost"
          onClick={onBack}
          className="text-sm text-gray-600 hover:text-gray-900"
        >
          Back to Sign In
        </Button>
      </div>
    </div>
  );
}