import { useMutation } from "@tanstack/react-query";
import { User } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const USER_KEY = ["/api/auth/user"];

type SwapStatus = Pick<User, "swapUrgency" | "activelySeekingSwaps">;

const setCachedStatus = ({ swapUrgency, activelySeekingSwaps }: SwapStatus) =>
  queryClient.setQueryData<User | null>(USER_KEY, (user) =>
    user ? { ...user, swapUrgency, activelySeekingSwaps } : user);

/** Floating switch for the user's "Urgent - Actively Seeking Swaps" status */
export default function SwapStatusToggle() {
  const { user } = useAuth();
  const { toast } = useToast();

  const { mutate, isPending } = useMutation({
    mutationFn: async (status: SwapStatus) => {
      await apiRequest("PATCH", "/api/profile", status);
    },
    // Flip the switch straight away, and put it back if saving fails
    onMutate: async (status) => {
      await queryClient.cancelQueries({ queryKey: USER_KEY });
      const previous = queryClient.getQueryData<User | null>(USER_KEY);
      setCachedStatus(status);
      return { previous };
    },
    onSuccess: (_data, { activelySeekingSwaps }) => {
      toast(activelySeekingSwaps
        ? { title: "You're seeking swaps", description: "Other clinicians can now find you when they search for swaps." }
        : { title: "You're not seeking swaps", description: "You won't appear when clinicians search for swaps." });
    },
    onError: (_error, _status, context) => {
      if (context?.previous) setCachedStatus(context.previous);
      toast({
        variant: "destructive",
        title: "Couldn't update your swap status",
        description: "Please check your connection and try again.",
      });
    },
  });

  if (!user) return null;

  const isSeeking = user.swapUrgency === "urgent";

  // Sits above the mobile navigation, opposite the beta banner. z-50 keeps it
  // visible over the full-screen clinician list; dialogs still cover it.
  return (
    <label
      className={cn(
        "fixed bottom-[5.25rem] left-4 z-50 flex cursor-pointer select-none items-center gap-2 rounded-full border py-2 pl-4 pr-2 text-sm font-medium shadow-lg transition-colors md:bottom-4",
        isSeeking
          ? "border-green-600 bg-green-50 text-green-900"
          : "border-gray-300 bg-white text-gray-700",
      )}
    >
      Seeking swaps
      <Switch
        checked={isSeeking}
        // Ignored rather than disabled while saving, so keyboard focus isn't lost
        onCheckedChange={(checked) => {
          if (isPending) return;
          mutate({ swapUrgency: checked ? "urgent" : "none", activelySeekingSwaps: checked });
        }}
        className="data-[state=checked]:bg-green-600 data-[state=unchecked]:bg-gray-500"
      />
    </label>
  );
}
