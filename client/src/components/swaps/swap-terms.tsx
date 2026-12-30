import { SwapSection, ShiftDetails, SwapRequestDetails, rowClass } from "./swap-sections";

/** Both sides of a swap request, from the signed-in user's point of view. */
export function SwapTerms({ swapRequest, userId }: { swapRequest: SwapRequestDetails; userId?: number }) {
  const isRequester = swapRequest.requesterId === userId;
  const requesterName = swapRequest.requesterUser?.firstName || "the requester";
  const responderName = swapRequest.responderUser?.firstName || "the other clinician";
  const theirName = isRequester ? responderName : requesterName;
  const done = !!swapRequest.requesterAgreed && !!swapRequest.responderAgreed;
  const will = done ? "will" : "would";

  const offered = swapRequest.responderShifts || [];
  const pickedId = swapRequest.agreedResponderShiftId;
  const returnShifts = pickedId ? offered.filter(shift => shift.id === pickedId) : offered;

  const singleHint = (iWork: boolean) =>
    iWork ? `You ${will} work this shift for ${theirName}.` : `${theirName} ${will} work this shift for you.`;

  const getReturnHint = () => {
    if (returnShifts.length === 0) {
      return pickedId ? "The agreed shift has since been deleted." : "No shift is being covered in return.";
    }
    if (returnShifts.length === 1) return singleHint(isRequester);
    // Swaps agreed before the responder could pick one
    if (swapRequest.responderAgreed) return "One of these. No choice was recorded, so check with each other.";
    return isRequester
      ? `You would work one of these. ${theirName} picks which when they agree.`
      : `${theirName} would work one of these for you. You pick which when you agree.`;
  };

  const requesterSide = (
    <SwapSection
      key="requester"
      direction={isRequester ? "give" : "take"}
      hint={swapRequest.requesterShift ? singleHint(!isRequester) : "This shift is no longer available."}
    >
      {swapRequest.requesterShift && (
        <div className={rowClass}><ShiftDetails shift={swapRequest.requesterShift} /></div>
      )}
    </SwapSection>
  );
  const responderSide = (
    <SwapSection key="responder" direction={isRequester ? "take" : "give"} hint={getReturnHint()}>
      {returnShifts.map(shift => (
        <div key={shift.id} className={rowClass}><ShiftDetails shift={shift} /></div>
      ))}
    </SwapSection>
  );

  return (
    <div className="space-y-3">
      {isRequester ? [requesterSide, responderSide] : [responderSide, requesterSide]}
    </div>
  );
}
