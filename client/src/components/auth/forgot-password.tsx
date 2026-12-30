import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { passwordSchema, requestResetSchema } from "@shared/schema";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useState } from "react";
import { Mail, ArrowLeft } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import CodeEntry from "./code-entry";

interface ForgotPasswordProps {
  onBackToLogin: () => void;
}

const newPasswordSchema = z.object({
  password: passwordSchema,
  confirmPassword: z.string().min(1, "Confirm password is required"),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

export default function ForgotPassword({ onBackToLogin }: ForgotPasswordProps) {
  const { startPasswordReset, confirmPasswordReset } = useAuth();
  const [resetId, setResetId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailForm = useForm<z.infer<typeof requestResetSchema>>({
    resolver: zodResolver(requestResetSchema),
    defaultValues: { email: "" },
  });
  const passwordForm = useForm<z.infer<typeof newPasswordSchema>>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const sendCode = async () => {
    setResetId(await startPasswordReset(emailForm.getValues("email")));
  };

  const run = async (action: () => Promise<void>) => {
    setIsSubmitting(true);
    setError(null);
    try {
      await action();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Something went wrong. Please try again.");
      setCode(""); // Ready for another try
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      <div className="flex items-center mb-6">
        <Button
          variant="ghost"
          size="sm"
          onClick={onBackToLogin}
          className="p-0 mr-2"
          aria-label="Back to sign in"
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h2 className="text-lg font-medium">Reset Password</h2>
      </div>

      {resetId ? (
        <Form {...passwordForm}>
          <form
            onSubmit={passwordForm.handleSubmit(({ password }) => run(() => confirmPasswordReset(resetId, code, password)))}
            className="space-y-6"
          >
            <CodeEntry email={emailForm.getValues("email")} code={code} onCodeChange={setCode} onResend={sendCode} disabled={isSubmitting} />
            <p className="text-sm text-gray-600">No email? Check that this is the address you signed up with.</p>
            <FormField
              control={passwordForm.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>New password</FormLabel>
                  <FormControl>
                    <Input type="password" autoComplete="new-password" {...field} />
                  </FormControl>
                  <FormDescription className="text-xs text-gray-500">
                    Password must be at least 8 characters and include a number and symbol
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={passwordForm.control}
              name="confirmPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Confirm new password</FormLabel>
                  <FormControl>
                    <Input type="password" autoComplete="new-password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
            <Button type="submit" className="w-full" disabled={isSubmitting || code.length !== 6}>
              {isSubmitting ? "Saving..." : "Set new password"}
            </Button>
          </form>
        </Form>
      ) : (
        <Form {...emailForm}>
          <form onSubmit={emailForm.handleSubmit(() => run(sendCode))} className="space-y-6">
            <p className="text-sm text-gray-600">
              Enter your email address and we'll send you a code to reset your password.
            </p>
            <FormField
              control={emailForm.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email address</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Mail className="h-4 w-4 text-gray-400" />
                      </div>
                      <Input
                        placeholder="you@wmas.nhs.uk"
                        className="pl-10"
                        type="email"
                        autoComplete="email"
                        {...field}
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? "Sending..." : "Send code"}
            </Button>
          </form>
        </Form>
      )}
    </div>
  );
}
