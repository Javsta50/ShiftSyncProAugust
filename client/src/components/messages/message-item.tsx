import { Message } from "@shared/schema";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { format } from "date-fns";
import { Check, CheckCheck } from "lucide-react";

interface MessageItemProps {
  message: Message;
  isOwnMessage: boolean;
  senderName?: string;
}

export default function MessageItem({ message, isOwnMessage, senderName }: MessageItemProps) {

  const getInitials = (name: string = '') => {
    const parts = name.split(' ');
    if (parts.length >= 2) {
      return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
    }
    return name.charAt(0).toUpperCase() || '?';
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
            {getInitials(senderName || '')}
          </AvatarFallback>
        </Avatar>
      )}

      <div
        className={cn(
          "max-w-[75%] px-3 py-2 rounded-lg",
          isOwnMessage
            ? "bg-green-600 text-white rounded-br-none"
            : "bg-gray-100 text-gray-800 rounded-bl-none"
        )}
      >
        {!isOwnMessage && senderName && (
          <div className="text-xs font-medium mb-1 text-gray-600">
            {senderName}
          </div>
        )}
        
        <div className="whitespace-pre-wrap break-words">
          {message.content}
        </div>
        
        <div
          className={cn(
            "text-xs mt-1 flex items-center justify-end",
            isOwnMessage ? "text-green-100" : "text-gray-500"
          )}
        >
          {message.createdAt ? getFormattedTime(new Date(message.createdAt)) : 'Now'}
          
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
