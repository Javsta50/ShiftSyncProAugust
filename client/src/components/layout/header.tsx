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
import { Lightbulb, Calendar, MessageSquare, User, Settings, LogOut, RefreshCw, Home, Bell } from "lucide-react";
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
                <h1 className="text-xl font-semibold text-white">ShiftSyncpro</h1>
              </a>
            </Link>
          </div>
          
          <nav className="hidden md:flex space-x-3 lg:space-x-6 xl:space-x-8">
            <Link 
              href="/dashboard"
              className={`flex items-center text-xs lg:text-sm font-medium whitespace-nowrap ${
                location === '/dashboard' ? 'text-primary-50' : 'text-primary-100 hover:text-white'
              }`}
            >
              <Home className="h-4 w-4 mr-1" />
              <span>Home</span>
            </Link>
            
            <Link 
              href="/calendar"
              className={`flex items-center text-xs lg:text-sm font-medium whitespace-nowrap ${
                location.startsWith('/calendar') ? 'text-primary-50' : 'text-primary-100 hover:text-white'
              }`}
            >
              <Calendar className="h-4 w-4 mr-1" />
              <span>Schedule</span>
            </Link>
            
            <Link 
              href="/swap-requests"
              className={`flex items-center text-xs lg:text-sm font-medium whitespace-nowrap ${
                location.startsWith('/swap-requests') ? 'text-primary-50' : 'text-primary-100 hover:text-white'
              }`}
            >
              <RefreshCw className="h-4 w-4 mr-1" />
              <span>Search hubs</span>
            </Link>
            
            <Link 
              href="/messages"
              className={`flex items-center text-xs lg:text-sm font-medium relative whitespace-nowrap ${
                location.startsWith('/messages') ? 'text-primary-50' : 'text-primary-100 hover:text-white'
              }`}
            >
              <MessageSquare className="h-4 w-4 mr-1" />
              <span>Inbox</span>
              {unreadCount > 0 && (
                <div className="absolute -top-2 -right-3 min-w-[18px] h-[18px] px-1 bg-blue-500 text-white rounded-full flex items-center justify-center text-[10px] font-bold shadow-sm">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </div>
              )}
            </Link>
          </nav>
          
          <div className="flex items-center space-x-2 lg:space-x-4">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="text-white flex items-center space-x-1 lg:space-x-2 px-2 lg:px-3 text-xs lg:text-sm">
                  <Lightbulb className="h-4 w-4 lg:h-5 lg:w-5" />
                  <span className="whitespace-nowrap">Guide</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-96">
                <DropdownMenuLabel className="font-bold">Guide</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <div className="p-4 space-y-4">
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
              </DropdownMenuContent>
            </DropdownMenu>
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="flex items-center space-x-1 lg:space-x-2 px-2 lg:px-3 py-2 h-auto">
                  <div className="relative">
                    <Avatar className="h-7 w-7 lg:h-8 lg:w-8 bg-primary-700">
                      <AvatarImage src="" alt={user?.firstName} />
                      <AvatarFallback className="bg-primary-800 text-white text-xs lg:text-sm">{getInitials()}</AvatarFallback>
                    </Avatar>
                    {user && (
                      <span className={`absolute bottom-0 right-0 h-2 w-2 lg:h-2.5 lg:w-2.5 rounded-full border-2 border-primary-600 ${getStatusColor()}`}></span>
                    )}
                  </div>
                  <span className="text-white font-medium text-xs lg:text-sm whitespace-nowrap">Profile</span>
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
