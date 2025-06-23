import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";
import { useState } from "react";

export default function BetaBanner() {
  const [isVisible, setIsVisible] = useState(true);

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 animate-in slide-in-from-bottom-4 duration-300">
      <div className="bg-orange-500/90 backdrop-blur-sm text-white rounded-lg px-3 py-2 shadow-lg border border-orange-400/50 flex items-center gap-2 max-w-[200px]">
        <Badge variant="secondary" className="bg-white/20 text-white text-xs font-semibold">
          BETA
        </Badge>
        <span className="text-sm font-medium">Beta Version</span>
        <button
          onClick={() => setIsVisible(false)}
          className="ml-1 hover:bg-white/20 rounded-full p-1 transition-colors"
          aria-label="Close beta banner"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}