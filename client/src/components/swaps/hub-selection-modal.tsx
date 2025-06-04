import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { HubSelection } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { MapPin, AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface HubSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onHubSelected: (hub: string) => void;
}

export default function HubSelectionModal({ 
  isOpen, 
  onClose, 
  onHubSelected 
}: HubSelectionModalProps) {
  const [selectedHub, setSelectedHub] = useState<string | null>(null);
  const { toast } = useToast();
  const { user } = useAuth();

  // All users can now search all hubs - no restrictions
  const hubOptions = [
    "All Hubs",
    "Coventry Hub",
    "Dudley Hub", 
    "Erdington Hub",
    "Hollymoor Hub",
    "Lichfield Hub",
    "Sandwell Hub",
    "Shrewsbury Hub",
    "Stafford Hub",
    "Stoke Hub",
    "Warwick Hub",
    "Willenhall Hub"
  ];

  const handleSubmit = () => {
    if (!selectedHub) {
      toast({
        variant: "destructive",
        title: "Hub selection required",
        description: "Please select a hub to continue",
      });
      return;
    }

    onHubSelected(selectedHub);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open) onClose();
    }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Select a Hub</DialogTitle>
          <DialogDescription>
            Choose a West Midlands Ambulance Service hub to view available clinicians
          </DialogDescription>
        </DialogHeader>

        <div className="py-6 space-y-4">
          {/* Clinical Grade Matching Information */}
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <strong>Matching Rules:</strong>
              {user?.clinicalGrade === "paramedic" && (
                <span> Paramedics can only locate other Paramedics from any hub.</span>
              )}
              {(user?.clinicalGrade === "technician" || user?.clinicalGrade === "student_paramedic") && (
                <span> Student Paramedics and Technicians can locate each other from any hub.</span>
              )}
            </AlertDescription>
          </Alert>

          <div className="space-y-4">
            <Label htmlFor="hub-select">Ambulance Service Hub</Label>
            <Select onValueChange={setSelectedHub}>
              <SelectTrigger id="hub-select" className="w-full">
                <SelectValue placeholder="Select a hub" />
              </SelectTrigger>
              <SelectContent>
                {hubOptions.map((hub) => (
                  <SelectItem key={hub} value={hub}>
                    <div className="flex items-center">
                      <MapPin className="mr-2 h-4 w-4 text-gray-500" />
                      {hub}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter className="sm:justify-between">
          <Button 
            type="button" 
            variant="outline" 
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button 
            type="button" 
            onClick={handleSubmit}
            disabled={!selectedHub}
          >
            View Clinicians
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}