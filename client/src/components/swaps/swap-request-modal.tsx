import { useState, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useCalendar } from "@/hooks/use-calendar";
import { useSwaps } from "@/hooks/use-swaps";
import type { Shift, SwapMatch } from "@shared/schema";
import { format, isSameDay } from "date-fns";
import { Calendar, RefreshCw, AlertTriangle } from "lucide-react";
import SwapMatchCard from "@/components/swaps/swap-match-card";
import { Card, CardContent } from "@/components/ui/card";

interface SwapRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwapCreated: () => void;
}

export default function SwapRequestModal({ 
  isOpen, 
  onClose, 
  onSwapCreated
}: SwapRequestModalProps) {
  const { shifts } = useCalendar();
  const { createSwapRequest, findPotentialSwaps } = useSwaps();
  const [step, setStep] = useState<'select-shift' | 'find-matches' | 'confirm'>('select-shift');
  const [selectedShift, setSelectedShift] = useState<Shift | null>(null);
  const [potentialMatches, setPotentialMatches] = useState<SwapMatch[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [selectedMatch, setSelectedMatch] = useState<SwapMatch | null>(null);
  // Identifies the latest search, so results for a previous shift are ignored
  const searchId = useRef(0);

  // Future working shifts, soonest first. A "seeking coverage" entry only counts
  // when there's no day/night shift that day, so the same shift isn't listed twice.
  const futureShifts = shifts.filter(shift => new Date(shift.date) > new Date());
  const isWorkingShift = (shift: Shift) => shift.shiftType === 'day' || shift.shiftType === 'night';
  const eligibleShifts = futureShifts
    .filter(shift =>
      isWorkingShift(shift) ||
      (shift.shiftType === 'seeking_coverage' && !futureShifts.some(other =>
        isWorkingShift(other) && isSameDay(new Date(other.date), new Date(shift.date))
      ))
    )
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const shiftLabel = (shift: Shift) =>
    shift.shiftType === 'day' ? 'Day Shift' : shift.shiftType === 'night' ? 'Night Shift' : 'Seeking Coverage';

  const handleSelectShift = async (shift: Shift) => {
    const id = ++searchId.current;
    setSelectedShift(shift);
    setPotentialMatches([]);
    setHasError(false);
    setStep('find-matches');
    setIsLoading(true);

    try {
      const matches = await findPotentialSwaps(shift.id);
      if (id === searchId.current) setPotentialMatches(matches);
    } catch {
      // useSwaps shows the error message
      if (id === searchId.current) setHasError(true);
    } finally {
      if (id === searchId.current) setIsLoading(false);
    }
  };

  const handleSelectMatch = (match: SwapMatch) => {
    setSelectedMatch(match);
    setStep('confirm');
  };

  const handleCreateRequest = async () => {
    if (!selectedShift || !selectedMatch) return;
    
    try {
      setIsLoading(true);
      await createSwapRequest({
        requesterShiftId: selectedShift.id,
        responderId: selectedMatch.user.id,
        status: "pending"
      });
      onSwapCreated();
      onClose();
    } catch {
      // useSwaps shows the error message; keep the dialog open to retry
    } finally {
      setIsLoading(false);
    }
  };

  const resetModal = () => {
    searchId.current++;
    setSelectedShift(null);
    setSelectedMatch(null);
    setPotentialMatches([]);
    setHasError(false);
    setIsLoading(false);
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
            {step === 'find-matches' && "These people are looking for swaps and are available that day."}
            {step === 'confirm' && "Confirm the details of your swap request."}
          </DialogDescription>
        </DialogHeader>

        {/* Step 1: Select a shift */}
        {step === 'select-shift' && (
          <div className="py-4">
            {eligibleShifts.length > 0 ? (
              <RadioGroup className="space-y-2 max-h-80 overflow-y-auto pr-2">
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
                          {shiftLabel(shift)}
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
                <p className="text-gray-500">Add your upcoming shifts to the calendar first, then come back to find a match.</p>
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
                        {shiftLabel(selectedShift)}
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
                  {potentialMatches.map((match) => (
                    <SwapMatchCard 
                      key={match.user.id} 
                      match={match} 
                      onSelect={() => handleSelectMatch(match)} 
                    />
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 bg-gray-50 rounded-md">
                  <RefreshCw className="h-8 w-8 text-gray-300 mx-auto mb-2" />
                  <p className="text-gray-500">{hasError ? "Couldn't check for matches" : "No matches for this shift yet"}</p>
                  <p className="text-sm text-gray-500 mt-1">
                    {hasError ? "Go back and select the shift to try again." : "Try another shift, or browse clinicians by hub."}
                  </p>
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
                        {shiftLabel(selectedShift)}
                        {selectedShift.startTime && selectedShift.endTime && ` (${selectedShift.startTime} - ${selectedShift.endTime})`}
                      </span>
                    </div>
                  </div>

                  {selectedMatch && (
                    <div>
                      <h3 className="text-sm text-gray-500">Matched With</h3>
                      <div className="font-medium">
                        {selectedMatch.user.firstName} {selectedMatch.user.lastName}
                      </div>
                      <div className="text-sm text-gray-500 mt-1">
                        Clinical grade: {selectedMatch.user.clinicalGrade.replace('_', ' ')}
                      </div>
                    </div>
                  )}

                  <div className="bg-yellow-50 p-3 rounded-md">
                    <div className="flex">
                      <AlertTriangle className="h-5 w-5 text-yellow-500 mr-2 flex-shrink-0" />
                      <div>
                        <p className="text-sm text-yellow-800">
                          They'll see your request in their Swap Requests and can accept or decline it.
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
          
          {step === 'confirm' && (
            <Button onClick={handleCreateRequest} disabled={isLoading}>
              {isLoading ? "Sending..." : "Send Request"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
