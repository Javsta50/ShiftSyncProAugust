import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuLabel, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { Lightbulb, Calendar, MessageSquare, User, Settings, LogOut, RefreshCw, Home } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useState } from "react";
import { useMessageCount } from "@/hooks/use-message-count";
import { Badge } from "@/components/ui/badge";

export default function Header() {
  const { user, logout } = useAuth();
  const [location] = useLocation();
  const unreadCount = useMessageCount();
  
  const getInitials = () => {
    if (!user) return "U";
    return `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`;
  };
  
  // Get status indicator color based on swap urgency
  const getStatusColor = () => {
    if (!user?.swapUrgency) return "bg-gray-400"; // Default if no status
    
    switch (user.swapUrgency) {
      case "urgent":
        return "bg-green-500"; // Green for actively seeking swaps
      case "none":
        return "bg-orange-500"; // Orange for open to swaps but not urgent
      default:
        return "bg-red-500"; // Red for not available
    }
  };
  
  return (
    <header className="bg-primary-600 shadow-md fixed top-0 left-0 right-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <Link href="/dashboard">
              <a className="flex items-center">
                <div className="bg-white p-1 rounded-full mr-2">
                  <RefreshCw className="h-5 w-5 text-primary-600" />
                </div>
                <h1 className="text-xl font-semibold text-white">ShiftSync</h1>
              </a>
            </Link>
          </div>
          
          <nav className="hidden md:flex space-x-8">
            <Link 
              href="/dashboard"
              className={`flex items-center text-sm font-medium ${
                location === '/dashboard' ? 'text-primary-50' : 'text-primary-100 hover:text-white'
              }`}
            >
              <Home className="h-4 w-4 mr-1" />
              <span>Home</span>
            </Link>
            
            <Link 
              href="/calendar"
              className={`flex items-center text-sm font-medium ${
                location.startsWith('/calendar') ? 'text-primary-50' : 'text-primary-100 hover:text-white'
              }`}
            >
              <Calendar className="h-4 w-4 mr-1" />
              <span>Schedule</span>
            </Link>
            
            <Link 
              href="/swap-requests"
              className={`flex items-center text-sm font-medium ${
                location.startsWith('/swap-requests') ? 'text-primary-50' : 'text-primary-100 hover:text-white'
              }`}
            >
              <RefreshCw className="h-4 w-4 mr-1" />
              <span>Swap Requests</span>
            </Link>
            
            <Link 
              href="/messages"
              className={`flex items-center text-sm font-medium relative ${
                location.startsWith('/messages') ? 'text-primary-50' : 'text-primary-100 hover:text-white'
              }`}
            >
              <MessageSquare className="h-4 w-4 mr-1" />
              <span>Inbox</span>
              {unreadCount > 0 && (
                <Badge variant="destructive" className="ml-1 h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs">
                  {unreadCount}
                </Badge>
              )}
            </Link>
          </nav>
          
          <div className="flex items-center space-x-4">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="text-white">
                  <Lightbulb className="h-5 w-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-96">
                <DropdownMenuLabel>Guide</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <div className="p-4 space-y-4">
                  <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
                    <h3 className="font-semibold text-yellow-800 mb-2">Settings</h3>
                    <div className="text-sm text-yellow-700 space-y-2">
                      <p><strong>1. To get the best results,</strong> first ensure you have set your name, default id number and paramedic base before browsing shiftsynq for swaps.</p>
                      <p><strong>2. Ensure you have set your Swap Status to 'Green' for urgent - 'Orange - 'Red'. Activity Seeking</strong> is for those showing the gold "SHIFT" icon. You still need to be contacted via hub.</p>
                      <p><strong>3. If you do not want to be contacted for any swaps,</strong> set your Swap Status to 'RED' and deselect and no longer be able to see any shifts requests till you change it.</p>
                    </div>
                    
                    <h3 className="font-semibold text-yellow-800 mb-2 mt-4">Shift Upload</h3>
                    <div className="text-sm text-yellow-700 space-y-2">
                      <p><strong>4. Using the CSV upload function,</strong> upload your shifts either via 10 a normal daily CSV or Manually upload your owned shifts via the (+) button and can desired shifts.</p>
                      <p><strong>5. In crew calendars which shifts you would like covered the desired shift must include seeking coverage.</strong></p>
                      <p><strong>6. To show other calendars what they you would like to offer up for a swap these must include 'Rest day shift interest'.</strong></p>
                    </div>
                    
                    <h3 className="font-semibold text-yellow-800 mb-2 mt-4">Finding Swaps</h3>
                    <div className="text-sm text-yellow-700 space-y-2">
                      <p><strong>To search for a swap select Home - Browse by: - All hubs or specific hub or - View clinicians</strong></p>
                      <p><strong>Next, select a clinician who needs designated criteria:</strong></p>
                      <p><strong>1. Clinician must have a 'seeking coverage' day which you can cover for the clinician.</strong></p>
                      <p><strong>2. Clinician must have an available 'Rest day shift interest' which you can cover for the clinician.</strong></p>
                      <p><strong>3. Choose the shift date you want to request a swap on.</strong></p>
                      <p><strong>4. Proceed and attach 'yes, correct'.</strong></p>
                      <p><strong>5. An auto message will be sent to the clinicians message inbox.</strong></p>
                      <p><strong>6. Liaise with clinician in chat and form agreement.</strong></p>
                      <p><strong>7. To confirm swap finalization both clinicians must select below chat agreement 'Agree'.</strong></p>
                    </div>
                    
                    <p className="text-xs text-yellow-600 mt-4">
                      <strong>If you need to be covered twice clear with your colleagues in the messages about once a date is agreed you and your colleague will confirm that they can work the shift they are Agree and both you and your colleague are responsible for swap.</strong>
                    </p>
                  </div>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-8 w-8 rounded-full" size="icon">
                  <div className="relative">
                    <Avatar className="h-8 w-8 bg-primary-700">
                      <AvatarImage src="" alt={user?.firstName} />
                      <AvatarFallback className="bg-primary-800 text-white">{getInitials()}</AvatarFallback>
                    </Avatar>
                    {user && (
                      <span className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-primary-600 ${getStatusColor()}`}></span>
                    )}
                  </div>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>My Account</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <Link href="/profile">
                  <DropdownMenuItem className="cursor-pointer">
                    <User className="mr-2 h-4 w-4" />
                    <span>Profile</span>
                  </DropdownMenuItem>
                </Link>

                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => logout()} className="cursor-pointer">
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Logout</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </header>
  );
}
