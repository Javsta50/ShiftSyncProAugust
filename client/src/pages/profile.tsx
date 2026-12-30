import { useEffect, useState } from "react";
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
import { MessageSquare } from "lucide-react";

function GoogleLogo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
  );
}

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
  };

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues,
  });

  // The status can also be changed with the global toggle while this page is
  // open, so keep the form in step or saving it would undo that change
  const savedSwapUrgency = user?.swapUrgency;
  useEffect(() => {
    if (savedSwapUrgency) form.setValue("swapUrgency", savedSwapUrgency);
  }, [savedSwapUrgency, form]);

  const onSubmit = async (data: ProfileFormValues) => {
    try {
      // Update the user profile via API
      await apiRequest("PATCH", "/api/profile", {
        ...data,
        activelySeekingSwaps: data.swapUrgency === "urgent",
      });
      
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
      
      // Forget the cached user, or "/" would treat them as still signed in
      queryClient.setQueryData(["/api/auth/user"], null);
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
      {/* Enhanced Profile Header */}
      <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-6 mb-8 border border-green-100">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-4">
            <div className="bg-green-600 text-white rounded-full p-3">
              <User className="h-8 w-8" />
            </div>
            <div>
              <div className="flex items-center space-x-3 mb-2">
                <h1 className="text-3xl font-bold text-gray-900">My Profile</h1>
              </div>
              <p className="text-gray-600 text-sm">Manage your personal information and swap preferences</p>
            </div>
          </div>
          <div className="bg-white rounded-full p-2 shadow-sm">
            <div className="text-xs font-medium text-green-600 px-3 py-1 bg-green-50 rounded-full">
              Profile Settings
            </div>
          </div>
        </div>
        
        {/* Quick Profile Summary */}
        <div className="bg-white rounded-lg p-4 shadow-sm border">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="flex items-center space-x-2">
                <User className="h-4 w-4 text-gray-500" />
                <span className="font-medium text-gray-900">
                  {user?.firstName} {user?.lastName}
                </span>
              </div>
              <div className="text-gray-300">•</div>
              <div className="flex items-center space-x-2">
                <MapPin className="h-4 w-4 text-gray-500" />
                <span className="text-gray-600">{user?.paramedicBase || "No base set"}</span>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <div className={`w-3 h-3 rounded-full ${
                user?.swapUrgency === 'urgent' ? 'bg-green-500' : 
                user?.swapUrgency === 'not_available' ? 'bg-red-500' : 
                'bg-gray-400'
              }`}></div>
              <span className="text-sm text-gray-600">
                {user?.swapUrgency === 'urgent' ? 'Available for Swaps' : 
                 user?.swapUrgency === 'not_available' ? 'Not Available' : 
                 'Swap Status Not Set'}
              </span>
            </div>
          </div>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <div className="space-y-6">
            {/* Personal Information Card */}
            <Card className="border-l-4 border-l-green-500 shadow-md">
              <CardHeader className="pb-3 flex flex-row items-center justify-between bg-green-50/50">
                <div className="flex items-center space-x-3">
                  <div className="bg-green-100 p-2 rounded-lg">
                    <User className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <CardTitle className="text-xl text-gray-900">Personal Information</CardTitle>
                    <p className="text-sm text-gray-600 mt-1">Your basic profile details</p>
                  </div>
                </div>
                <Button 
                  type="button" 
                  size="sm" 
                  variant={isEditingPersonal ? "default" : "outline"}
                  onClick={() => setIsEditingPersonal(!isEditingPersonal)}
                  className="flex items-center space-x-2"
                >
                  <Pencil className="h-4 w-4" />
                  <span>{isEditingPersonal ? "Cancel" : "Edit"}</span>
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

                  <div className="grid grid-cols-1 gap-4">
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
                            value={field.value}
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
            <Card className="border-l-4 border-l-green-500 shadow-md">
              <CardHeader className="pb-3 bg-green-50/50">
                <div className="flex items-center space-x-3">
                  <div className="bg-green-100 p-2 rounded-lg">
                    <Lightbulb className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <CardTitle className="text-xl text-gray-900">Profile Setup Guide</CardTitle>
                    <p className="text-sm text-gray-600 mt-1">How to configure your profile for best results</p>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <p className="text-sm mb-2">
                      <strong>Set Up First:</strong> Ensure your name, paramedic base and swap status are set before browsing ShiftSyncpro.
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
                      <p>Choose a highlighted day they can cover for you, tick the shifts you could work in return, then send the request.</p>
                      <p>The clinician will receive an automatic message to inbox.</p>
                      <p>Chat with the clinician to confirm details, then either party can submit the request on GRS.</p>
                      <p>Both parties must click "Agree" below the chat to finalize the swap on ShiftSyncpro. The clinician who received the request picks which shift they want covered in return.</p>
                      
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
                        <strong>Note:</strong> If you need multiple shifts covered, clearly communicate with your colleague before finalising. Both parties are responsible for ensuring the agreed swap is fulfilled.
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* YouTube Tutorials Section */}
            <Card className="border-l-4 border-l-green-500 shadow-md">
              <CardHeader className="pb-3 bg-green-50/50">
                <div className="flex items-center space-x-3">
                  <div className="bg-green-100 p-2 rounded-lg">
                    <div className="text-green-600 text-lg">📺</div>
                  </div>
                  <div>
                    <CardTitle className="text-xl text-gray-900">Tutorials</CardTitle>
                    <p className="text-sm text-gray-600 mt-1">Step-by-step video guides for using ShiftSyncPro</p>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="w-full">
                    <div className="relative w-full overflow-hidden rounded-lg">
                      <div className="aspect-video w-full">
                        <iframe 
                          width="100%" 
                          height="100%"
                          src="https://www.youtube.com/embed/videoseries?list=PLkzP6u1AM2O6uA9aw9TO80zX6bKh1yUPw"
                          title="ShiftSyncPro Tutorials"
                          frameBorder="0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                          className="w-full h-full"
                          style={{ border: 'none' }}
                        />
                      </div>
                    </div>
                    
                    {/* Fallback message */}
                    <div className="mt-3 text-center">
                      <p className="text-sm text-gray-600">
                        Videos not loading?{' '}
                        <a 
                          href="https://www.youtube.com/playlist?list=PLkzP6u1AM2O6uA9aw9TO80zX6bKh1yUPw" 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:text-blue-800 underline font-medium"
                        >
                          Open on YouTube
                        </a>
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Feedback Section */}
            <Card className="border-l-4 border-l-green-500 shadow-md border-green-200">
              <CardHeader className="pb-3 bg-green-50/50">
                <div className="flex items-center space-x-3">
                  <div className="bg-green-100 p-2 rounded-lg">
                    <MessageSquare className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <CardTitle className="text-xl text-gray-900">Feedback</CardTitle>
                    <p className="text-sm text-gray-600 mt-1">Help us improve ShiftSyncPro</p>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <p className="text-sm text-gray-600">
                    We'd love to hear your thoughts, suggestions, or any issues you've encountered.
                  </p>
                  <a
                    href="https://forms.gle/SQxsQpLTWhtKWBiN7"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-green-700 hover:text-green-800 font-medium underline"
                  >
                    <span className="bg-white rounded-full p-1 flex items-center justify-center shadow-sm">
                      <GoogleLogo className="h-4 w-4" />
                    </span>
                    Give feedback here
                  </a>
                </div>
              </CardContent>
            </Card>

            {/* Delete Account Section */}
            <Card className="border-l-4 border-l-red-500 shadow-md border-red-200">
              <CardHeader className="pb-3 bg-red-50/50">
                <div className="flex items-center space-x-3">
                  <div className="bg-red-100 p-2 rounded-lg">
                    <Trash2 className="h-5 w-5 text-red-600" />
                  </div>
                  <div>
                    <CardTitle className="text-xl text-gray-900">Account Deletion</CardTitle>
                    <p className="text-sm text-gray-600 mt-1">Permanently delete your profile and account</p>
                  </div>
                </div>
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
      
      {/* Profile Footer */}
      <div className="mt-8 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-4 border border-green-100">
        <div className="flex items-center justify-center space-x-3 text-sm text-gray-600">
          <User className="h-4 w-4 text-green-600" />
          <span>You are viewing your personal profile settings</span>
          <div className="text-gray-300">•</div>
          <span>Last updated: {user?.createdAt ? format(new Date(user.createdAt), 'MMM dd, yyyy') : 'Not set'}</span>
        </div>
      </div>
    </div>
  );
}