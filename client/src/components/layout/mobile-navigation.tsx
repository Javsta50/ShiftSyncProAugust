import { useLocation, Link } from "wouter";
import { cn } from "@/lib/utils";
import { Calendar, RefreshCw, MessageSquare, User, LayoutGrid } from "lucide-react";

export default function MobileNavigation() {
  const [location] = useLocation();

  const navItems = [
    {
      title: "Dashboard",
      icon: <LayoutGrid className="h-5 w-5" />,
      href: "/dashboard"
    },
    {
      title: "Calendar",
      icon: <Calendar className="h-5 w-5" />,
      href: "/calendar"
    },
    {
      title: "Search",
      icon: <RefreshCw className="h-5 w-5" />,
      href: "/swap-requests"
    },
    {
      title: "Messages",
      icon: <MessageSquare className="h-5 w-5" />,
      href: "/messages"
    },
    {
      title: "Profile",
      icon: <User className="h-5 w-5" />,
      href: "/profile"
    }
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 bg-background border-t md:hidden">
      <div className="flex justify-between items-center h-16">
        {navItems.map((item) => (
          <Link key={item.href} href={item.href}>
            <a className={cn(
              "flex flex-col items-center justify-center flex-1 h-full px-2",
              location === item.href 
                ? "text-primary" 
                : "text-muted-foreground hover:text-foreground"
            )}>
              {item.icon}
              <span className="mt-1 text-xs font-medium">{item.title}</span>
            </a>
          </Link>
        ))}
      </div>
    </div>
  );
}