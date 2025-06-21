import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

interface TermsOfServiceProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function TermsOfService({ open, onOpenChange }: TermsOfServiceProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>Terms of Service</DialogTitle>
          <DialogDescription>
            Welcome to Shiftsyncpro! By using our service, you agree to these Terms of Service.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="h-full max-h-[60vh] pr-4">
          <div className="space-y-4 text-sm">
            <p className="font-medium">Please read them carefully.</p>
            
            <div>
              <h3 className="font-semibold mb-2">1. Using Our Service</h3>
              <p>You must provide accurate and valid information, including a valid NHS email for registration. You agree not to misuse our service or attempt unauthorized access.</p>
            </div>

            <div>
              <h3 className="font-semibold mb-2">2. Account Security</h3>
              <p>You are responsible for keeping your account credentials secure. Notify us immediately if you suspect any unauthorized use.</p>
            </div>

            <div>
              <h3 className="font-semibold mb-2">3. Email Verification</h3>
              <p>We require email verification to ensure valid NHS email addresses. You agree to complete the verification process.</p>
            </div>

            <div>
              <h3 className="font-semibold mb-2">4. User Content</h3>
              <p>Any content you provide must comply with all applicable laws and must not infringe on third-party rights.</p>
            </div>

            <div>
              <h3 className="font-semibold mb-2">5. Service Availability</h3>
              <p>We strive to keep our service available but do not guarantee uninterrupted access.</p>
            </div>

            <div>
              <h3 className="font-semibold mb-2">6. Limitation of Liability</h3>
              <p>We are not liable for any damages resulting from your use of the service, except as required by law.</p>
            </div>

            <div>
              <h3 className="font-semibold mb-2">7. Changes to Terms</h3>
              <p>We may update these terms from time to time. Continued use of the service means you accept the updated terms.</p>
            </div>

            <div>
              <h3 className="font-semibold mb-2">8. Contact</h3>
              <p>For questions, contact us at <a href="mailto:shiftsyncpro@gmail.com" className="text-primary-600 hover:text-primary-500">shiftsyncpro@gmail.com</a></p>
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}