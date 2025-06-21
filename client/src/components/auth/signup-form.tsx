import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { insertUserSchema } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";
import { useFirebaseAuth } from "@/hooks/use-firebase-auth";
import { useState } from "react";
import { Eye, EyeOff, Mail, Lock, User, IdCard } from "lucide-react";
import EmailVerification from "./email-verification";
import { useToast } from "@/hooks/use-toast";

export default function SignupForm() {
  const { register, isLoading } = useAuth();
  const { registerWithFirebase, checkEmailVerification } = useFirebaseAuth();
  const { toast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showEmailVerification, setShowEmailVerification] = useState(false);
  
  // Extended schema with password confirmation and required fields
  const formSchema = insertUserSchema.extend({
    confirmPassword: z.string().min(1, "Confirm password is required"),
    paramedicBase: z.string().min(1, "Paramedic base is required"),
  }).refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });
  
  // Form setup
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      paramedicId: "",
      clinicalGrade: undefined,
      paramedicBase: "",
      username: "",
      password: "",
      confirmPassword: "",
    },
  });
  
  // Helper function to map paramedic base to hub
  const mapParamedicBaseToHub = (paramedicBase: string) => {
    // Map paramedic bases to their corresponding hubs (using valid enum values)
    const hubMapping: Record<string, "Coventry Hub" | "Dudley Hub" | "Erdington Hub" | "Hollymoor Hub" | "Lichfield Hub" | "Sandwell Hub" | "Shrewsbury Hub" | "Stoke Hub" | "Warwick Hub" | "Willenhall Hub"> = {
      "Bromsgrove Hub": "Coventry Hub",
      "Coventry Hub": "Coventry Hub", 
      "Dudley Hub": "Dudley Hub",
      "Erdington Hub": "Erdington Hub",
      "Hollymoor Hub": "Hollymoor Hub",
      "Lichfield Hub": "Lichfield Hub",
      "Sandwell Hub": "Sandwell Hub", 
      "Shrewsbury Hub": "Shrewsbury Hub",
      "Stoke Hub": "Stoke Hub",
      "Warwick Hub": "Warwick Hub",
      "Willenhall Hub": "Willenhall Hub",
      "Worcester Hub": "Coventry Hub"
    };
    
    return hubMapping[paramedicBase] || "Coventry Hub";
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    try {
      // Clear any previous server errors
      form.clearErrors();
      
      // First, register with Firebase and send verification email
      const firebaseResult = await registerWithFirebase(values.email, values.password);
      
      if (!firebaseResult.success) {
        throw new Error(firebaseResult.error);
      }
      
      if (firebaseResult.requiresVerification) {
        // Show email verification screen instead of proceeding to database registration
        setShowEmailVerification(true);
        return;
      }
      
      // If email is already verified (unlikely on first registration), proceed with database registration
      const { confirmPassword, ...userData } = values;
      const hubAssignment = mapParamedicBaseToHub(userData.paramedicBase);
      
      const completeUserData = {
        ...userData,
        hub: hubAssignment as any,
        activelySeekingSwaps: false,
        swapUrgency: "none" as const,
      };
      
      await register(completeUserData);
    } catch (error: any) {
      // Handle field-specific errors from server
      if (error.field) {
        form.setError(error.field as keyof typeof values, {
          type: "server",
          message: error.message
        });
      }
      // Error toast is handled by the mutation's onError callback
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
      
      // After email verification, complete the database registration
      const values = form.getValues();
      const { confirmPassword, ...userData } = values;
      const hubAssignment = mapParamedicBaseToHub(userData.paramedicBase);
      
      const completeUserData = {
        ...userData,
        hub: hubAssignment as any,
        activelySeekingSwaps: false,
        swapUrgency: "none" as const,
      };
      
      await register(completeUserData);
      setShowEmailVerification(false);
    } catch (error: any) {
      console.error("Database registration error:", error);
      toast({
        variant: "destructive",
        title: "Registration failed",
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
        <div className="grid grid-cols-1 gap-y-6 gap-x-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="firstName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>First name</FormLabel>
                <FormControl>
                  <Input placeholder="First name" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          
          <FormField
            control={form.control}
            name="lastName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Last name</FormLabel>
                <FormControl>
                  <Input placeholder="Last name" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        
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
                    placeholder="Enter your email address" 
                    className="pl-10" 
                    type="email"
                    autoComplete="email"
                    {...field} 
                    onChange={(e) => {
                      field.onChange(e);
                      // Auto-set username to match email
                      form.setValue("username", e.target.value);
                    }}
                  />
                </div>
              </FormControl>
              <FormMessage />
              {/* Show helper text for email requirement */}
              {field.value && !field.value.endsWith("@wmas.nhs.uk") && (
                <p className="text-sm text-red-600 mt-1">
                  Please sign up with your NHS email
                </p>
              )}
            </FormItem>
          )}
        />
        
        <FormField
          control={form.control}
          name="paramedicId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Paramedic ID</FormLabel>
              <FormControl>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <IdCard className="h-4 w-4 text-gray-400" />
                  </div>
                  <Input 
                    placeholder="Enter your ID number" 
                    className="pl-10"
                    maxLength={8}
                    {...field}
                    onChange={(e) => {
                      // Only allow numbers and limit to 8 characters
                      const value = e.target.value.replace(/\D/g, '').slice(0, 8);
                      field.onChange(value);
                    }}
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        
        <FormField
          control={form.control}
          name="clinicalGrade"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Clinical Grade</FormLabel>
              <Select 
                onValueChange={field.onChange} 
                defaultValue={field.value}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select your clinical grade" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="student_paramedic">Student Paramedic</SelectItem>
                  <SelectItem value="technician">Technician</SelectItem>
                  <SelectItem value="paramedic">Paramedic</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        
        <FormField
          control={form.control}
          name="paramedicBase"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Paramedic Base</FormLabel>
              <Select 
                onValueChange={field.onChange} 
                defaultValue={field.value}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select your paramedic base" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="Bromsgrove Hub">Bromsgrove Hub</SelectItem>
                  <SelectItem value="Coventry Hub">Coventry Hub</SelectItem>
                  <SelectItem value="Dudley Hub">Dudley Hub</SelectItem>
                  <SelectItem value="Erdington Hub">Erdington Hub</SelectItem>
                  <SelectItem value="Hollymoor Hub">Hollymoor Hub</SelectItem>
                  <SelectItem value="Lichfield Hub">Lichfield Hub</SelectItem>
                  <SelectItem value="Sandwell Hub">Sandwell Hub</SelectItem>
                  <SelectItem value="Shrewsbury Hub">Shrewsbury Hub</SelectItem>
                  <SelectItem value="Stoke Hub">Stoke Hub</SelectItem>
                  <SelectItem value="Warwick Hub">Warwick Hub</SelectItem>
                  <SelectItem value="Willenhall Hub">Willenhall Hub</SelectItem>
                  <SelectItem value="Worcester Hub">Worcester Hub</SelectItem>
                </SelectContent>
              </Select>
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
                    autoComplete="new-password"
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
              <FormDescription className="text-xs text-gray-500">
                Password must be at least 8 characters and include a number and symbol
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        
        <FormField
          control={form.control}
          name="confirmPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Confirm Password</FormLabel>
              <FormControl>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-4 w-4 text-gray-400" />
                  </div>
                  <Input
                    type={showConfirmPassword ? "text" : "password"}
                    className="pl-10 pr-10"
                    placeholder="••••••••"
                    {...field}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  >
                    {showConfirmPassword ? (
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
        
        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? "Creating account..." : "Create account"}
        </Button>
      </form>
    </Form>
  );
}
