import { createContext, useContext, useState, ReactNode } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { SwapRequest, InsertSwapRequest, Message, InsertMessage, SwapMatch } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";

interface SwapContextType {
  swapRequests: SwapRequest[];
  isLoading: boolean;
  selectedSwapRequest: SwapRequest | null;
  setSelectedSwapRequest: (swapRequest: SwapRequest | null) => void;
  createSwapRequest: (data: Omit<InsertSwapRequest, 'requesterId'>) => Promise<void>;
  updateSwapRequest: (id: number, data: Partial<InsertSwapRequest>) => Promise<void>;
  deleteSwapRequest: (id: number) => Promise<void>;
  rejectSwapRequest: (id: number) => Promise<void>;
  findPotentialSwaps: (shiftId: number) => Promise<SwapMatch[]>;
  messages: Message[];
  isLoadingMessages: boolean;
  sendMessage: (swapRequestId: number, content: string) => Promise<void>;
  markMessageAsRead: (messageId: number) => Promise<void>;
  markSwapAgreed: (swapRequestId: number, agreedResponderShiftId?: number) => Promise<void>;
  markSwapUnAgreed: (swapRequestId: number) => Promise<void>;
  refreshSwapRequests: () => void;
  refreshMessages: () => void;
}

const SwapContext = createContext<SwapContextType | null>(null);

export const SwapProvider = ({ children }: { children: ReactNode }) => {
  const { toast } = useToast();
  const { user } = useAuth();
  const [selectedSwapRequest, setSelectedSwapRequest] = useState<SwapRequest | null>(null);
  
  // Fetch swap requests
  const { 
    data: swapRequests = [], 
    isLoading,
    refetch: refreshSwapRequests
  } = useQuery<SwapRequest[]>({ 
    queryKey: ['/api/swap-requests'],
    staleTime: 60000, // 1 minute
  });
  
  // Fetch messages for selected swap request
  const { 
    data: messages = [], 
    isLoading: isLoadingMessages,
    refetch: refreshMessages
  } = useQuery<Message[]>({ 
    queryKey: ['/api/messages', selectedSwapRequest?.id],
    queryFn: async () => {
      if (!selectedSwapRequest?.id) return [];
      const res = await apiRequest('GET', `/api/messages/${selectedSwapRequest.id}`);
      return res.json();
    },
    enabled: !!selectedSwapRequest,
    staleTime: 5000, // 5 seconds
  });
  
  // Create swap request mutation
  const createSwapRequestMutation = useMutation({
    mutationFn: async (data: Omit<InsertSwapRequest, 'requesterId'>) => {
      const res = await apiRequest('POST', '/api/swap-requests', data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/swap-requests'] });
      toast({
        title: "Swap request created",
        description: "Your swap request has been created successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Failed to create swap request",
        description: error.message || "Something went wrong. Please try again.",
      });
    }
  });
  
  // Update swap request mutation
  const updateSwapRequestMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number, data: Partial<InsertSwapRequest> }) => {
      const res = await apiRequest('PATCH', `/api/swap-requests/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/swap-requests'] });
      toast({
        title: "Swap request updated",
        description: "Your swap request has been updated successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Failed to update swap request",
        description: error.message || "Something went wrong. Please try again.",
      });
    }
  });
  
  // Find potential swaps mutation
  const findPotentialSwapsMutation = useMutation({
    mutationFn: async (shiftId: number) => {
      const res = await apiRequest('GET', `/api/find-matches/${shiftId}`, undefined);
      return res.json() as Promise<SwapMatch[]>;
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Failed to find potential swaps",
        description: error.message || "Something went wrong. Please try again.",
      });
      return [] as SwapMatch[];
    }
  });
  
  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async ({ swapRequestId, content }: { swapRequestId: number, content: string }) => {
      const messageData: Omit<InsertMessage, 'senderId'> = {
        swapRequestId,
        content,
        isRead: false
      };
      
      const res = await apiRequest('POST', '/api/messages', messageData);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/messages', selectedSwapRequest?.id] });
      refreshMessages();
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Failed to send message",
        description: error.message || "Something went wrong. Please try again.",
      });
    }
  });
  
  // Mark message as read mutation
  const markMessageAsReadMutation = useMutation({
    mutationFn: async (messageId: number) => {
      const res = await apiRequest('PATCH', `/api/messages/${messageId}/read`, {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/messages'] });
      queryClient.invalidateQueries({ queryKey: ['/api/messages/unread-count'] });
      queryClient.invalidateQueries({ queryKey: ['/api/swap-requests'] });
    }
  });

  // Mark swap as agreed mutation
  const markSwapAgreedMutation = useMutation({
    mutationFn: async ({ swapRequestId, agreedResponderShiftId }: { swapRequestId: number, agreedResponderShiftId?: number }) => {
      const res = await apiRequest('POST', `/api/swap-requests/${swapRequestId}/agree`, { agreedResponderShiftId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/swap-requests'] });
      queryClient.invalidateQueries({ queryKey: ['/api/swap-requests/agreed'] });
      toast({
        title: "Deal agreed",
        description: "You have agreed to this swap deal.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Failed to agree to deal",
        description: error.message || "Something went wrong. Please try again.",
      });
    }
  });

  // Mark swap as un-agreed mutation
  const markSwapUnAgreedMutation = useMutation({
    mutationFn: async (swapRequestId: number) => {
      const res = await apiRequest('POST', `/api/swap-requests/${swapRequestId}/unagree`, {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/swap-requests'] });
      queryClient.invalidateQueries({ queryKey: ['/api/swap-requests/agreed'] });
      toast({
        title: "Agreement withdrawn",
        description: "You have withdrawn your agreement to this swap.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Failed to withdraw agreement",
        description: error.message || "Something went wrong. Please try again.",
      });
    }
  });

  // Reject swap request mutation
  const rejectSwapRequestMutation = useMutation({
    mutationFn: async (swapRequestId: number) => {
      const res = await apiRequest('POST', `/api/swap-requests/${swapRequestId}/reject`, {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/swap-requests'] });
      toast({
        title: "Request rejected",
        description: "You have rejected this swap request.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Failed to reject request",
        description: error.message || "Something went wrong. Please try again.",
      });
    }
  });

  // Delete swap request mutation
  const deleteSwapRequestMutation = useMutation({
    mutationFn: async (swapRequestId: number) => {
      const res = await apiRequest('DELETE', `/api/swap-requests/${swapRequestId}`, {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/swap-requests'] });
      queryClient.invalidateQueries({ queryKey: ['/api/messages'] });
      setSelectedSwapRequest(null);
      toast({
        title: "Request deleted",
        description: "The swap request and all conversations have been deleted.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Failed to delete request",
        description: error.message || "Something went wrong. Please try again.",
      });
    }
  });
  
  // Create a new swap request
  const createSwapRequest = async (data: Omit<InsertSwapRequest, 'requesterId'>) => {
    await createSwapRequestMutation.mutateAsync(data);
  };
  
  // Update an existing swap request
  const updateSwapRequest = async (id: number, data: Partial<InsertSwapRequest>) => {
    await updateSwapRequestMutation.mutateAsync({ id, data });
  };
  
  // Find potential swaps for a shift
  const findPotentialSwaps = async (shiftId: number): Promise<SwapMatch[]> => {
    return await findPotentialSwapsMutation.mutateAsync(shiftId);
  };
  
  // Send a message in a swap request
  const sendMessage = async (swapRequestId: number, content: string) => {
    await sendMessageMutation.mutateAsync({ swapRequestId, content });
  };
  
  // Mark a message as read
  const markMessageAsRead = async (messageId: number) => {
    await markMessageAsReadMutation.mutateAsync(messageId);
  };

  // Mark swap as agreed
  const markSwapAgreed = async (swapRequestId: number, agreedResponderShiftId?: number) => {
    await markSwapAgreedMutation.mutateAsync({ swapRequestId, agreedResponderShiftId });
  };

  // Mark swap as un-agreed
  const markSwapUnAgreed = async (swapRequestId: number) => {
    await markSwapUnAgreedMutation.mutateAsync(swapRequestId);
  };

  // Reject swap request
  const rejectSwapRequest = async (swapRequestId: number) => {
    await rejectSwapRequestMutation.mutateAsync(swapRequestId);
  };

  // Delete swap request
  const deleteSwapRequest = async (swapRequestId: number) => {
    await deleteSwapRequestMutation.mutateAsync(swapRequestId);
  };
  
  return (
    <SwapContext.Provider
      value={{
        swapRequests,
        isLoading,
        selectedSwapRequest,
        setSelectedSwapRequest,
        createSwapRequest,
        updateSwapRequest,
        deleteSwapRequest,
        rejectSwapRequest,
        findPotentialSwaps,
        messages,
        isLoadingMessages,
        sendMessage,
        markMessageAsRead,
        markSwapAgreed,
        markSwapUnAgreed,
        refreshSwapRequests: () => { refreshSwapRequests(); },
        refreshMessages: () => { refreshMessages(); }
      }}
    >
      {children}
    </SwapContext.Provider>
  );
};

export const useSwaps = (): SwapContextType => {
  const context = useContext(SwapContext);
  if (context === null) {
    throw new Error("useSwaps must be used within a SwapProvider");
  }
  return context;
};
