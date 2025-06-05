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
  const { messages, sendMessage, isLoadingMessages, refreshMessages } = useSwaps();
  const { user } = useAuth();
  const [messageText, setMessageText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [websocket, setWebsocket] = useState<WebSocket | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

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
        <div className="bg-yellow-50 p-2 rounded-md mb-2 flex items-center text-sm text-yellow-800">
          <AlertCircle className="h-4 w-4 mr-1 text-yellow-500" />
          {error}
        </div>
      )}
      
      {wsConnected && (
        <div className="bg-green-50 p-2 rounded-md mb-2 flex items-center text-sm text-green-800">
          <CheckCircle className="h-4 w-4 mr-1 text-green-500" />
          Connected to real-time chat
        </div>
      )}
      
      <ScrollArea className="flex-grow">
        <div className="p-3 space-y-6">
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
                <div key={date} className="space-y-3">
                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-gray-200"></div>
                    </div>
                    <div className="relative flex justify-center">
                      <span className="bg-white px-2 text-xs text-gray-500">
                        {new Date(date).toLocaleDateString(undefined, { 
                          weekday: 'long', 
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
            <div className="text-center py-12">
              <div className="h-12 w-12 rounded-full bg-gray-100 mx-auto flex items-center justify-center mb-3">
                <Send className="h-6 w-6 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900">No messages yet</h3>
              <p className="text-gray-500 mt-1">Send a message to start the conversation</p>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Message input */}
      <div className="border-t p-3">
        <div className="flex items-end">
          <Textarea
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            className="min-h-[80px] resize-none"
            disabled={isSubmitting || swapRequest.status === "cancelled" || swapRequest.status === "declined"}
          />
          <Button
            className="ml-2 h-10 w-10 rounded-full p-0 flex-shrink-0"
            onClick={handleSendMessage}
            disabled={isSubmitting || !messageText.trim() || swapRequest.status === "cancelled" || swapRequest.status === "declined"}
          >
            <Send className="h-5 w-5" />
          </Button>
        </div>
        {(swapRequest.status === "cancelled" || swapRequest.status === "declined") && (
          <p className="text-sm text-gray-500 mt-1">
            This swap request is no longer active. Message sending has been disabled.
          </p>
        )}
      </div>
    </div>
  );
}
