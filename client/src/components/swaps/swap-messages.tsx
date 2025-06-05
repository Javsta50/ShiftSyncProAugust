import { useState, useEffect, useRef } from "react";
import { Message, SwapRequest } from "@shared/schema";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useSwaps } from "@/hooks/use-swaps";
import { useAuth } from "@/hooks/use-auth";
import { formatDistanceToNow } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { Send, Check, CheckCheck, Handshake, X, Trash2 } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

interface SwapMessagesProps {
  swapRequest: SwapRequest;
  messages: Message[];
  requesterUser: any;
  responderUser: any;
}

export function SwapMessages({ 
  swapRequest, 
  messages, 
  requesterUser, 
  responderUser 
}: SwapMessagesProps) {
  const { user } = useAuth();
  const { sendMessage, markMessageAsRead, markSwapAgreed, rejectSwapRequest, deleteSwapRequest } = useSwaps();
  const { toast } = useToast();
  
  const [messageText, setMessageText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isAgreeing, setIsAgreeing] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  // Initialize chat context
  const otherUser = user?.id === requesterUser?.id ? responderUser : requesterUser;
  const isRequester = user?.id === requesterUser?.id;
  
  // Debug logging
  console.log('SwapRequest data:', swapRequest);
  console.log('User ID:', user?.id);
  console.log('Is Requester:', isRequester);
  console.log('Swap Status:', swapRequest.status);
  console.log('Requester Agreed:', swapRequest.requesterAgreed);
  console.log('Responder Agreed:', swapRequest.responderAgreed);
  
  // Scroll to bottom of messages whenever messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);
  
  // Mark unread messages as read
  useEffect(() => {
    const markUnreadMessages = async () => {
      const unreadMessages = messages.filter(
        m => !m.isRead && m.senderId !== user?.id
      );
      
      for (const message of unreadMessages) {
        await markMessageAsRead(message.id);
      }
    };
    
    if (messages.length > 0 && user) {
      markUnreadMessages();
    }
  }, [messages, user, markMessageAsRead]);
  
  const handleSendMessage = async () => {
    if (!messageText.trim()) return;
    
    setIsSending(true);
    try {
      await sendMessage(swapRequest.id, messageText);
      setMessageText("");
    } catch (error) {
      toast({
        title: "Failed to send message",
        description: "Something went wrong. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleDealAgreed = async () => {
    setIsAgreeing(true);
    try {
      await markSwapAgreed(swapRequest.id);
    } catch (error) {
      toast({
        title: "Failed to agree to deal",
        description: "Something went wrong. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsAgreeing(false);
    }
  };

  const handleRejectRequest = async () => {
    setIsRejecting(true);
    try {
      await rejectSwapRequest(swapRequest.id);
      toast({
        title: "Request rejected",
        description: "You have rejected this swap request.",
      });
    } catch (error) {
      toast({
        title: "Failed to reject request",
        description: "Something went wrong. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsRejecting(false);
    }
  };

  const handleDeleteConversation = async () => {
    setIsDeleting(true);
    try {
      await deleteSwapRequest(swapRequest.id);
    } catch (error) {
      toast({
        title: "Failed to delete conversation",
        description: "Something went wrong. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsDeleting(false);
    }
  };
  
  // Get user initials for avatar
  const getUserInitials = (userId: number) => {
    if (userId === requesterUser?.id && requesterUser) {
      return (requesterUser.firstName[0] + requesterUser.lastName[0]).toUpperCase();
    } else if (userId === responderUser?.id && responderUser) {
      return (responderUser.firstName[0] + responderUser.lastName[0]).toUpperCase();
    }
    return "??";
  };
  
  // Get user name for display
  const getUserName = (userId: number) => {
    if (userId === requesterUser?.id && requesterUser) {
      return `${requesterUser.firstName} ${requesterUser.lastName}`;
    } else if (userId === responderUser?.id && responderUser) {
      return `${responderUser.firstName} ${responderUser.lastName}`;
    }
    return "Unknown User";
  };
  
  // Format message timestamp
  const formatMessageTime = (timestamp: string | Date | null) => {
    if (!timestamp) return "Unknown time";
    return formatDistanceToNow(new Date(timestamp), { addSuffix: true });
  };
  
  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="px-4 py-3 border-b">
        <div className="flex justify-between items-start">
          <div>
            <CardTitle className="text-lg">
              Chat with {otherUser ? `${otherUser.firstName} ${otherUser.lastName}` : 'Swap Partner'}
            </CardTitle>
            <CardDescription>
              Discuss and coordinate your shift swap
            </CardDescription>
          </div>
          
          {/* Action buttons */}
          <div className="flex gap-2">
            {/* Reject button for responders of pending requests */}
            {!isRequester && swapRequest.status === 'pending' && (
              <Button
                variant="destructive"
                size="sm"
                onClick={handleRejectRequest}
                disabled={isRejecting}
              >
                <X className="h-4 w-4 mr-1" />
                {isRejecting ? "Rejecting..." : "Reject"}
              </Button>
            )}
            
            {/* Delete conversation button for all participants */}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDeleteConversation}
              disabled={isDeleting}
              className="text-gray-500 hover:text-red-600"
            >
              <Trash2 className="h-4 w-4 mr-1" />
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="flex-grow p-0 overflow-hidden">
        <ScrollArea className="h-[400px] px-4 py-4">
          <div className="space-y-4">
            {/* System message */}
            <div className="bg-muted/50 rounded-md p-3 text-center text-sm text-muted-foreground">
              <p>This is the beginning of your conversation about the shift swap.</p>
              <p>Discuss details and confirm your swap here.</p>
            </div>
            
            {/* Chat messages */}
            {messages.map((message) => {
              const isOwnMessage = message.senderId === user?.id;
              
              return (
                <div 
                  key={message.id}
                  className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'} gap-2 items-start`}
                >
                  {!isOwnMessage && (
                    <Avatar className="h-8 w-8">
                      <AvatarFallback>{getUserInitials(message.senderId)}</AvatarFallback>
                    </Avatar>
                  )}
                  
                  <div className={`max-w-[75%] ${isOwnMessage ? 'bg-primary text-primary-foreground' : 'bg-muted'} p-3 rounded-lg`}>
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-xs font-medium">
                        {isOwnMessage ? 'You' : getUserName(message.senderId)}
                      </span>
                      <span className="text-xs opacity-70">
                        {formatMessageTime(message.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm break-words">{message.content}</p>
                    
                    {/* Read status indicators */}
                    {isOwnMessage && (
                      <div className="flex justify-end mt-1">
                        {message.isRead ? (
                          <CheckCheck className="h-3.5 w-3.5 opacity-70" />
                        ) : (
                          <Check className="h-3.5 w-3.5 opacity-70" />
                        )}
                      </div>
                    )}
                  </div>
                  
                  {isOwnMessage && (
                    <Avatar className="h-8 w-8">
                      <AvatarFallback>{getUserInitials(message.senderId)}</AvatarFallback>
                    </Avatar>
                  )}
                </div>
              );
            })}
            
            {/* Always visible div at the end for scrolling */}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>
      </CardContent>
      
      {/* Deal Agreed Section - Only show if swap is pending or accepted and not completed */}
      {(swapRequest.status === 'pending' || swapRequest.status === 'accepted') && (
        <div className="px-4 py-3 border-t bg-muted/20">
          <div className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">
              Ready to finalize this swap?
            </div>
            <div className="flex items-center gap-2">
              {/* Show agreement status */}
              <div className="flex items-center gap-2 text-xs">
                {isRequester ? (
                  <>
                    <span className={swapRequest.requesterAgreed ? "text-green-600" : "text-muted-foreground"}>
                      You: {swapRequest.requesterAgreed ? "✓ Agreed" : "Pending"}
                    </span>
                    <span className={swapRequest.responderAgreed ? "text-green-600" : "text-muted-foreground"}>
                      {otherUser?.firstName}: {swapRequest.responderAgreed ? "✓ Agreed" : "Pending"}
                    </span>
                  </>
                ) : (
                  <>
                    <span className={swapRequest.requesterAgreed ? "text-green-600" : "text-muted-foreground"}>
                      {requesterUser?.firstName}: {swapRequest.requesterAgreed ? "✓ Agreed" : "Pending"}
                    </span>
                    <span className={swapRequest.responderAgreed ? "text-green-600" : "text-muted-foreground"}>
                      You: {swapRequest.responderAgreed ? "✓ Agreed" : "Pending"}
                    </span>
                  </>
                )}
              </div>
              
              {/* Deal Agreed Button */}
              {((isRequester && !swapRequest.requesterAgreed) || (!isRequester && !swapRequest.responderAgreed)) && (
                <Button
                  size="sm"
                  onClick={handleDealAgreed}
                  disabled={isAgreeing}
                  className="bg-green-600 hover:bg-green-700 text-white"
                >
                  <Handshake className="h-4 w-4 mr-1" />
                  {isAgreeing ? "Agreeing..." : "Deal Agreed"}
                </Button>
              )}
              
              {/* Show completion message if both agreed */}
              {swapRequest.requesterAgreed && swapRequest.responderAgreed && (
                <div className="text-sm font-medium text-green-600">
                  🎉 Deal completed!
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      
      <CardFooter className="p-3 border-t bg-card">
        <form 
          className="flex w-full gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
        >
          <Textarea
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            placeholder="Type your message here..."
            className="flex-grow min-h-[60px] max-h-[120px]"
            disabled={isSending || swapRequest.status === 'declined' || swapRequest.status === 'cancelled' || swapRequest.status === 'completed'}
          />
          <Button 
            type="submit" 
            size="icon"
            disabled={isSending || !messageText.trim() || swapRequest.status === 'declined' || swapRequest.status === 'cancelled' || swapRequest.status === 'completed'}
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </CardFooter>
    </Card>
  );
}