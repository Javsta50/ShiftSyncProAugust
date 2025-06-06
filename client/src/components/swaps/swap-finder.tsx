import { useState } from "react";
import { Shift, User, Availability } from "@shared/schema";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { useSwaps } from "@/hooks/use-swaps";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, Check, Clock, UserCheck } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";

interface SwapMatch {
  user: User;
  availability: Availability;
  shift?: Shift;
}

interface SwapFinderProps {
  shift: Shift;
}

export function SwapFinder({ shift }: SwapFinderProps) {
  const { findPotentialSwaps, createSwapRequest } = useSwaps();
  const { toast } = useToast();
  
  const [isLoading, setIsLoading] = useState(false);
  const [potentialMatches, setPotentialMatches] = useState<SwapMatch[]>([]);
  const [selectedMatch, setSelectedMatch] = useState<SwapMatch | null>(null);
  const [showMatchDialog, setShowMatchDialog] = useState(false);
  
  // Find potential swap matches for the selected shift
  const handleFindSwaps = async () => {
    setIsLoading(true);
    try {
      const matches = await findPotentialSwaps(shift.id);
      setPotentialMatches(matches);
      
      if (matches.length === 0) {
        toast({
          title: "No matches found",
          description: "We couldn't find any matching paramedics for your selected shift.",
          variant: "destructive"
        });
      } else {
        toast({
          title: `${matches.length} potential matches found`,
          description: "Review the matches to find someone to swap with."
        });
      }
    } catch (error) {
      toast({
        title: "Error finding matches",
        description: "Something went wrong. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };
  
  // Handle initiating a swap request with the selected match
  const handleInitiateSwap = async () => {
    if (!selectedMatch) return;
    
    try {
      await createSwapRequest({
        requesterShiftId: shift.id,
        responderAvailabilityId: selectedMatch.availability.id,
        responderId: selectedMatch.user.id
      });
      
      toast({
        title: "Swap request sent",
        description: "Your swap request has been sent. You can view it in the Swap Requests tab."
      });
      
      setShowMatchDialog(false);
    } catch (error) {
      toast({
        title: "Error creating swap request",
        description: "Something went wrong. Please try again.",
        variant: "destructive"
      });
    }
  };
  
  const handleSelectMatch = (match: SwapMatch) => {
    setSelectedMatch(match);
    setShowMatchDialog(true);
  };
  
  // Format shift type for display
  const formatShiftType = (type: string) => {
    return type.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
  };
  
  // Get initials for avatar
  const getInitials = (user: User) => {
    return (user.firstName[0] + user.lastName[0]).toUpperCase();
  };
  
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Find Swap Partners</CardTitle>
          <CardDescription>
            Find paramedics with matching clinical grade who can swap with your shift on {format(new Date(shift.date), 'MMMM d, yyyy')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <h3 className="text-sm font-medium">Your Selected Shift</h3>
            <div className="bg-gray-100 p-3 rounded-lg">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold">{format(new Date(shift.date), 'EEEE, MMMM d, yyyy')}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge variant={shift.shiftType === 'day' ? 'default' : 'destructive'}>
                      {formatShiftType(shift.shiftType)}
                    </Badge>
                    <span className="text-sm text-gray-500">
                      {shift.startTime ? shift.startTime : ''} 
                      {shift.startTime && shift.endTime ? ' - ' : ''} 
                      {shift.endTime ? shift.endTime : ''}
                    </span>
                  </div>
                </div>
                <Button 
                  onClick={handleFindSwaps} 
                  disabled={isLoading}
                >
                  {isLoading ? 'Searching...' : 'Find Matches'}
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
      
      {potentialMatches.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Potential Swap Partners</CardTitle>
            <CardDescription>
              The following paramedics match your clinical grade and are available on {format(new Date(shift.date), 'MMMM d, yyyy')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[300px] pr-4">
              <div className="space-y-3">
                {potentialMatches.map((match) => (
                  <div 
                    key={match.user.id}
                    className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 cursor-pointer"
                    onClick={() => handleSelectMatch(match)}
                  >
                    <div className="flex items-center gap-3">
                      <Avatar>
                        <AvatarFallback>{getInitials(match.user)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium">{match.user.firstName} {match.user.lastName}</p>
                        <div className="flex items-center gap-2 text-sm text-gray-500">
                          <Badge variant="outline">{formatShiftType(match.user.clinicalGrade)}</Badge>
                          {match.user.hub && <span>{match.user.hub}</span>}
                        </div>
                      </div>
                    </div>
                    <Button size="sm" variant="ghost">
                      Connect
                    </Button>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}
      
      {/* Match connection dialog */}
      <Dialog open={showMatchDialog} onOpenChange={setShowMatchDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Connect with Swap Partner</DialogTitle>
            <DialogDescription>
              You're about to initiate a swap request with this paramedic.
            </DialogDescription>
          </DialogHeader>
          
          {selectedMatch && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-3 border rounded-md bg-gray-50">
                <Avatar>
                  <AvatarFallback>{getInitials(selectedMatch.user)}</AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-medium">{selectedMatch.user.firstName} {selectedMatch.user.lastName}</p>
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    <Badge variant="outline">{formatShiftType(selectedMatch.user.clinicalGrade)}</Badge>
                    {selectedMatch.user.hub && <span>{selectedMatch.user.hub}</span>}
                  </div>
                </div>
              </div>
              
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Swap Request Details</AlertTitle>
                <AlertDescription>
                  <p>You are requesting to swap your shift on <strong>{format(new Date(shift.date), 'MMMM d, yyyy')}</strong> with {selectedMatch.user.firstName}'s rest day.</p>
                  <p className="mt-1">Once connected, you can discuss and confirm the swap details through the messaging system.</p>
                </AlertDescription>
              </Alert>
              
              <div className="flex items-center gap-4">
                <div className="flex-1 p-3 border rounded-md">
                  <p className="text-sm font-semibold">Your Shift</p>
                  <p>{format(new Date(shift.date), 'EEEE, MMM d')}</p>
                  <Badge variant={shift.shiftType === 'day' ? 'default' : 'destructive'}>
                    {formatShiftType(shift.shiftType)}
                  </Badge>
                </div>
                <div className="text-center">↔️</div>
                <div className="flex-1 p-3 border rounded-md">
                  <p className="text-sm font-semibold">Their Availability</p>
                  <p>{format(new Date(selectedMatch.availability.date), 'EEEE, MMM d')}</p>
                  <Badge variant="secondary">
                    Available for Swap
                  </Badge>
                </div>
              </div>
            </div>
          )}
          
          <DialogFooter className="sm:justify-between">
            <Button 
              type="button" 
              variant="secondary" 
              onClick={() => setShowMatchDialog(false)}
            >
              Cancel
            </Button>
            <Button 
              type="button" 
              onClick={handleInitiateSwap}
            >
              Send Swap Request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}