import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

interface PrivacyPolicyProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function PrivacyPolicy({ open, onOpenChange }: PrivacyPolicyProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>Privacy Policy</DialogTitle>
          <DialogDescription>
            At Shiftsyncpro, your privacy matters. This policy explains how we collect, use, and protect your information.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="h-full max-h-[60vh] pr-4">
          <div className="space-y-4 text-sm">
            <div>
              <h3 className="font-semibold mb-2">1. Information We Collect</h3>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Personal information you provide during registration (e.g., name, Paramedic I.D, email, shifts you upload).</li>
                <li>Usage data collected automatically to improve our service.</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-2">2. How We Use Your Information</h3>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>To provide and maintain our service.</li>
                <li>To verify your NHS email address and allow you to manage your account.</li>
                <li>To communicate important updates and support.</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-2">3. Data Sharing</h3>
              <p>We will not and do not sell your personal data. We may share information with trusted service providers only as needed.</p>
            </div>

            <div>
              <h3 className="font-semibold mb-2">4. Data Security</h3>
              <p>We implement reasonable security measures to protect your data securely and safely.</p>
            </div>

            <div>
              <h3 className="font-semibold mb-2">5. Your Rights</h3>
              <p>You may access, update, or request deletion of your personal data by contacting us or deleting your account yourself in your profile.</p>
            </div>

            <div>
              <h3 className="font-semibold mb-2">6. Cookies and Tracking</h3>
              <p>Our website may use cookies to enhance user experience.</p>
            </div>

            <div>
              <h3 className="font-semibold mb-2">7. Changes to this Policy</h3>
              <p>We may update this policy occasionally. Please review it periodically.</p>
            </div>

            <div>
              <h3 className="font-semibold mb-2">8. Contact</h3>
              <p>If you have privacy questions, email us at <a href="mailto:shiftsyncpro@gmail.com" className="text-primary-600 hover:text-primary-500">shiftsyncpro@gmail.com</a></p>
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}