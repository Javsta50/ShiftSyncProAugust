import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { 
  CalendarDays, 
  ChevronLeft, 
  Edit, 
  MapPin, 
  Pencil,
  User,
  Mail,
  Phone,
  AlertCircle,
  Clock,
  Check,
  Info,
  Trash2,
  Bell,
  Lightbulb,
  Home,
  RefreshCw
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { format } from "date-fns";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useLocation } from "wouter";

// Profile form schema
const profileFormSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Invalid email address"),
  paramedicBase: z.string().min(1, "Paramedic base is required"),
  clinicalGrade: z.enum([
    "student_paramedic", 
    "technician", 
    "paramedic",
  ], {
    required_error: "Please select a clinical grade",
  }),
  activelySeekingSwaps: z.boolean().default(false),
  swapUrgency: z.enum(["urgent", "none", "not_available"], {
    required_error: "Please select swap urgency level",
  }).default("none"),
  experience: z.string().optional(),
  paramedicId: z.string()
    .length(8, "Paramedic ID must be exactly 8 digits")
    .regex(/^\d+$/, "Paramedic ID must contain only numbers"),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [isEditingPersonal, setIsEditingPersonal] = useState(false);
  const [isEditingResume, setIsEditingResume] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  
  // List of West Midlands Ambulance Service hubs
  const ambulanceHubs = [
    "Bromsgrove Hub",
    "Coventry Hub",
    "Dudley Hub",
    "Erdington Hub",
    "Hollymoor Hub",
    "Lichfield Hub",
    "Sandwell Hub",
    "Shrewsbury Hub",
    "Stoke Hub",
    "Warwick Hub",
    "Willenhall Hub",
    "Worcester Hub"
  ];

  // Default form values
  const defaultValues: Partial<ProfileFormValues> = {
    firstName: user?.firstName || "",
    lastName: user?.lastName || "",
    email: user?.email || "",
    paramedicBase: user?.paramedicBase || "",
    clinicalGrade: user?.clinicalGrade || "paramedic",
    activelySeekingSwaps: user?.activelySeekingSwaps || false,
    swapUrgency: (user?.swapUrgency === "urgent" || user?.swapUrgency === "not_available" ? user.swapUrgency : "none"),
    experience: user?.experience || "",
    paramedicId: user?.paramedicId || "",
  };

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues,
  });

  const onSubmit = async (data: ProfileFormValues) => {
    try {
      // Update the user profile via API
      await apiRequest("PATCH", "/api/profile", data);
      
      toast({
        title: "Profile updated",
        description: "Your profile information has been saved",
      });
      
      setIsEditingPersonal(false);
      setIsEditingResume(false);
      
      // Refresh user data after update
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error updating profile",
        description: error.message || "Something went wrong, please try again",
      });
    }
  };

  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    try {
      await apiRequest("DELETE", "/api/profile");
      
      toast({
        title: "Account deleted",
        description: "Your account and all data have been permanently deleted",
      });
      
      // Navigate to login page
      navigate("/");
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error deleting account",
        description: error.message || "Something went wrong, please try again",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // Clinical grade display name mapping
  const clinicalGradeDisplay: Record<string, string> = {
    student_paramedic: "Student Paramedic",
    technician: "Technician",
    paramedic: "Paramedic"
  };

  return (
    <div className="container py-8 max-w-2xl mx-auto">
      <div className="flex items-center mb-6">
        <Button variant="ghost" size="icon" className="mr-2">
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-2xl font-bold text-center flex-1 pr-8">My Profile</h1>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <div className="space-y-6">
            {/* Personal Information Card */}
            <Card>
              <CardHeader className="pb-3 flex flex-row items-center justify-between">
                <CardTitle className="text-xl">Personal</CardTitle>
                <Button 
                  type="button" 
                  size="icon" 
                  variant="ghost" 
                  onClick={() => setIsEditingPersonal(!isEditingPersonal)}
                >
                  <Pencil className="h-5 w-5 text-purple-500" />
                </Button>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="firstName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>First name</FormLabel>
                          {isEditingPersonal ? (
                            <FormControl>
                              <Input placeholder="First name" {...field} />
                            </FormControl>
                          ) : (
                            <div className="text-gray-700">{field.value || "—"}</div>
                          )}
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
                          {isEditingPersonal ? (
                            <FormControl>
                              <Input placeholder="Last name" {...field} />
                            </FormControl>
                          ) : (
                            <div className="text-gray-700">{field.value || "—"}</div>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4">
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email</FormLabel>
                          {isEditingPersonal ? (
                            <FormControl>
                              <Input placeholder="Work email" {...field} />
                            </FormControl>
                          ) : (
                            <div className="flex items-center gap-2 text-gray-700">
                              <Mail className="h-4 w-4 text-gray-400" />
                              {field.value || "—"}
                            </div>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="paramedicId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Paramedic ID</FormLabel>
                          {isEditingPersonal ? (
                            <FormControl>
                              <Input 
                                placeholder="8-digit Paramedic ID" 
                                {...field}
                                maxLength={8}
                                pattern="\d{8}"
                                onChange={(e) => {
                                  // Allow only numbers and limit to 8 digits
                                  const value = e.target.value.replace(/\D/g, '').slice(0, 8);
                                  field.onChange(value);
                                }}
                              />
                            </FormControl>
                          ) : (
                            <div className="flex items-center gap-2 text-gray-700">
                              <User className="h-4 w-4 text-gray-400" />
                              {field.value || "—"}
                            </div>
                          )}
                          <FormMessage />
                          {isEditingPersonal && (
                            <p className="text-xs text-gray-500 mt-1">Must be exactly 8 digits</p>
                          )}
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="paramedicBase"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Paramedic Base</FormLabel>
                          {isEditingPersonal ? (
                            <FormControl>
                              <Select
                                onValueChange={field.onChange}
                                defaultValue={field.value}
                              >
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select hub" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {ambulanceHubs.map((hub) => (
                                    <SelectItem key={hub} value={hub}>
                                      {hub}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </FormControl>
                          ) : (
                            <div className="flex items-center gap-2 text-gray-700">
                              <MapPin className="h-4 w-4 text-gray-400" />
                              {field.value || "—"}
                            </div>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="clinicalGrade"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Clinical Grade</FormLabel>
                        {isEditingPersonal ? (
                          <Select 
                            onValueChange={field.onChange} 
                            defaultValue={field.value}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select clinical grade" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="student_paramedic">Student Paramedic</SelectItem>
                              <SelectItem value="technician">Technician</SelectItem>
                              <SelectItem value="paramedic">Paramedic</SelectItem>
                            </SelectContent>
                          </Select>
                        ) : (
                          <div className="flex items-center gap-2 text-gray-700">
                            <User className="h-4 w-4 text-gray-400" />
                            {field.value ? clinicalGradeDisplay[field.value] : "—"}
                          </div>
                        )}
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="swapUrgency"
                    render={({ field }) => (
                      <FormItem className="rounded-lg border p-4 shadow-sm">
                        <FormLabel className="text-base">Swap Status</FormLabel>
                        <FormControl>
                          <RadioGroup
                            onValueChange={field.onChange}
                            defaultValue={field.value}
                            className="grid grid-cols-1 gap-3 pt-2"
                            disabled={!isEditingPersonal}
                          >
                            <FormItem className="flex items-center space-x-3 space-y-0">
                              <FormControl>
                                <RadioGroupItem value="urgent" />
                              </FormControl>
                              <div className="space-y-1">
                                <FormLabel className="flex items-center">
                                  <div className="w-3 h-3 rounded-full bg-green-500 mr-2"></div>
                                  <span>Urgent - Actively Seeking Swaps</span>
                                </FormLabel>
                                <FormDescription className="pl-5">
                                  Highest priority, displayed to all users as actively seeking swaps
                                </FormDescription>
                              </div>
                            </FormItem>
                            

                            
                            <FormItem className="flex items-center space-x-3 space-y-0">
                              <FormControl>
                                <RadioGroupItem value="none" />
                              </FormControl>
                              <div className="space-y-1">
                                <FormLabel className="flex items-center">
                                  <div className="w-3 h-3 rounded-full bg-red-500 mr-2"></div>
                                  <span>Not Available for Swaps</span>
                                </FormLabel>
                                <FormDescription className="pl-5">
                                  Not currently interested in swap requests
                                </FormDescription>
                              </div>
                            </FormItem>
                          </RadioGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="activelySeekingSwaps"
                    render={({ field }) => (
                      <FormItem className="hidden">
                        <FormControl>
                          <Switch
                            checked={form.getValues().swapUrgency !== "none"}
                            onCheckedChange={(checked) => {
                              field.onChange(checked);
                              form.setValue("swapUrgency", checked ? "urgent" : "none");
                            }}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Resume section removed as requested */}

            {/* Save button when editing */}
            {(isEditingPersonal || isEditingResume) && (
              <div className="flex justify-end">
                <Button type="submit" className="bg-green-600 hover:bg-green-700">
                  Save Changes
                </Button>
              </div>
            )}

            {/* Guide Section */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-xl flex items-center">
                  <Lightbulb className="h-5 w-5 mr-2 text-blue-500" />
                  Guide
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <p className="text-sm mb-2">
                      <strong>Set Up First:</strong> Ensure your name, ID number, and paramedic base are set before browsing ShiftSyncpro.
                    </p>
                    <p className="text-sm mb-4">
                      <strong>Swap Status:</strong><br />
                      Green: Urgent - Actively Seeking Swaps<br />
                      Red: Unavailable (you won't receive shift requests)
                    </p>
                    
                    <h3 className="font-bold text-sm mb-2">Shift Upload</h3>
                    <div className="text-sm space-y-2 mb-4">
                      <p>Upload shifts via downloaded XLS from GRS or manually input shifts using the (+) button.</p>
                      <p>Mark shifts you want covered on calendar add "Seeking Coverage" to that date and clinicians will see only those dates.</p>
                      <p>Mark "Available Off Day" for shifts you're offering up for swap.</p>
                    </div>
                    
                    <h3 className="font-bold text-sm mb-2">Finding Swaps</h3>
                    <div className="text-sm space-y-2">
                      <p className="italic">Navigate to Home {'>'} Browse By Hub, select All Hubs or a Specific Hub then view clinicians.</p>
                      <p>Select a clinician who:</p>
                      <ul className="list-disc ml-4 space-y-1">
                        <li>Has a "Seeking Coverage" shift you can work.</li>
                        <li>Has a "Available Off Day" available to match your needs.</li>
                      </ul>
                      <p>Choose the shift date and submit a request with "Yes, correct."</p>
                      <p>The clinician will receive an automatic message to inbox.</p>
                      <p>Chat with the clinician to confirm details, then either party can submit the request on GRS.</p>
                      <p>Both parties must click "Agree" below the chat to finalize the swap on ShiftSyncpro.</p>
                      
                      <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md">
                        <div className="flex items-center mb-2">
                          <Bell className="h-4 w-4 text-red-600 mr-2" />
                          <h4 className="font-bold underline text-red-600 text-sm">Essential</h4>
                        </div>
                        <div className="text-xs text-red-800 space-y-1">
                          <p>Ensure your <strong>'seeking coverage'</strong> time matches your shift time on the date. Times can be adjusted by clicking the yellow <strong>'seeking coverage'</strong> and adjusting the time.</p>
                          <p>Ensure that once a shift has been mutually agreed and complete through GRS, please manually remove old wanted shift swaps by deleting (shift coverage) and any (available off days) which have been used. This will avoid any duplicate request causing confusion.</p>
                        </div>
                      </div>
                      
                      <p className="italic text-xs mt-3">
                        <strong>Note:</strong> If you need multiple shifts covered, clearly communicate with your colleague before finalizing. Both parties are responsible for ensuring the agreed swap is fulfilled.
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Delete Account Section */}
            <Card className="border-red-200">
              <CardHeader className="pb-3">
                <CardTitle className="text-xl text-red-600">Danger Zone</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <h3 className="text-lg font-medium text-gray-900">Delete My Account</h3>
                    <p className="text-sm text-gray-600 mt-1">
                      Permanently delete your account and all associated data. This action cannot be undone.
                    </p>
                  </div>
                  
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button 
                        variant="destructive" 
                        className="bg-red-600 hover:bg-red-700"
                        disabled={isDeleting}
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        {isDeleting ? "Deleting..." : "Delete My Account"}
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                        <AlertDialogDescription className="space-y-2">
                          <p>
                            This action cannot be undone. This will permanently delete your account and remove all of your data from our servers, including:
                          </p>
                          <ul className="list-disc list-inside space-y-1 text-sm">
                            <li>Your profile information</li>
                            <li>All your shifts and schedule data</li>
                            <li>Your availability records</li>
                            <li>All swap requests and messages</li>
                            <li>Your account history</li>
                          </ul>
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={handleDeleteAccount}
                          className="bg-red-600 hover:bg-red-700"
                          disabled={isDeleting}
                        >
                          {isDeleting ? "Deleting..." : "Yes, delete my account"}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </CardContent>
            </Card>

          </div>
        </form>
      </Form>
    </div>
  );
}