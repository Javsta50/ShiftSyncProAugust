import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useFirebaseAuth } from "@/hooks/use-firebase-auth";
import { useToast } from "@/hooks/use-toast";
import { Mail, RefreshCw, CheckCircle, AlertCircle } from "lucide-react";

interface EmailVerificationProps {
  onVerificationComplete: () => void;
}

export default function EmailVerification({ onVerificationComplete }: EmailVerificationProps) {
  const { firebaseUser, resendVerificationEmail, checkEmailVerification } = useFirebaseAuth();
  const { toast } = useToast();
  const [isChecking, setIsChecking] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [lastResendTime, setLastResendTime] = useState<Date | null>(null);
  const [countdown, setCountdown] = useState(0);

  // Auto-check verification status every 5 seconds
  useEffect(() => {
    const interval = setInterval(async () => {
      if (firebaseUser && !firebaseUser.emailVerified) {
        const isVerified = await checkEmailVerification();
        if (isVerified) {
          toast({
            title: "Email verified successfully!",
            description: "You can now access the application.",
          });
          onVerificationComplete();
        }
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [firebaseUser, checkEmailVerification, onVerificationComplete, toast]);

  // Countdown timer for resend button
  useEffect(() => {
    if (lastResendTime && countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown, lastResendTime]);

  const handleManualCheck = async () => {
    setIsChecking(true);
    try {
      const isVerified = await checkEmailVerification();
      if (isVerified) {
        toast({
          title: "Email verified successfully!",
          description: "You can now access the application.",
        });
        onVerificationComplete();
      } else {
        toast({
          variant: "destructive",
          title: "Email not yet verified",
          description: "Please check your email and click the verification link first.",
        });
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Verification check failed",
        description: "Please try again in a moment.",
      });
    } finally {
      setIsChecking(false);
    }
  };

  const handleResendEmail = async () => {
    if (countdown > 0) return;

    setIsResending(true);
    try {
      const result = await resendVerificationEmail();
      if (result.success) {
        setLastResendTime(new Date());
        setCountdown(60); // 60 second cooldown
      } else {
        toast({
          variant: "destructive",
          title: "Failed to resend email",
          description: result.error || "Please try again later.",
        });
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to resend email",
        description: "Please try again later.",
      });
    } finally {
      setIsResending(false);
    }
  };

  if (!firebaseUser) {
    return null;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-yellow-100">
              <Mail className="h-6 w-6 text-yellow-600" />
            </div>
            <CardTitle className="mt-6 text-2xl font-bold text-gray-900">
              Verify Your Email
            </CardTitle>
            <CardDescription className="mt-2 text-sm text-gray-600">
              We've sent a verification email to{" "}
              <span className="font-medium text-gray-900">{firebaseUser.email}</span>
            </CardDescription>
          </CardHeader>
          
          <CardContent className="space-y-6">
            <div className="bg-red-50 border border-red-200 rounded-md p-4">
              <div className="flex">
                <div className="flex-shrink-0">
                  <AlertCircle className="h-5 w-5 text-red-400" />
                </div>
                <div className="ml-3">
                  <h3 className="text-sm font-medium text-red-800">
                    Email verification required - Access blocked
                  </h3>
                  <div className="mt-2 text-sm text-red-700">
                    <p>
                      <strong>You must verify your email before accessing ShiftSyncPro.</strong>
                    </p>
                    <p className="mt-1">
                      Check your email inbox and click the verification link. This screen will not disappear until verification is complete.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <Button
                onClick={handleManualCheck}
                disabled={isChecking}
                className="w-full"
                variant="default"
              >
                {isChecking ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Checking verification...
                  </>
                ) : (
                  <>
                    <CheckCircle className="mr-2 h-4 w-4" />
                    I've verified my email
                  </>
                )}
              </Button>

              <Button
                onClick={handleResendEmail}
                disabled={isResending || countdown > 0}
                variant="outline"
                className="w-full"
              >
                {isResending ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Sending email...
                  </>
                ) : countdown > 0 ? (
                  `Resend email in ${countdown}s`
                ) : (
                  <>
                    <Mail className="mr-2 h-4 w-4" />
                    Resend verification email
                  </>
                )}
              </Button>
            </div>

            <div className="text-sm text-gray-500 text-center">
              <p>
                Can't find the email? Check your spam folder or contact your IT administrator.
              </p>
              <p className="mt-2">
                The verification link will expire in 24 hours.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}