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
  Check
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { format } from "date-fns";
import { queryClient, apiRequest } from "@/lib/queryClient";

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
  swapUrgency: z.enum(["urgent", "normal", "none"], {
    required_error: "Please select swap urgency level",
  }).default("none"),
  experience: z.string().optional(),
  paramedicId: z.string()
    .length(8, "Paramedic ID must be exactly 8 digits")
    .regex(/^\d+$/, "Paramedic ID must contain only numbers"),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;

export default function ProfilePage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isEditingPersonal, setIsEditingPersonal] = useState(false);
  const [isEditingResume, setIsEditingResume] = useState(false);
  
  // List of West Midlands Ambulance Service hubs
  const ambulanceHubs = [
    "Bromsgrove Hub",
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
    swapUrgency: user?.swapUrgency || "none",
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

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="phoneNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Phone</FormLabel>
                          {isEditingPersonal ? (
                            <FormControl>
                              <Input placeholder="Phone number" {...field} />
                            </FormControl>
                          ) : (
                            <div className="flex items-center gap-2 text-gray-700">
                              <Phone className="h-4 w-4 text-gray-400" />
                              {field.value || "—"}
                            </div>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />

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
                              <Input placeholder="Paramedic ID" {...field} />
                            </FormControl>
                          ) : (
                            <div className="flex items-center gap-2 text-gray-700">
                              <User className="h-4 w-4 text-gray-400" />
                              {field.value || "—"}
                            </div>
                          )}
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
                          {isEditingPersonal ? (
                            <FormControl>
                              <Input placeholder="Paramedic Base" {...field} />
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
                                <RadioGroupItem value="normal" />
                              </FormControl>
                              <div className="space-y-1">
                                <FormLabel className="flex items-center">
                                  <div className="w-3 h-3 rounded-full bg-orange-400 mr-2"></div>
                                  <span>Normal - Open to Swap Requests</span>
                                </FormLabel>
                                <FormDescription className="pl-5">
                                  Open to considering swap requests but not actively seeking them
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
                              form.setValue("swapUrgency", checked ? "normal" : "none");
                            }}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Resume/Experience Card */}
            <Card>
              <CardHeader className="pb-3 flex flex-row items-center justify-between">
                <CardTitle className="text-xl">Resume</CardTitle>
                <Button 
                  type="button" 
                  size="icon" 
                  variant="ghost" 
                  onClick={() => setIsEditingResume(!isEditingResume)}
                >
                  <Pencil className="h-5 w-5 text-purple-500" />
                </Button>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  <FormField
                    control={form.control}
                    name="experience"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Experience</FormLabel>
                        {isEditingResume ? (
                          <FormControl>
                            <Textarea 
                              placeholder="Describe your experience..." 
                              className="min-h-[150px]" 
                              {...field} 
                              value={field.value || ""}
                            />
                          </FormControl>
                        ) : (
                          <div className="text-gray-700 whitespace-pre-wrap">
                            {field.value || "No experience information provided."}
                          </div>
                        )}
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Experience Examples (Static) */}
                  {!isEditingResume && (
                    <div className="border-t pt-4 mt-4">
                      <div className="space-y-4">
                        <div className="flex justify-between items-start">
                          <div>
                            <h4 className="font-medium text-sm">Paramedic</h4>
                            <p className="text-xs text-gray-500">3 Shifts</p>
                          </div>
                          <div className="text-sm text-gray-600">
                            {format(new Date(), "MMM yyyy")} - Present
                          </div>
                        </div>
                        

                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Save button when editing */}
            {(isEditingPersonal || isEditingResume) && (
              <div className="flex justify-end">
                <Button type="submit" className="bg-green-600 hover:bg-green-700">
                  Save Changes
                </Button>
              </div>
            )}
          </div>
        </form>
      </Form>
    </div>
  );
}