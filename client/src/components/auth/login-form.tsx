import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { loginSchema } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";
import { useFirebaseAuth } from "@/hooks/use-firebase-auth";
import { useState } from "react";
import { Eye, EyeOff, Mail, Lock, Phone, Mail as MailIcon } from "lucide-react";
import EmailVerification from "./email-verification";
import { useToast } from "@/hooks/use-toast";

interface LoginFormProps {
  onForgotPasswordClick: () => void;
}

export default function LoginForm({ onForgotPasswordClick }: LoginFormProps) {
  const { login, isLoading } = useAuth();
  const { loginWithFirebase, checkEmailVerification } = useFirebaseAuth();
  const { toast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [showEmailVerification, setShowEmailVerification] = useState(false);
  
  // Form validation schema
  const formSchema = loginSchema;
  
  // Form setup
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });
  
  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    try {
      // First, authenticate with Firebase
      const firebaseResult = await loginWithFirebase(values.email, values.password);
      
      if (!firebaseResult.success) {
        throw new Error(firebaseResult.error);
      }
      
      if (firebaseResult.requiresVerification) {
        // Show email verification screen if email is not verified
        setShowEmailVerification(true);
        return;
      }
      
      // If Firebase authentication successful and email verified, proceed with app login
      await login(values);
    } catch (error: any) {
      // Let the useAuth login mutation handle the error display
      await login(values);
    }
  };

  const handleVerificationComplete = async () => {
    try {
      // First verify that Firebase email is actually verified
      const isActuallyVerified = await checkEmailVerification();
      
      if (!isActuallyVerified) {
        toast({
          variant: "destructive",
          title: "Email not verified",
          description: "Please verify your email before proceeding.",
        });
        return;
      }
      
      // After email verification, proceed with app login
      const values = form.getValues();
      await login(values);
      setShowEmailVerification(false);
    } catch (error: any) {
      console.error("Login verification error:", error);
      toast({
        variant: "destructive",
        title: "Login failed",
        description: "Please try again or contact support.",
      });
    }
  };

  if (showEmailVerification) {
    return <EmailVerification onVerificationComplete={handleVerificationComplete} />;
  }
  
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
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
                    placeholder="you@example.com"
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
        
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Password</FormLabel>
              <FormControl>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-4 w-4 text-gray-400" />
                  </div>
                  <Input
                    type={showPassword ? "text" : "password"}
                    className="pl-10 pr-10"
                    placeholder="••••••••"
                    autoComplete="current-password"
                    {...field}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4 text-gray-400" />
                    ) : (
                      <Eye className="h-4 w-4 text-gray-400" />
                    )}
                  </Button>
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <Checkbox id="remember-me" />
            <label htmlFor="remember-me" className="ml-2 block text-sm text-gray-700">
              Remember me
            </label>
          </div>
          
          <div className="text-sm">
            <Button
              variant="link"
              className="font-medium text-primary-600 hover:text-primary-500 p-0"
              onClick={onForgotPasswordClick}
              type="button"
            >
              Forgot your password?
            </Button>
          </div>
        </div>
        
        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? "Signing in..." : "Sign in"}
        </Button>
        
        {/* Alternative login options removed as requested */}
      </form>
    </Form>
  );
}
