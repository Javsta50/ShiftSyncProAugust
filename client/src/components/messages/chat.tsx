import { useEffect, useRef, useState } from "react";
import { useSwaps } from "@/hooks/use-swaps";
import { useAuth } from "@/hooks/use-auth";
import { Message, SwapRequest } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { CheckCircle, Send, AlertCircle } from "lucide-react";
import MessageItem from "@/components/messages/message-item";

// Regular expression for WebSocket URL detection
const WS_REGEX = /^(wss?:\/\/)/i;

interface ChatProps {
  swapRequest: SwapRequest;
}

export default function Chat({ swapRequest }: ChatProps) {
  const { messages, sendMessage, isLoadingMessages, refreshMessages, markMessageAsRead } = useSwaps();
  const { user } = useAuth();
  const [messageText, setMessageText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [websocket, setWebsocket] = useState<WebSocket | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const markedAsReadRef = useRef<Set<number>>(new Set());

  // Mark unread messages as read when chat is opened (only once per message)
  useEffect(() => {
    const markUnreadMessages = async () => {
      const unreadMessages = messages.filter(
        m => !m.isRead && m.senderId !== user?.id && !markedAsReadRef.current.has(m.id)
      );
      
      for (const message of unreadMessages) {
        markedAsReadRef.current.add(message.id);
        await markMessageAsRead(message.id);
      }
    };
    
    if (messages.length > 0 && user) {
      markUnreadMessages();
    }
  }, [messages, user, markMessageAsRead]);

  // Scroll to the bottom when messages change
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  // Setup WebSocket connection
  useEffect(() => {
    // Configure the WebSocket connection
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    
    const socket = new WebSocket(wsUrl);
    
    socket.addEventListener("open", () => {
      setWsConnected(true);
      setError(null);
    });
    
    socket.addEventListener("message", (event) => {
      try {
        const data = JSON.parse(event.data);
        
        // Handle new messages
        if (data.type === "NEW_MESSAGE") {
          if (data.payload.swapRequestId === swapRequest.id) {
            refreshMessages();
          }
        }
      } catch (err) {
        console.error("Error parsing WebSocket message:", err);
      }
    });
    
    socket.addEventListener("close", () => {
      setWsConnected(false);
    });
    
    socket.addEventListener("error", () => {
      setWsConnected(false);
      setError("Could not connect to chat server. Messages may not update in real-time.");
    });
    
    setWebsocket(socket);
    
    // Clean up on unmount
    return () => {
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.close();
      }
    };
  }, [swapRequest.id, refreshMessages]);

  // Refresh messages periodically if WebSocket is not connected
  useEffect(() => {
    let interval: number | undefined;
    
    if (!wsConnected) {
      interval = window.setInterval(() => {
        refreshMessages();
      }, 5000); // Every 5 seconds
    }
    
    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [wsConnected, refreshMessages]);

  const handleSendMessage = async () => {
    if (!messageText.trim()) return;
    
    try {
      setIsSubmitting(true);
      await sendMessage(swapRequest.id, messageText);
      setMessageText("");
    } catch (error) {
      console.error("Failed to send message:", error);
    } finally {
      setIsSubmitting(false);
    }
  };
  
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Group messages by date for better visual separation
  const groupMessagesByDate = (messages: Message[]) => {
    const groups: { [date: string]: Message[] } = {};
    
    messages.forEach(message => {
      const date = message.createdAt ? new Date(message.createdAt as Date).toLocaleDateString() : 'Today';
      if (!groups[date]) {
        groups[date] = [];
      }
      groups[date].push(message);
    });
    
    return Object.entries(groups);
  };
  
  const groupedMessages = groupMessagesByDate(messages);

  return (
    <div className="flex flex-col h-full">
      {error && (
        <div className="bg-yellow-50 px-2 py-1 rounded-md mb-1.5 flex items-center text-[11px] text-yellow-800">
          <AlertCircle className="h-3 w-3 mr-1 text-yellow-500 flex-shrink-0" />
          {error}
        </div>
      )}
      
      {wsConnected && (
        <div className="bg-green-50 px-2 py-1 rounded-md mb-1.5 flex items-center text-[11px] text-green-800">
          <CheckCircle className="h-3 w-3 mr-1 text-green-500 flex-shrink-0" />
          Connected to real-time chat
        </div>
      )}
      
      <ScrollArea className="flex-grow">
        <div className="p-2 space-y-3">
          {isLoadingMessages ? (
            <div className="text-center py-4">
              <div className="animate-pulse space-y-3">
                <div className="h-10 bg-gray-100 rounded-md w-3/4 mx-auto"></div>
                <div className="h-10 bg-gray-100 rounded-md w-1/2 ml-auto"></div>
                <div className="h-10 bg-gray-100 rounded-md w-2/3"></div>
              </div>
            </div>
          ) : messages.length > 0 ? (
            <>
              {groupedMessages.map(([date, dateMessages]) => (
                <div key={date} className="space-y-2">
                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-gray-200"></div>
                    </div>
                    <div className="relative flex justify-center">
                      <span className="bg-white px-1.5 text-[10px] text-gray-500">
                        {new Date(date).toLocaleDateString(undefined, { 
                          weekday: 'short', 
                          month: 'short', 
                          day: 'numeric' 
                        })}
                      </span>
                    </div>
                  </div>
                  
                  {dateMessages.map(message => {
                    // Get sender name for display
                    let senderName = '';
                    if (message.senderId !== user?.id) {
                      // Get sender name from swap request user data
                      if (swapRequest.requesterId === message.senderId && (swapRequest as any).requesterUser) {
                        senderName = `${(swapRequest as any).requesterUser.firstName} ${(swapRequest as any).requesterUser.lastName}`;
                      } else if (swapRequest.responderId === message.senderId && (swapRequest as any).responderUser) {
                        senderName = `${(swapRequest as any).responderUser.firstName} ${(swapRequest as any).responderUser.lastName}`;
                      }
                    }
                    
                    return (
                      <MessageItem 
                        key={message.id} 
                        message={message} 
                        isOwnMessage={message.senderId === user?.id}
                        senderName={senderName}
                      />
                    );
                  })}
                </div>
              ))}
              <div ref={scrollRef} />
            </>
          ) : (
            <div className="text-center py-6">
              <div className="h-8 w-8 rounded-full bg-gray-100 mx-auto flex items-center justify-center mb-2">
                <Send className="h-4 w-4 text-gray-400" />
              </div>
              <h3 className="text-sm font-medium text-gray-900">No messages yet</h3>
              <p className="text-[11px] text-gray-500 mt-0.5">Send a message to start</p>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Message input */}
      <div className="border-t p-2">
        <div className="flex items-end">
          <Textarea
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            className="min-h-[60px] resize-none text-[13px]"
            disabled={isSubmitting || swapRequest.status === "cancelled"}
          />
          <Button
            className="ml-1.5 h-8 w-8 rounded-full p-0 flex-shrink-0"
            onClick={handleSendMessage}
            disabled={isSubmitting || !messageText.trim() || swapRequest.status === "cancelled"}
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
        {swapRequest.status === "cancelled" && (
          <p className="text-[11px] text-gray-500 mt-1">
            This swap request was cancelled.
          </p>
        )}
      </div>
    </div>
  );
}
