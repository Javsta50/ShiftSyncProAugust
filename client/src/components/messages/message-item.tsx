import { Message } from "@shared/schema";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { format } from "date-fns";
import { Check, CheckCheck } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { User } from "@shared/schema";

interface MessageItemProps {
  message: Message;
  isOwnMessage: boolean;
}

export default function MessageItem({ message, isOwnMessage }: MessageItemProps) {
  // Get sender info if not own message
  const { data: sender } = useQuery<User>({
    queryKey: ['/api/users', message.senderId],
    enabled: !isOwnMessage,
  });

  const getInitials = (firstName: string = '', lastName: string = '') => {
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || '?';
  };

  const getFormattedTime = (date: Date) => {
    return format(date, 'h:mm a');
  };

  return (
    <div
      className={cn(
        "flex items-end",
        isOwnMessage ? "justify-end" : "justify-start"
      )}
    >
      {!isOwnMessage && (
        <Avatar className="h-8 w-8 mr-2">
          <AvatarFallback className="bg-blue-100 text-blue-800">
            {sender ? getInitials(sender.firstName, sender.lastName) : '?'}
          </AvatarFallback>
        </Avatar>
      )}

      <div
        className={cn(
          "max-w-[75%] px-3 py-2 rounded-lg",
          isOwnMessage
            ? "bg-primary-600 text-white rounded-br-none"
            : "bg-gray-100 text-gray-800 rounded-bl-none"
        )}
      >
        {!isOwnMessage && sender && (
          <div className="text-xs font-medium mb-1">
            {sender.firstName} {sender.lastName}
          </div>
        )}
        
        <div className="whitespace-pre-wrap break-words">
          {message.content}
        </div>
        
        <div
          className={cn(
            "text-xs mt-1 flex items-center justify-end",
            isOwnMessage ? "text-primary-100" : "text-gray-500"
          )}
        >
          {getFormattedTime(new Date(message.createdAt))}
          
          {isOwnMessage && (
            <span className="ml-1">
              {message.isRead ? (
                <CheckCheck className="h-3 w-3" />
              ) : (
                <Check className="h-3 w-3" />
              )}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
