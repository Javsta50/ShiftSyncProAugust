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
        <Avatar className="h-6 w-6 mr-1.5 flex-shrink-0">
          <AvatarFallback className="bg-blue-100 text-blue-800 text-[9px]">
            {getInitials(senderName || '')}
          </AvatarFallback>
        </Avatar>
      )}

      <div
        className={cn(
          "max-w-[85%] px-2.5 py-1.5 rounded-lg",
          isOwnMessage
            ? "bg-green-600 text-white rounded-br-none"
            : "bg-gray-100 text-gray-800 rounded-bl-none"
        )}
      >
        {!isOwnMessage && senderName && (
          <div className="text-[10px] font-medium mb-0.5 text-gray-600">
            {senderName}
          </div>
        )}
        
        <div className="whitespace-pre-wrap break-words text-[13px] leading-snug">
          {message.content}
        </div>
        
        <div
          className={cn(
            "text-[9px] mt-0.5 flex items-center justify-end",
            isOwnMessage ? "text-green-100" : "text-gray-500"
          )}
        >
          {message.createdAt ? getFormattedTime(new Date(message.createdAt)) : 'Now'}
          
          {isOwnMessage && (
            <span className="ml-0.5">
              {message.isRead ? (
                <CheckCheck className="h-2.5 w-2.5" />
              ) : (
                <Check className="h-2.5 w-2.5" />
              )}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
