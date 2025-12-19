import { useState, useEffect } from "react";
import { useRoute, Link } from "wouter";
import { CalendarProvider } from "@/hooks/use-calendar";
import { SwapProvider } from "@/hooks/use-swaps";
import { useSwaps } from "@/hooks/use-swaps";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { format } from "date-fns";
import Chat from "@/components/messages/chat";
import { Helmet } from "react-helmet-async";
import { ChevronLeft, MessageSquare, Calendar, User, Clock } from "lucide-react";
import { DeleteSwapRequestDialog } from "@/components/swaps/delete-swap-request-dialog";

export default function Messages() {
  return (
    <CalendarProvider>
      <SwapProvider>
        <MessagesContent />
      </SwapProvider>
    </CalendarProvider>
  );
}

function MessagesContent() {
  const [match, params] = useRoute("/messages/:id");
  const { swapRequests, messages, selectedSwapRequest, setSelectedSwapRequest, isLoading, markSwapAgreed, markSwapUnAgreed, rejectSwapRequest, deleteSwapRequest } = useSwaps();
  const { user } = useAuth();
  const { toast } = useToast();
  const [isAgreeing, setIsAgreeing] = useState(false);
  const [isUnagreeing, setIsUnagreeing] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUndoingDecline, setIsUndoingDecline] = useState(false);

  const handleDealAgreed = async () => {
    if (!selectedSwapRequest) return;
    
    setIsAgreeing(true);
    try {
      await markSwapAgreed(selectedSwapRequest.id);
      toast({
        title: "Deal agreed",
        description: "You have agreed to this swap deal.",
      });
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

  const handleDealUnAgreed = async () => {
    if (!selectedSwapRequest) return;
    
    setIsUnagreeing(true);
    try {
      await markSwapUnAgreed(selectedSwapRequest.id);
      toast({
        title: "Agreement withdrawn",
        description: "You have withdrawn your agreement to this swap.",
      });
    } catch (error) {
      toast({
        title: "Failed to withdraw agreement",
        description: "Something went wrong. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsUnagreeing(false);
    }
  };

  const handleRejectRequest = async () => {
    if (!selectedSwapRequest) return;
    
    setIsRejecting(true);
    try {
      await rejectSwapRequest(selectedSwapRequest.id);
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

  const handleUndoDecline = async () => {
    if (!selectedSwapRequest) return;
    
    setIsUndoingDecline(true);
    try {
      const response = await fetch(`/api/swap-requests/${selectedSwapRequest.id}/undo-decline`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to undo decline');
      }

      toast({
        title: "Decline undone",
        description: "The swap request has been restored to pending status.",
      });
      
      // Refresh the page to show updated status
      window.location.reload();
    } catch (error) {
      toast({
        title: "Failed to undo decline",
        description: error instanceof Error ? error.message : "Something went wrong. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsUndoingDecline(false);
    }
  };

  const handleDeleteConversation = async () => {
    if (!selectedSwapRequest) return;
    
    setIsDeleting(true);
    try {
      await deleteSwapRequest(selectedSwapRequest.id);
      setSelectedSwapRequest(null);
      toast({
        title: "Conversation deleted",
        description: "The conversation has been deleted.",
      });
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

  useEffect(() => {
    // Check for URL query parameter for new swap requests
    const urlParams = new URLSearchParams(window.location.search);
    const requestId = urlParams.get('request');
    
    if (requestId) {
      const swapId = parseInt(requestId);
      const swap = swapRequests.find(s => s.id === swapId);
      if (swap) {
        setSelectedSwapRequest(swap);
        // Clear the query parameter from URL
        window.history.replaceState({}, '', '/messages');
      }
    } else if (match && params?.id) {
      const swapId = parseInt(params.id);
      const swap = swapRequests.find(s => s.id === swapId);
      if (swap) {
        setSelectedSwapRequest(swap);
      }
    } else {
      setSelectedSwapRequest(null);
    }
  }, [match, params, swapRequests, setSelectedSwapRequest]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="outline" className="bg-yellow-100 text-yellow-800 border-yellow-300">Pending</Badge>;
      case "accepted":
        return <Badge variant="outline" className="bg-blue-100 text-blue-800 border-blue-300">Accepted</Badge>;
      case "completed":
        return <Badge variant="outline" className="bg-green-100 text-green-800 border-green-300">Completed</Badge>;
      case "declined":
        return <Badge variant="outline" className="bg-red-100 text-red-800 border-red-300">Declined</Badge>;
      case "cancelled":
        return <Badge variant="outline" className="bg-gray-100 text-gray-800 border-gray-300">Cancelled</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <>
      <Helmet>
        <title>
          {selectedSwapRequest 
            ? `ShiftSyncpro - Swap Request` 
            : "ShiftSyncpro - Messages"}
        </title>
        <meta name="description" content="Communicate with other paramedics about shift swaps. Arrange swap details and confirm arrangements." />
      </Helmet>

      <div className="container mx-auto px-4 py-6">
        {selectedSwapRequest ? (
          <div>
            <div className="mb-3 md:mb-6">
              <Link href="/messages">
                <Button variant="ghost" className="p-0 h-auto mb-1 text-xs md:text-sm">
                  <ChevronLeft className="h-3 w-3 md:h-4 md:w-4 mr-0.5" /> Back to all messages
                </Button>
              </Link>
              <div className="flex justify-between items-start gap-2">
                <div className="min-w-0 flex-1">
                  <h1 className="text-base md:text-2xl font-bold text-gray-900 leading-tight">
                    {/* Show the other person's name - if current user is requester, show responder; if current user is responder, show requester */}
                    {selectedSwapRequest.requesterId === user?.id 
                      ? ((selectedSwapRequest as any).responderUser 
                        ? `${(selectedSwapRequest as any).responderUser.firstName} ${(selectedSwapRequest as any).responderUser.lastName}`
                        : 'Awaiting responder')
                      : ((selectedSwapRequest as any).requesterUser 
                        ? `${(selectedSwapRequest as any).requesterUser.firstName} ${(selectedSwapRequest as any).requesterUser.lastName}`
                        : 'Unknown user')} - {(selectedSwapRequest as any).requesterShift && (selectedSwapRequest as any).requesterShift.date 
                      ? format(new Date((selectedSwapRequest as any).requesterShift.date), 'MMM d, yyyy')
                      : 'Unknown date'} - {(selectedSwapRequest as any).requesterShift?.shiftType || 'Unknown shift'}
                  </h1>
                  <p className="text-[11px] md:text-sm text-gray-600 mt-0.5">
                    Created {selectedSwapRequest.createdAt ? format(new Date(selectedSwapRequest.createdAt), 'MMM d, yyyy') : 'Unknown date'}
                  </p>
                </div>
                <div className="flex items-center gap-1 md:gap-2 flex-shrink-0">
                  {getStatusBadge(selectedSwapRequest.status)}
                  {selectedSwapRequest.requesterId === user?.id && !(selectedSwapRequest.requesterAgreed && selectedSwapRequest.responderAgreed) && (
                    <DeleteSwapRequestDialog 
                      swapRequest={selectedSwapRequest} 
                      variant="outline" 
                      size="sm"
                    />
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 md:gap-6">
              <div className="lg:col-span-2 order-1 lg:order-1">
                <Card className="min-h-[400px] h-[calc(100vh-280px)] sm:h-[calc(100vh-300px)] md:h-[calc(100vh-320px)] lg:h-[calc(80vh-180px)] flex flex-col">
                  <CardHeader className="pb-2 px-3 pt-3 md:pb-3 md:px-6 md:pt-6 flex-shrink-0">
                    <CardTitle className="text-base md:text-xl">Chat</CardTitle>
                  </CardHeader>
                  <CardContent className="flex-grow overflow-hidden px-3 pb-3 md:px-6 md:pb-6">
                    <Chat swapRequest={selectedSwapRequest} />
                  </CardContent>
                </Card>
              </div>

              <div className="order-2 lg:order-2">
                <Card className="max-h-[60vh] lg:max-h-none overflow-y-auto">
                  <CardHeader className="pb-3 sticky top-0 bg-white z-10">
                    <CardTitle>Swap Details</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <h3 className="text-sm font-medium text-gray-500">Status</h3>
                      <div className="mt-1">{getStatusBadge(selectedSwapRequest.status)}</div>
                    </div>
                    
                    <Separator />
                    
                    <div>
                      <h3 className="text-sm font-medium text-gray-500">Requester</h3>
                      <div className="mt-1">
                        <p className="flex items-center">
                          <User className="h-4 w-4 mr-1 text-gray-400" />
                          {selectedSwapRequest.requesterId === user?.id 
                            ? `You (${user.firstName} ${user.lastName})` 
                            : (selectedSwapRequest as any).requesterUser 
                              ? `${(selectedSwapRequest as any).requesterUser.firstName} ${(selectedSwapRequest as any).requesterUser.lastName}`
                              : "Another paramedic"}
                        </p>
                        {(selectedSwapRequest as any).requesterUser && (
                          <p className="text-xs text-gray-500 mt-1 ml-5">
                            {(selectedSwapRequest as any).requesterUser.paramedicBase || (selectedSwapRequest as any).requesterUser.hub}
                          </p>
                        )}
                      </div>
                    </div>
                    
                    <div>
                      <h3 className="text-sm font-medium text-gray-500">Responder</h3>
                      <div className="mt-1">
                        <p className="flex items-center">
                          <User className="h-4 w-4 mr-1 text-gray-400" />
                          {selectedSwapRequest.responderId 
                            ? (selectedSwapRequest.responderId === user?.id 
                              ? `You (${user.firstName} ${user.lastName})` 
                              : (selectedSwapRequest as any).responderUser 
                                ? `${(selectedSwapRequest as any).responderUser.firstName} ${(selectedSwapRequest as any).responderUser.lastName}`
                                : "Another paramedic") 
                            : "Not yet assigned"}
                        </p>
                        {(selectedSwapRequest as any).responderUser && (
                          <p className="text-xs text-gray-500 mt-1 ml-5">
                            {(selectedSwapRequest as any).responderUser.paramedicBase || (selectedSwapRequest as any).responderUser.hub}
                          </p>
                        )}
                      </div>
                    </div>
                    
                    <Separator />
                    
                    <div>
                      <h3 className="text-sm font-medium text-gray-500 mb-3">Shift Swap Agreement</h3>
                      
                      <div className="space-y-4">
                        {/* Requester's shift - what they need covered */}
                        {(selectedSwapRequest as any).requesterShift && (
                          <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg">
                            <p className="text-sm font-semibold text-orange-800 mb-2">
                              {selectedSwapRequest.requesterId === user?.id 
                                ? "You" 
                                : `${(selectedSwapRequest as any).requesterUser?.firstName || 'Requester'} ${(selectedSwapRequest as any).requesterUser?.lastName || ''}`} - needs shift covered
                            </p>
                            <div className="text-sm text-orange-700 space-y-1">
                              <p className="flex items-center">
                                <Calendar className="h-4 w-4 mr-2 text-orange-500" />
                                {format(new Date((selectedSwapRequest as any).requesterShift.date), 'EEEE, MMM d, yyyy')}
                              </p>
                              <p className="flex items-center">
                                <Clock className="h-4 w-4 mr-2 text-orange-500" />
                                {(selectedSwapRequest as any).requesterShift.startTime} - {(selectedSwapRequest as any).requesterShift.endTime}
                                <span className="ml-2 px-2 py-0.5 bg-orange-200 text-orange-800 rounded text-xs font-medium capitalize">
                                  {(selectedSwapRequest as any).requesterShift.shiftType?.replace('_', ' ') || 'Shift'}
                                </span>
                              </p>
                            </div>
                            <p className="text-xs text-orange-600 mt-2 italic">
                              {selectedSwapRequest.responderId === user?.id 
                                ? "You" 
                                : (selectedSwapRequest as any).responderUser 
                                  ? `${(selectedSwapRequest as any).responderUser.firstName}`
                                  : 'Responder'} will work this shift
                            </p>
                          </div>
                        )}
                        
                        {/* Responder's shift - what they need covered (if available) */}
                        {(selectedSwapRequest as any).responderShift && (
                          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                            <p className="text-sm font-semibold text-blue-800 mb-2">
                              {selectedSwapRequest.responderId === user?.id 
                                ? "You" 
                                : (selectedSwapRequest as any).responderUser 
                                  ? `${(selectedSwapRequest as any).responderUser.firstName} ${(selectedSwapRequest as any).responderUser.lastName}`
                                  : 'Responder'} - needs shift covered
                            </p>
                            <div className="text-sm text-blue-700 space-y-1">
                              <p className="flex items-center">
                                <Calendar className="h-4 w-4 mr-2 text-blue-500" />
                                {format(new Date((selectedSwapRequest as any).responderShift.date), 'EEEE, MMM d, yyyy')}
                              </p>
                              <p className="flex items-center">
                                <Clock className="h-4 w-4 mr-2 text-blue-500" />
                                {(selectedSwapRequest as any).responderShift.startTime} - {(selectedSwapRequest as any).responderShift.endTime}
                                <span className="ml-2 px-2 py-0.5 bg-blue-200 text-blue-800 rounded text-xs font-medium capitalize">
                                  {(selectedSwapRequest as any).responderShift.shiftType?.replace('_', ' ') || 'Shift'}
                                </span>
                              </p>
                            </div>
                            <p className="text-xs text-blue-600 mt-2 italic">
                              {selectedSwapRequest.requesterId === user?.id 
                                ? "You" 
                                : `${(selectedSwapRequest as any).requesterUser?.firstName || 'Requester'}`} will work this shift
                            </p>
                          </div>
                        )}
                        
                        {/* Show message if responder shift is not set */}
                        {!(selectedSwapRequest as any).responderShift && (selectedSwapRequest as any).requesterShift && (
                          <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg">
                            <p className="text-sm text-gray-600 italic">
                              The shift to be covered in return has not been specified. Please discuss details in the chat.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <Separator />
                    
                    <div>
                      <h3 className="text-sm font-medium text-gray-500">Created</h3>
                      <p className="mt-1 flex items-center">
                        <Calendar className="h-4 w-4 mr-1 text-gray-400" />
                        {selectedSwapRequest.createdAt 
                          ? format(new Date(selectedSwapRequest.createdAt), 'MMM d, yyyy') 
                          : "Unknown"}
                      </p>
                    </div>
                    
                    <div>
                      <h3 className="text-sm font-medium text-gray-500">Last Updated</h3>
                      <p className="mt-1 flex items-center">
                        <Clock className="h-4 w-4 mr-1 text-gray-400" />
                        {selectedSwapRequest.updatedAt 
                          ? format(new Date(selectedSwapRequest.updatedAt), 'MMM d, yyyy') 
                          : "Unknown"}
                      </p>
                    </div>
                    
                    <Separator />
                    
                    <div>
                      <h3 className="text-sm font-medium text-gray-500">Deal Agreement</h3>
                      <div className="mt-2 space-y-3">
                        <div className="flex items-center justify-between text-sm">
                          <span>
                            {selectedSwapRequest.requesterId === user?.id 
                              ? "You" 
                              : `${(selectedSwapRequest as any).requesterUser?.firstName || 'Requester'}`}
                          </span>
                          {selectedSwapRequest.requesterAgreed ? (
                            selectedSwapRequest.requesterId === user?.id ? (
                              <div className="flex items-center gap-2">
                                <div className="flex items-center text-green-600">
                                  <div className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center mr-2">
                                    <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                    </svg>
                                  </div>
                                  <span className="font-medium">Agreed</span>
                                </div>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={handleDealUnAgreed}
                                  disabled={isUnagreeing}
                                  className="h-8 px-3 text-red-600 border-red-300 hover:bg-red-50"
                                >
                                  {isUnagreeing ? "Undoing..." : "Undo"}
                                </Button>
                              </div>
                            ) : (
                              <div className="flex items-center text-green-600">
                                <div className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center mr-2">
                                  <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                  </svg>
                                </div>
                                <span className="font-medium">Agreed</span>
                              </div>
                            )
                          ) : selectedSwapRequest.requesterId === user?.id ? (
                            <Button
                              size="sm"
                              onClick={handleDealAgreed}
                              disabled={isAgreeing || selectedSwapRequest.status === 'completed'}
                              className="bg-green-600 hover:bg-green-700 text-white h-8 px-3"
                            >
                              {isAgreeing ? "Agreeing..." : "Agree"}
                            </Button>
                          ) : (
                            <div className="flex items-center text-gray-500">
                              <div className="w-5 h-5 rounded-full border-2 border-gray-300 mr-2"></div>
                              <span>Pending</span>
                            </div>
                          )}
                        </div>
                        
                        <div className="flex items-center justify-between text-sm">
                          <span>
                            {selectedSwapRequest.responderId === user?.id 
                              ? "You" 
                              : `${(selectedSwapRequest as any).responderUser?.firstName || 'Responder'}`}
                          </span>
                          {selectedSwapRequest.responderAgreed ? (
                            selectedSwapRequest.responderId === user?.id ? (
                              <div className="flex items-center gap-2">
                                <div className="flex items-center text-green-600">
                                  <div className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center mr-2">
                                    <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                    </svg>
                                  </div>
                                  <span className="font-medium">Agreed</span>
                                </div>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={handleDealUnAgreed}
                                  disabled={isUnagreeing}
                                  className="h-8 px-3 text-red-600 border-red-300 hover:bg-red-50"
                                >
                                  {isUnagreeing ? "Undoing..." : "Undo"}
                                </Button>
                              </div>
                            ) : (
                              <div className="flex items-center text-green-600">
                                <div className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center mr-2">
                                  <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                  </svg>
                                </div>
                                <span className="font-medium">Agreed</span>
                              </div>
                            )
                          ) : selectedSwapRequest.responderId === user?.id ? (
                            <Button
                              size="sm"
                              onClick={handleDealAgreed}
                              disabled={isAgreeing || selectedSwapRequest.status === 'completed'}
                              className="bg-green-600 hover:bg-green-700 text-white h-8 px-3"
                            >
                              {isAgreeing ? "Agreeing..." : "Agree"}
                            </Button>
                          ) : (
                            <div className="flex items-center text-gray-500">
                              <div className="w-5 h-5 rounded-full border-2 border-gray-300 mr-2"></div>
                              <span>Pending</span>
                            </div>
                          )}
                        </div>
                        
                        {selectedSwapRequest.requesterAgreed && selectedSwapRequest.responderAgreed && (
                          <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-md">
                            <div className="flex items-center text-sm text-green-800">
                              <div className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center mr-2">
                                <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                              </div>
                              <span className="font-medium">Deal completed!</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <Separator />
                    
                    {/* Action buttons for reject and delete */}
                    <div>
                      <h3 className="text-sm font-medium text-gray-500 mb-3">Actions</h3>
                      <div className="space-y-2">
                        {/* Reject button for responders of pending requests */}
                        {selectedSwapRequest.responderId === user?.id && selectedSwapRequest.status === 'pending' && (
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={handleRejectRequest}
                            disabled={isRejecting}
                            className="w-full"
                          >
                            {isRejecting ? "Rejecting..." : "Reject Request"}
                          </Button>
                        )}
                        
                        {/* Undo decline button for responders of declined requests */}
                        {selectedSwapRequest.responderId === user?.id && selectedSwapRequest.status === 'declined' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={handleUndoDecline}
                            disabled={isUndoingDecline}
                            className="w-full"
                          >
                            {isUndoingDecline ? "Undoing..." : "Undo Decline"}
                          </Button>
                        )}
                        
                        {/* Delete conversation button for all participants - always visible */}
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={isDeleting}
                              className="w-full text-red-600 border-red-300 hover:bg-red-50"
                              data-testid="button-delete-conversation"
                            >
                              {isDeleting ? "Deleting..." : "Delete Conversation"}
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Conversation?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to delete this conversation? This will permanently remove all messages and the swap request. This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={handleDeleteConversation}
                                className="bg-red-600 hover:bg-red-700"
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        ) : (
          <div>
            <div className="mb-6">
              <h1 className="text-2xl font-bold text-gray-900">Messages</h1>
              <p className="text-gray-600">Chat with colleagues about swap requests</p>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Your Conversations</CardTitle>
              </CardHeader>
              <CardContent>
                {swapRequests.length > 0 ? (
                  <div className="space-y-2">
                    {swapRequests.map(request => {
                      const hasUnread = (request as any).unreadCount > 0;
                      return (
                      <Link key={request.id} href={`/messages/${request.id}`}>
                        <a className={`flex justify-between items-center p-4 rounded-md border hover:bg-gray-50 cursor-pointer ${hasUnread ? 'bg-green-50 border-green-300' : ''}`}>
                          <div className="flex items-center flex-grow">
                            {hasUnread && (
                              <div className="w-3 h-3 bg-green-500 rounded-full mr-2 flex-shrink-0 animate-pulse"></div>
                            )}
                            <div className={`h-10 w-10 rounded-full flex items-center justify-center mr-3 ${hasUnread ? 'bg-green-100' : 'bg-primary-100'}`}>
                              <MessageSquare className={`h-5 w-5 ${hasUnread ? 'text-green-600' : 'text-primary-600'}`} />
                            </div>
                            <div className="flex-grow">
                              <div className="flex items-center justify-between mb-1">
                                <div className="font-medium">
                                  {/* Show the other person's name - if current user is requester, show responder; if current user is responder, show requester */}
                                  {request.requesterId === user?.id 
                                    ? ((request as any).responderUser 
                                      ? `${(request as any).responderUser.firstName} ${(request as any).responderUser.lastName}`
                                      : 'Awaiting responder')
                                    : ((request as any).requesterUser 
                                      ? `${(request as any).requesterUser.firstName} ${(request as any).requesterUser.lastName}`
                                      : 'Unknown user')} - {(request as any).requesterShift && (request as any).requesterShift.date 
                                    ? format(new Date((request as any).requesterShift.date), 'MMM d, yyyy')
                                    : 'Unknown date'} - {(request as any).requesterShift?.shiftType || 'Unknown shift'}
                                </div>
                                {getStatusBadge(request.status)}
                              </div>
                              <div className="text-sm text-gray-600 mb-1">
                                Created {request.createdAt ? format(new Date(request.createdAt), 'MMM d, yyyy') : 'Unknown date'}
                              </div>
                              <div className="text-sm text-gray-500">
                                {request.requesterId === user?.id 
                                  ? `You requesting swap`
                                  : (request as any).requesterUser 
                                    ? `${(request as any).requesterUser.firstName} ${(request as any).requesterUser.lastName} requesting swap`
                                    : 'Unknown user requesting swap'}
                              </div>
                              <div className="text-xs text-gray-400 flex items-center mt-1">
                                <span className="mr-3">
                                  📍 {(request as any).requesterUser?.paramedicBase || (request as any).requesterUser?.hub || 'Unknown hub'}
                                </span>
                                {(request as any).requesterShift && (
                                  <span>
                                    🕐 {(request as any).requesterShift.startTime || 'Unknown'} - {(request as any).requesterShift.endTime || 'Unknown'}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          {request.requesterId === user?.id && !(request.requesterAgreed && request.responderAgreed) && (
                            <div className="ml-2" onClick={(e) => e.stopPropagation()}>
                              <DeleteSwapRequestDialog 
                                swapRequest={request} 
                                variant="ghost" 
                                size="sm"
                                className="h-8 px-2"
                              />
                            </div>
                          )}
                        </a>
                      </Link>
                    );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <MessageSquare className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                    <h3 className="text-lg font-medium text-gray-900">No messages yet</h3>
                    <p className="text-gray-500 mt-1">When you create swap requests, your conversations will appear here</p>
                    <Link href="/swap-requests">
                      <Button className="mt-4">Create Swap Request</Button>
                    </Link>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </>
  );
}
