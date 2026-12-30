import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { User, Availability, Shift } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useSwapMatching } from "@/hooks/use-swap-matching";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ClashWarning, ShiftDetails, SwapSection, formatDay, rowClass, shiftForMessage } from "./swap-sections";

const MAX_COVERAGE_SHIFTS = 3;

interface SwapConfirmationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  selectedUser: User | null;
  restDayAvailability?: Availability | null;
  selectedRestDay?: Shift | null;
  seekingCoverageShifts?: Shift[];
}

export function SwapConfirmationDialog({
  isOpen,
  onClose,
  selectedUser,
  restDayAvailability,
  selectedRestDay,
  seekingCoverageShifts = []
}: SwapConfirmationDialogProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const { isLoading: isLoadingShifts, isGivenAway, getMyDay, getClash } = useSwapMatching();
  const [, setLocation] = useLocation();
  const [step, setStep] = useState<"choose" | "review">("choose");
  const [chosenMyShiftId, setChosenMyShiftId] = useState<number | null>(null);
  const [selectedCoverageIds, setSelectedCoverageIds] = useState<number[]>([]);
  const [isSending, setIsSending] = useState(false);

  const theirName = selectedUser?.firstName || "them";

  // The other clinician can only cover a shift on the off day that was picked
  const myDay = selectedRestDay ? getMyDay(selectedRestDay.date) : null;
  const offerableShifts = myDay?.offerable ?? [];
  const myShift = offerableShifts.length === 1
    ? offerableShifts[0]
    : offerableShifts.find(shift => shift.id === chosenMyShiftId);

  const coverageShifts = seekingCoverageShifts.filter(
    shift => !isGivenAway(shift.userId, shift.date)
  );
  const selectedCoverage = coverageShifts.filter(shift => selectedCoverageIds.includes(shift.id));

  const getNoShiftReason = () => {
    if (myDay?.alreadySwapped) return "You've already swapped your shift on this day.";
    if (myDay?.hasShift) return "This shift is today or in the past, so it can't be swapped.";
    return `You don't have a shift on this day, so there's nothing for ${theirName} to cover.`;
  };

  const toggleCoverage = (id: number) => {
    setSelectedCoverageIds(prev => prev.includes(id) ? prev.filter(other => other !== id) : [...prev, id]);
  };

  const message = selectedUser && user && myShift
    ? `Hi ${selectedUser.firstName},

Would you be able to swap shifts with me?

You would work my shift:
- ${shiftForMessage(myShift)}

In return, I would work ${selectedCoverage.length === 1 ? "your shift" : "one of your shifts (your choice)"}:
${selectedCoverage.map(shift => `- ${shiftForMessage(shift)}`).join("\n")}

Please let me know if this works for you.

Kind regards,
${user.firstName || user.username}`
    : "";

  const handleClose = () => {
    if (isSending) return;
    resetAndClose();
  };

  const resetAndClose = () => {
    setStep("choose");
    setChosenMyShiftId(null);
    setSelectedCoverageIds([]);
    onClose();
  };

  const handleSend = async () => {
    if (!selectedUser || !myShift || selectedCoverage.length === 0) return;

    setIsSending(true);
    try {
      const swapRequestResponse = await apiRequest("POST", "/api/swap-requests", {
        requesterShiftId: myShift.id,
        responderId: selectedUser.id,
        responderAvailabilityId: restDayAvailability?.id || null,
        selectedResponderShiftIds: selectedCoverage.map(shift => shift.id)
      });
      const swapRequest = await swapRequestResponse.json();

      await apiRequest("POST", "/api/messages", {
        swapRequestId: swapRequest.id,
        content: message
      });

      queryClient.invalidateQueries({ queryKey: ["/api/swap-requests"] });
      queryClient.invalidateQueries({ queryKey: ["/api/messages"] });

      toast({
        title: "Swap request sent",
        description: `${theirName} will see your request in their messages.`,
      });

      resetAndClose();
      setLocation(`/messages?request=${swapRequest.id}`);
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={open => !open && handleClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {step === "choose" ? `Swap with ${theirName}` : "Review your swap"}
          </DialogTitle>
          <DialogDescription>
            {step === "choose"
              ? "Check the shift you're giving away, then choose what you could work in return."
              : `Nothing changes until you and ${theirName} both agree.`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <SwapSection
            direction="give"
            hint={offerableShifts.length > 1
              ? `Which shift should ${theirName} work for you?`
              : myShift ? `${theirName} would work this shift for you.` : `${theirName} is free on this day.`}
          >
            {step === "choose" && offerableShifts.length > 1 ? (
              <RadioGroup
                aria-label="Shift you give away"
                value={chosenMyShiftId?.toString() ?? ""}
                onValueChange={value => setChosenMyShiftId(Number(value))}
              >
                {offerableShifts.map(shift => (
                  <Label key={shift.id} className={`${rowClass} flex cursor-pointer items-start gap-3 font-normal leading-normal`}>
                    <RadioGroupItem value={shift.id.toString()} className="mt-0.5" />
                    <ShiftDetails shift={shift} />
                  </Label>
                ))}
              </RadioGroup>
            ) : myShift ? (
              <div className={rowClass}>
                <ShiftDetails shift={myShift}>
                  {myDay?.needsCover && (
                    <Badge variant="outline" className="mt-1 border-yellow-300 bg-yellow-50 text-yellow-800">
                      You marked this as needing cover
                    </Badge>
                  )}
                </ShiftDetails>
              </div>
            ) : selectedRestDay && (
              <div className={rowClass} role="status">
                <div className="text-sm font-medium text-gray-900">{formatDay(selectedRestDay.date)}</div>
                <p className="text-sm text-gray-600">
                  {isLoadingShifts
                    ? "Checking your shifts..."
                    : `${getNoShiftReason()} Close this and pick another of ${theirName}'s off days.`}
                </p>
              </div>
            )}
          </SwapSection>

          {step === "choose" && offerableShifts.length > 0 && (
            <SwapSection
              direction="take"
              hint={`Which of ${theirName}'s shifts could you work? Choose up to ${MAX_COVERAGE_SHIFTS}.`}
            >
              {coverageShifts.length === 0 && (
                <p className="text-sm text-gray-600">{theirName} has no shifts left that need cover.</p>
              )}
              {coverageShifts.map(shift => {
                const checked = selectedCoverageIds.includes(shift.id);
                const disabled = !checked && selectedCoverage.length >= MAX_COVERAGE_SHIFTS;
                const clash = getClash(shift.date);
                return (
                  <Label
                    key={shift.id}
                    className={`${rowClass} flex items-start gap-3 font-normal leading-normal ${disabled ? "opacity-60" : "cursor-pointer"}`}
                  >
                    <Checkbox
                      className="mt-0.5"
                      checked={checked}
                      disabled={disabled}
                      onCheckedChange={() => toggleCoverage(shift.id)}
                    />
                    <ShiftDetails shift={shift}>
                      {shift.notes && <p className="mt-1 text-sm text-gray-600">Notes: {shift.notes}</p>}
                      {clash && <ClashWarning text={clash} />}
                    </ShiftDetails>
                  </Label>
                );
              })}
            </SwapSection>
          )}

          {step === "review" && (
            <>
              <SwapSection
                direction="take"
                hint={selectedCoverage.length === 1
                  ? `You would work this shift for ${theirName}.`
                  : `You would work one of these. ${theirName} chooses which.`}
              >
                {selectedCoverage.map(shift => {
                  const clash = getClash(shift.date);
                  return (
                    <div key={shift.id} className={rowClass}>
                      <ShiftDetails shift={shift}>{clash && <ClashWarning text={clash} />}</ShiftDetails>
                    </div>
                  );
                })}
              </SwapSection>

              <div>
                <h3 className="mb-1 text-sm font-medium">Message to {theirName}</h3>
                <p className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-md border bg-gray-50 p-3 text-sm text-gray-700" tabIndex={0}>
                  {message}
                </p>
              </div>
            </>
          )}
        </div>

        <DialogFooter className="gap-2 sm:justify-between sm:space-x-0">
          {step === "choose" ? (
            <>
              <Button variant="outline" onClick={handleClose}>
                {offerableShifts.length > 0 ? "Cancel" : "Close"}
              </Button>
              {offerableShifts.length > 0 && (
                <Button
                  onClick={() => setStep("review")}
                  className="bg-green-600 hover:bg-green-700"
                  disabled={!myShift || selectedCoverage.length === 0}
                >
                  Review swap
                </Button>
              )}
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setStep("choose")} disabled={isSending}>
                Back
              </Button>
              <Button
                onClick={handleSend}
                className="bg-green-600 hover:bg-green-700"
                disabled={isSending || !myShift || selectedCoverage.length === 0}
              >
                {isSending ? "Sending..." : `Send request to ${theirName}`}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
