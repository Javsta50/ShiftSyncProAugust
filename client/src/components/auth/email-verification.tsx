import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Mail, ArrowLeft, RefreshCw } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

interface EmailVerificationProps {
  onBack: () => void;
  emailToVerify?: string;
}

export default function EmailVerification({ onBack, emailToVerify }: EmailVerificationProps) {
  const [email, setEmail] = useState(emailToVerify || "");
  const [showResendForm, setShowResendForm] = useState(false);
  const { resendVerification, isLoading } = useAuth();

  const handleResendVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    
    await resendVerification(email);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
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
              <CardTitle className="text-2xl">Verify Your Email</CardTitle>
            </div>
          </div>
          <CardDescription>
            Please check your email for a verification link to complete your registration.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Alert>
            <Mail className="h-4 w-4" />
            <AlertDescription>
              We've sent a verification email to your NHS email address. Click the link in the email to verify your account and start using ShiftSyncPro.
            </AlertDescription>
          </Alert>

          <div className="text-center space-y-4">
            <p className="text-sm text-gray-600">
              Didn't receive the email? Check your spam folder or request a new verification email.
            </p>
            
            {!showResendForm ? (
              <Button
                variant="outline"
                onClick={() => setShowResendForm(true)}
                className="w-full"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Resend Verification Email
              </Button>
            ) : (
              <form onSubmit={handleResendVerification} className="space-y-4">
                <div>
                  <Input
                    type="email"
                    placeholder="Enter your NHS email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full"
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowResendForm(false)}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isLoading || !email.trim()}
                    className="flex-1"
                  >
                    {isLoading ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      "Send Email"
                    )}
                  </Button>
                </div>
              </form>
            )}
          </div>

          <div className="text-center">
            <Button
              variant="ghost"
              onClick={onBack}
              className="text-sm text-gray-600 hover:text-gray-900"
            >
              Back to Sign In
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}