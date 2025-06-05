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
import { Bell, Calendar, MessageSquare, User, Settings, LogOut, RefreshCw, Home } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useState } from "react";

export default function Header() {
  const { user, logout } = useAuth();
  const [location] = useLocation();
  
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
              className={`flex items-center text-sm font-medium ${
                location.startsWith('/messages') ? 'text-primary-50' : 'text-primary-100 hover:text-white'
              }`}
            >
              <MessageSquare className="h-4 w-4 mr-1" />
              <span>Messages</span>
            </Link>
          </nav>
          
          <div className="flex items-center space-x-4">
            <Button variant="ghost" size="icon" className="text-white">
              <Bell className="h-5 w-5" />
            </Button>
            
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
