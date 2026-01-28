import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";
import { SiGoogle } from "react-icons/si";
import { useState } from "react";

export default function BetaBanner() {
  const [isVisible, setIsVisible] = useState(true);

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 animate-in slide-in-from-bottom-4 duration-300">
      <div className="bg-orange-500/90 backdrop-blur-sm text-white rounded-lg px-3 py-2 shadow-lg border border-orange-400/50 flex flex-col gap-2 max-w-[220px]">
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="bg-white/20 text-white text-xs font-semibold">
            BETA
          </Badge>
          <span className="text-sm font-medium">Beta Version</span>
          <button
            onClick={() => setIsVisible(false)}
            className="ml-auto hover:bg-white/20 rounded-full p-1 transition-colors"
            aria-label="Close beta banner"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
        <a
          href="https://forms.gle/SQxsQpLTWhtKWBiN7"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 text-xs underline hover:opacity-80"
        >
          <SiGoogle className="h-3 w-3 text-green-300" />
          Give feedback here
        </a>
      </div>
    </div>
  );
}