import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";
import { User, Calendar } from "lucide-react";

interface SwapMatchCardProps {
  match: {
    user: {
      id: number;
      firstName: string;
      lastName: string;
      paramedicId: string;
      clinicalGrade: string;
      hub?: string;
    };
    availability: {
      id: number;
      date: string;
      status: string;
    };
  };
  onSelect: () => void;
}

export default function SwapMatchCard({ match, onSelect }: SwapMatchCardProps) {
  const formatClinicalGrade = (grade: string) => {
    return grade
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  return (
    <div className="border rounded-md p-3 hover:bg-gray-50 transition-colors">
      <div className="flex justify-between items-center">
        <div>
          <div className="flex items-center">
            <div className="h-8 w-8 rounded-full bg-primary-100 flex items-center justify-center mr-2">
              <User className="h-4 w-4 text-primary-600" />
            </div>
            <div>
              <div className="font-medium">
                {match.user.firstName} {match.user.lastName}
              </div>
              <div className="text-xs text-gray-500 flex items-center">
                <span className="mr-2">{formatClinicalGrade(match.user.clinicalGrade)}</span>
                {match.user.hub && (
                  <>
                    <span className="inline-block h-1 w-1 rounded-full bg-gray-300 mr-2"></span>
                    <span>{match.user.hub}</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="mt-2 text-sm flex items-center">
            <Calendar className="h-3 w-3 text-gray-400 mr-1" />
            <span className="text-gray-600">
              Available {formatDistanceToNow(new Date(match.availability.date), { addSuffix: true })}
            </span>
          </div>
        </div>
        <Button size="sm" onClick={onSelect}>
          Select
        </Button>
      </div>
    </div>
  );
}
