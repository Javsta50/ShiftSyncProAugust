import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Calendar, 
  Clock, 
  RefreshCw, 
  MessageSquare, 
  FileText, 
  Settings, 
  HelpCircle, 
  User,
  ChevronRight,
  ChevronLeft
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";

interface SidebarProps {
  className?: string;
}

export default function Sidebar({ className }: SidebarProps) {
  const [location] = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  
  const toggleSidebar = () => {
    setCollapsed(!collapsed);
  };
  
  const sidebarItems = [
    {
      title: "Dashboard",
      icon: <Calendar className="h-5 w-5" />,
      href: "/dashboard"
    },
    {
      title: "Schedule",
      icon: <Calendar className="h-5 w-5" />,
      href: "/calendar"
    },
    {
      title: "Availability",
      icon: <Clock className="h-5 w-5" />,
      href: "/availability"
    },
    {
      title: "Swap Requests",
      icon: <RefreshCw className="h-5 w-5" />,
      href: "/swap-requests"
    },
    {
      title: "Messages",
      icon: <MessageSquare className="h-5 w-5" />,
      href: "/messages"
    },
    {
      title: "Import PDF",
      icon: <FileText className="h-5 w-5" />,
      href: "/import"
    }
  ];
  
  const bottomItems = [
    {
      title: "Settings",
      icon: <Settings className="h-5 w-5" />,
      href: "/settings"
    },
    {
      title: "Help",
      icon: <HelpCircle className="h-5 w-5" />,
      href: "/help"
    },
    {
      title: "Profile",
      icon: <User className="h-5 w-5" />,
      href: "/profile"
    }
  ];
  
  return (
    <aside
      className={cn(
        "fixed left-0 top-16 z-30 flex h-[calc(100vh-4rem)] flex-col border-r bg-background transition-all duration-300",
        collapsed ? "w-[60px]" : "w-[240px]",
        className
      )}
    >
      <div className="flex h-[60px] items-center border-b px-4">
        <div className="flex items-center">
          {!collapsed && (
            <div className="bg-primary-500 p-1 rounded-full mr-2">
              <RefreshCw className="h-5 w-5 text-white" />
            </div>
          )}
          {!collapsed && <h2 className="text-lg font-semibold">ShiftSyncpro</h2>}
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="ml-auto"
          onClick={toggleSidebar}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </Button>
      </div>
      
      <ScrollArea className="flex-1 pb-10">
        <div className="px-3 py-2">
          <div className="space-y-1">
            {sidebarItems.map((item) => (
              <Link key={item.href} href={item.href}>
                <Button
                  variant={location === item.href ? "secondary" : "ghost"}
                  className={cn(
                    "w-full justify-start",
                    collapsed ? "px-2" : "px-4"
                  )}
                >
                  {item.icon}
                  {!collapsed && <span className="ml-2">{item.title}</span>}
                </Button>
              </Link>
            ))}
          </div>
        </div>
      </ScrollArea>
      
      <div className="mt-auto border-t p-3">
        <div className="space-y-1">
          {bottomItems.map((item) => (
            <Link key={item.href} href={item.href}>
              <Button
                variant="ghost"
                className={cn(
                  "w-full justify-start",
                  collapsed ? "px-2" : "px-4"
                )}
              >
                {item.icon}
                {!collapsed && <span className="ml-2">{item.title}</span>}
              </Button>
            </Link>
          ))}
        </div>
      </div>
    </aside>
  );
}
