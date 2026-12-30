import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";

const RESEND_SECONDS = 60;

interface CodeEntryProps {
  email: string;
  code: string;
  onCodeChange: (code: string) => void;
  /** Sends a new code. Throws an error to show if it can't. */
  onResend: () => Promise<void>;
  disabled?: boolean;
}

/** Tells people where their code went, and lets them enter it or get another. */
export default function CodeEntry({ email, code, onCodeChange, onResend, disabled }: CodeEntryProps) {
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const [isResending, setIsResending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft(secondsLeft - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const handleResend = async () => {
    setIsResending(true);
    setMessage(null);
    try {
      await onResend();
      onCodeChange("");
      setSecondsLeft(RESEND_SECONDS);
      setMessage("We've sent a new code. Older codes won't work.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Couldn't send a new code.");
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600">
        We've emailed <span className="font-medium text-gray-900">{email}</span>. Enter the
        6-digit code from that email. It expires in 10 minutes, and may be in your junk folder.
      </p>
      <InputOTP
        maxLength={6}
        value={code}
        onChange={onCodeChange}
        disabled={disabled}
        autoFocus
        autoComplete="one-time-code"
        inputMode="numeric"
        pattern="^[0-9]*$"
        aria-label="6-digit code"
        containerClassName="justify-center"
      >
        <InputOTPGroup>
          {[0, 1, 2, 3, 4, 5].map((index) => <InputOTPSlot key={index} index={index} />)}
        </InputOTPGroup>
      </InputOTP>
      <div className="text-center">
        <Button type="button" variant="link" size="sm" onClick={handleResend} disabled={disabled || isResending || secondsLeft > 0}>
          {isResending ? "Sending..." : secondsLeft > 0 ? `Send a new code in ${secondsLeft}s` : "Send a new code"}
        </Button>
        {message && <p className="text-sm text-gray-600" role="status">{message}</p>}
      </div>
    </div>
  );
}
