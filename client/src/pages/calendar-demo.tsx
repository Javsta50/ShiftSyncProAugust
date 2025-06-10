import { Helmet } from "react-helmet-async";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Info, PlusCircle, Clock, Calendar as CalendarIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Link } from "wouter";

export default function CalendarDemo() {
  return (
    <>
      <Helmet>
        <title>Calendar Demo | ShiftSyncpro</title>
        <meta name="description" content="ShiftSyncpro's manual shift entry calendar demo. See how easy it is to manage your paramedic shifts." />
      </Helmet>

      <div className="container py-6 space-y-6">
        <h1 className="text-3xl font-bold">Calendar Demo</h1>
        
        <Tabs defaultValue="sample">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="sample">Sample Calendar</TabsTrigger>
            <TabsTrigger value="manual">Manual Entry</TabsTrigger>
          </TabsList>
          
          <TabsContent value="sample" className="space-y-4 pt-4">
            <Card>
              <CardHeader>
                <CardTitle>Sample Calendar View</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-center border rounded-md p-12">
                  <div className="text-center space-y-4">
                    <CalendarIcon className="w-16 h-16 text-primary mx-auto" />
                    <h3 className="text-lg font-medium">Calendar Preview</h3>
                    <p className="text-sm text-muted-foreground">
                      Login to view and manage your shifts
                    </p>
                    <Link href="/auth">
                      <Button>Go to Login</Button>
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          
          <TabsContent value="manual" className="space-y-4 pt-4">
            <Card>
              <CardHeader>
                <CardTitle>Manual Shift Entry</CardTitle>
              </CardHeader>
              <CardContent>
                <Alert className="mb-4">
                  <Info className="h-4 w-4" />
                  <AlertTitle>Manual Entry</AlertTitle>
                  <AlertDescription>
                    ShiftSync is designed for manually entering and managing your shifts.
                    Simply log in and use the calendar interface to add your shifts.
                  </AlertDescription>
                </Alert>
                
                <div className="grid gap-4 md:grid-cols-2">
                  <Card className="p-4 bg-muted/50 flex flex-col items-center justify-center h-40">
                    <PlusCircle className="h-8 w-8 text-primary mb-2" />
                    <h3 className="font-medium text-center">Add Shifts Manually</h3>
                    <p className="text-sm text-center text-muted-foreground mt-2">
                      Create day, night, or special shifts directly in the calendar
                    </p>
                  </Card>
                  
                  <Card className="p-4 bg-muted/50 flex flex-col items-center justify-center h-40">
                    <Clock className="h-8 w-8 text-primary mb-2" />
                    <h3 className="font-medium text-center">Flexible Shift Times</h3>
                    <p className="text-sm text-center text-muted-foreground mt-2">
                      Set custom start and end times for each shift as needed
                    </p>
                  </Card>
                </div>
                
                <div className="mt-6 text-center">
                  <Link href="/auth">
                    <Button size="lg">Get Started</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
            
            <Card className="mt-4">
              <CardHeader>
                <CardTitle>ShiftSyncpro Features</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <p className="flex items-center">
                    <span className="inline-block w-4 h-4 rounded-full bg-green-500 mr-2"></span>
                    <span>Day shifts appear in green</span>
                  </p>
                  <p className="flex items-center">
                    <span className="inline-block w-4 h-4 rounded-full bg-red-500 mr-2"></span>
                    <span>Night shifts appear in red</span>
                  </p>
                  <p className="flex items-center">
                    <span className="inline-block w-4 h-4 rounded-full bg-blue-300 mr-2"></span>
                    <span>Rest days appear in light blue</span>
                  </p>
                  <p className="flex items-center">
                    <span className="inline-block w-4 h-4 rounded-full bg-yellow-400 mr-2"></span>
                    <span>Annual leave appears in yellow</span>
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}