import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useCalendar } from "@/hooks/use-calendar";
import { useSwaps } from "@/hooks/use-swaps";
import { Shift } from "@shared/schema";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { Calendar, RefreshCw, AlertTriangle } from "lucide-react";
import SwapMatchCard from "@/components/swaps/swap-match-card";
import { Card, CardContent } from "@/components/ui/card";

interface SwapRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedShiftId: number | null;
  onSwapCreated: () => void;
}

export default function SwapRequestModal({ 
  isOpen, 
  onClose, 
  selectedShiftId,
  onSwapCreated
}: SwapRequestModalProps) {
  const { shifts } = useCalendar();
  const { createSwapRequest, findPotentialSwaps } = useSwaps();
  const { toast } = useToast();
  const [step, setStep] = useState<'select-shift' | 'find-matches' | 'confirm'>('select-shift');
  const [selectedShift, setSelectedShift] = useState<Shift | null>(null);
  const [potentialMatches, setPotentialMatches] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedResponderId, setSelectedResponderId] = useState<number | null>(null);
  const [selectedAvailabilityId, setSelectedAvailabilityId] = useState<number | null>(null);

  // Filter eligible shifts (future shifts that can be swapped)
  const eligibleShifts = shifts.filter(shift => 
    new Date(shift.date) > new Date() &&
    shift.shiftType !== "rest_day" &&
    shift.shiftType !== "annual_leave"
  );

  useEffect(() => {
    if (selectedShiftId) {
      const shift = shifts.find(s => s.id === selectedShiftId);
      if (shift) {
        setSelectedShift(shift);
        setStep('find-matches');
      }
    }
  }, [selectedShiftId, shifts]);

  const handleSelectShift = async (shift: Shift) => {
    setSelectedShift(shift);
    setStep('find-matches');
    
    try {
      setIsLoading(true);
      const matches = await findPotentialSwaps(shift.id);
      setPotentialMatches(matches);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error finding matches",
        description: "There was a problem finding potential matches for your shift.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectMatch = (userId: number, availabilityId: number) => {
    setSelectedResponderId(userId);
    setSelectedAvailabilityId(availabilityId);
    setStep('confirm');
  };

  const handleCreateRequest = async () => {
    if (!selectedShift) return;
    
    try {
      setIsLoading(true);
      
      // Creating request without a specific responder
      if (step === 'find-matches' && !selectedResponderId) {
        await createSwapRequest({
          requesterShiftId: selectedShift.id,
          status: "pending"
        });
      } 
      // Creating request with a specific responder
      else if (selectedResponderId && selectedAvailabilityId) {
        await createSwapRequest({
          requesterShiftId: selectedShift.id,
          responderId: selectedResponderId,
          responderAvailabilityId: selectedAvailabilityId,
          status: "pending"
        });
      }
      
      toast({
        title: "Swap request created",
        description: "Your shift swap request has been created successfully.",
      });
      
      onSwapCreated();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error creating request",
        description: "There was a problem creating your swap request.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const resetModal = () => {
    setSelectedShift(null);
    setSelectedResponderId(null);
    setSelectedAvailabilityId(null);
    setPotentialMatches([]);
    setStep('select-shift');
  };

  // When the modal closes, reset the state
  useEffect(() => {
    if (!isOpen) {
      resetModal();
    }
  }, [isOpen]);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open) onClose();
    }}>
      <DialogContent className="sm:max-w-md md:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {step === 'select-shift' && "Select a Shift to Swap"}
            {step === 'find-matches' && "Find Potential Matches"}
            {step === 'confirm' && "Confirm Swap Request"}
          </DialogTitle>
          <DialogDescription>
            {step === 'select-shift' && "Choose which shift you'd like to swap with another paramedic."}
            {step === 'find-matches' && "Review potential matches or create an open request."}
            {step === 'confirm' && "Confirm the details of your swap request."}
          </DialogDescription>
        </DialogHeader>

        {/* Step 1: Select a shift */}
        {step === 'select-shift' && (
          <div className="py-4">
            {eligibleShifts.length > 0 ? (
              <RadioGroup className="space-y-2">
                {eligibleShifts.map((shift) => (
                  <div 
                    key={shift.id} 
                    className="flex items-center space-x-2 border p-3 rounded-md cursor-pointer hover:bg-gray-50"
                    onClick={() => handleSelectShift(shift)}
                  >
                    <RadioGroupItem value={shift.id.toString()} id={`shift-${shift.id}`} />
                    <Label htmlFor={`shift-${shift.id}`} className="flex-grow cursor-pointer">
                      <div className="flex justify-between items-center">
                        <div className="flex items-center">
                          <Calendar className="h-4 w-4 text-gray-500 mr-2" />
                          <span className="font-medium">{format(new Date(shift.date), 'EEE, MMM d, yyyy')}</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-xs ${
                          shift.shiftType === 'day' 
                            ? 'bg-primary-100 text-primary-800' 
                            : 'bg-indigo-100 text-indigo-800'
                        }`}>
                          {shift.shiftType === 'day' ? 'Day Shift' : 'Night Shift'}
                          {shift.startTime && shift.endTime && ` (${shift.startTime} - ${shift.endTime})`}
                        </span>
                      </div>
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            ) : (
              <div className="text-center py-6">
                <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto mb-2" />
                <h3 className="text-lg font-medium">No eligible shifts</h3>
                <p className="text-gray-500">You don't have any non-protected future shifts that can be swapped.</p>
              </div>
            )}
          </div>
        )}

        {/* Step 2: Find matches */}
        {step === 'find-matches' && selectedShift && (
          <div className="py-4">
            <Card className="mb-4">
              <CardContent className="p-4">
                <div className="flex justify-between items-center">
                  <div>
                    <div className="text-sm text-gray-500">Selected Shift</div>
                    <div className="font-medium">{format(new Date(selectedShift.date), 'EEEE, MMMM d, yyyy')}</div>
                    <div className="text-sm mt-1">
                      <span className={`px-2 py-0.5 rounded-full text-xs ${
                        selectedShift.shiftType === 'day' 
                          ? 'bg-primary-100 text-primary-800' 
                          : 'bg-indigo-100 text-indigo-800'
                      }`}>
                        {selectedShift.shiftType === 'day' ? 'Day Shift' : 'Night Shift'}
                        {selectedShift.startTime && selectedShift.endTime && ` (${selectedShift.startTime} - ${selectedShift.endTime})`}
                      </span>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setStep('select-shift')}>
                    Change
                  </Button>
                </div>
              </CardContent>
            </Card>

            <div className="space-y-4">
              <h3 className="text-sm font-medium">Potential Matches</h3>
              
              {isLoading ? (
                <div className="text-center py-6">
                  <RefreshCw className="h-8 w-8 text-primary-500 mx-auto mb-2 animate-spin" />
                  <p>Finding potential matches...</p>
                </div>
              ) : potentialMatches.length > 0 ? (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-2">
                  {potentialMatches.map((match, index) => (
                    <SwapMatchCard 
                      key={index} 
                      match={match} 
                      onSelect={() => handleSelectMatch(match.user.id, match.availability.id)} 
                    />
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 bg-gray-50 rounded-md">
                  <RefreshCw className="h-8 w-8 text-gray-300 mx-auto mb-2" />
                  <p className="text-gray-500">No matches found currently</p>
                  <p className="text-sm text-gray-500 mt-1">You can still create an open request</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Step 3: Confirm swap */}
        {step === 'confirm' && selectedShift && (
          <div className="py-4">
            <Card className="mb-4">
              <CardContent className="p-4">
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm text-gray-500">Your Shift to Swap</h3>
                    <div className="font-medium">{format(new Date(selectedShift.date), 'EEEE, MMMM d, yyyy')}</div>
                    <div className="text-sm mt-1">
                      <span className={`px-2 py-0.5 rounded-full text-xs ${
                        selectedShift.shiftType === 'day' 
                          ? 'bg-primary-100 text-primary-800' 
                          : 'bg-indigo-100 text-indigo-800'
                      }`}>
                        {selectedShift.shiftType === 'day' ? 'Day Shift' : 'Night Shift'}
                        {selectedShift.startTime && selectedShift.endTime && ` (${selectedShift.startTime} - ${selectedShift.endTime})`}
                      </span>
                    </div>
                  </div>

                  {selectedResponderId && (
                    <div>
                      <h3 className="text-sm text-gray-500">Matched With</h3>
                      <div className="font-medium">
                        {potentialMatches.find(m => m.user.id === selectedResponderId)?.user.firstName || 'Paramedic'} {' '}
                        {potentialMatches.find(m => m.user.id === selectedResponderId)?.user.lastName || ''}
                      </div>
                      <div className="text-sm text-gray-500 mt-1">
                        Same clinical grade: {potentialMatches.find(m => m.user.id === selectedResponderId)?.user.clinicalGrade.replace('_', ' ')}
                      </div>
                    </div>
                  )}

                  <div className="bg-yellow-50 p-3 rounded-md">
                    <div className="flex">
                      <AlertTriangle className="h-5 w-5 text-yellow-500 mr-2 flex-shrink-0" />
                      <div>
                        <p className="text-sm text-yellow-800">
                          {selectedResponderId 
                            ? "The paramedic will be notified of your swap request and can accept or decline it." 
                            : "Your request will be visible to all paramedics with the same clinical grade who are available."}
                        </p>
                        <p className="text-sm text-yellow-800 mt-1">
                          Once accepted, you'll need to formally submit the swap in the GRS system.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        <DialogFooter className="flex items-center justify-between">
          {step !== 'select-shift' && (
            <Button 
              variant="outline" 
              onClick={() => step === 'confirm' ? setStep('find-matches') : setStep('select-shift')}
              disabled={isLoading}
            >
              Back
            </Button>
          )}
          
          <div className="flex-grow"></div>
          
          <Button onClick={onClose} variant="outline" className="mr-2" disabled={isLoading}>
            Cancel
          </Button>
          
          {step === 'find-matches' && (
            <Button onClick={handleCreateRequest} disabled={isLoading}>
              {isLoading ? "Creating..." : "Create Open Request"}
            </Button>
          )}
          
          {step === 'confirm' && (
            <Button onClick={handleCreateRequest} disabled={isLoading}>
              {isLoading ? "Creating..." : "Confirm Request"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
