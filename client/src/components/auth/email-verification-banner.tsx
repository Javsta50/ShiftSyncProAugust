import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Mail, AlertTriangle, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface EmailVerificationBannerProps {
  user: {
    id: number;
    email: string;
    firstName: string;
    emailVerified?: boolean;
  };
  onVerificationComplete?: () => void;
}

export default function EmailVerificationBanner({ user, onVerificationComplete }: EmailVerificationBannerProps) {
  const [isResending, setIsResending] = useState(false);
  const { toast } = useToast();

  // Don't show banner if email is already verified
  if (user.emailVerified) return null;

  const handleResendVerification = async () => {
    setIsResending(true);
    try {
      await fetch("/api/auth/resend-verification", {
        method: "POST",
        body: JSON.stringify({ email: user.email }),
        headers: { "Content-Type": "application/json" },
        credentials: "include"
      });
      
      toast({
        title: "Verification email sent",
        description: "Please check your email for the verification link.",
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Failed to resend email",
        description: error.message || "Please try again later.",
      });
    } finally {
      setIsResending(false);
    }
  };

  return (
    <Alert className="mb-6 border-amber-200 bg-amber-50">
      <AlertTriangle className="h-4 w-4 text-amber-600" />
      <AlertDescription className="text-amber-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4" />
            <span>
              <strong>Email verification required.</strong> Please check your email ({user.email}) and click the verification link to access all features.
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleResendVerification}
            disabled={isResending}
            className="border-amber-300 text-amber-700 hover:bg-amber-100"
          >
            {isResending ? "Sending..." : "Resend Email"}
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}