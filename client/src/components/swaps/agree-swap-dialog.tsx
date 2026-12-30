import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useSwapMatching } from "@/hooks/use-swap-matching";
import { ClashWarning, ShiftDetails, SwapRequestDetails, SwapSection, rowClass } from "./swap-sections";

interface AgreeSwapDialogProps {
  isOpen: boolean;
  onClose: () => void;
  swapRequest: SwapRequestDetails;
  isAgreeing: boolean;
  onAgree: (agreedResponderShiftId?: number) => void;
}

/** Where the person who received a request picks the shift they want covered, and agrees. */
export function AgreeSwapDialog({ isOpen, onClose, swapRequest, isAgreeing, onAgree }: AgreeSwapDialogProps) {
  const { isGivenAway, getClash } = useSwapMatching();
  const [chosenId, setChosenId] = useState<number | null>(null);

  const theirName = swapRequest.requesterUser?.firstName || "the requester";
  const offered = swapRequest.responderShifts || [];
  const isCovered = (date: string | Date) => !!swapRequest.responderId && isGivenAway(swapRequest.responderId, date);
  const available = offered.filter(shift => !isCovered(shift.date));
  const chosen = offered.length === 1 ? available[0] : available.find(shift => shift.id === chosenId);
  const clash = swapRequest.requesterShift && getClash(swapRequest.requesterShift.date);

  const getGiveHint = () => {
    if (offered.length === 0) return `There's no shift for ${theirName} to work in return.`;
    if (available.length === 0) return "These are already covered by another swap. Message each other to agree a different shift.";
    if (offered.length === 1) return `${theirName} would work this shift for you.`;
    return `Which shift should ${theirName} work for you?`;
  };

  return (
    <Dialog open={isOpen} onOpenChange={open => !open && !isAgreeing && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Agree swap with {theirName}</DialogTitle>
          <DialogDescription>
            {swapRequest.requesterAgreed
              ? `${theirName} has already agreed, so this completes the swap.`
              : `The swap is complete once ${theirName} agrees too.`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <SwapSection direction="give" hint={getGiveHint()}>
            {offered.length > 1 ? (
              <RadioGroup
                aria-label={`Shift ${theirName} will work for you`}
                value={chosenId?.toString() ?? ""}
                onValueChange={value => setChosenId(Number(value))}
              >
                {offered.map(shift => {
                  const covered = isCovered(shift.date);
                  return (
                    <Label
                      key={shift.id}
                      className={`${rowClass} flex items-start gap-3 font-normal leading-normal ${covered ? "opacity-60" : "cursor-pointer"}`}
                    >
                      <RadioGroupItem value={shift.id.toString()} disabled={covered} className="mt-0.5" />
                      <ShiftDetails shift={shift}>
                        {covered && <p className="mt-1 text-sm text-gray-600">Already covered by another swap</p>}
                      </ShiftDetails>
                    </Label>
                  );
                })}
              </RadioGroup>
            ) : offered.map(shift => (
              <div key={shift.id} className={rowClass}><ShiftDetails shift={shift} /></div>
            ))}
          </SwapSection>

          {swapRequest.requesterShift && (
            <SwapSection direction="take" hint={`You would work this shift for ${theirName}.`}>
              <div className={rowClass}>
                <ShiftDetails shift={swapRequest.requesterShift}>
                  {clash && <ClashWarning text={clash} />}
                </ShiftDetails>
              </div>
            </SwapSection>
          )}
        </div>

        <DialogFooter className="gap-2 sm:justify-between sm:space-x-0">
          <Button variant="outline" onClick={onClose} disabled={isAgreeing}>Cancel</Button>
          <Button
            className="bg-green-600 hover:bg-green-700"
            onClick={() => onAgree(chosen?.id)}
            disabled={isAgreeing || (offered.length > 0 && !chosen)}
          >
            {isAgreeing ? "Agreeing..." : "Agree swap"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
