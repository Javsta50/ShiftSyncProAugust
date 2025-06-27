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
            Effective Date: June 2025 - At ShiftSyncPro, we value your privacy and are committed to protecting your personal data.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="h-full max-h-[60vh] pr-4">
          <div className="space-y-4 text-sm">
            <p className="text-sm text-gray-600">
              This policy explains what information we collect, how we use it, and your rights under applicable data protection laws, including the UK General Data Protection Regulation (UK GDPR).
            </p>

            <div>
              <h3 className="font-semibold mb-2">1. Information We Collect</h3>
              <p className="mb-2">We collect and process the following types of personal data:</p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li><strong>Registration Data:</strong> Your NHS email address, name, and password.</li>
                <li><strong>Shift Information:</strong> Shift data you upload or manage within the app.</li>
                <li><strong>Usage Data:</strong> Browser type, device info, pages visited, and timestamps, collected automatically to improve our service.</li>
              </ul>
              <p className="mt-2 text-sm font-medium">Note: We do not collect or store Paramedic ID numbers to align with data minimisation principles.</p>
            </div>

            <div>
              <h3 className="font-semibold mb-2">2. How We Use Your Information</h3>
              <p className="mb-2">Your data is used solely for the following purposes:</p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>To provide and maintain the ShiftSyncPro platform.</li>
                <li>To authenticate users and verify NHS email addresses.</li>
                <li>To enable communication and shift coordination between clinicians.</li>
                <li>To improve user experience and resolve issues.</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold mb-2">3. Data Sharing and Disclosure</h3>
              <p className="mb-2">We do not sell or rent your data.</p>
              <p className="mb-2">We may share data only with:</p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Trusted third-party services (e.g., Replit) for hosting, or analytics — only to the extent required.</li>
                <li>Law enforcement or regulatory authorities if legally required.</li>
              </ul>
              <p className="mt-2 text-sm">All providers are under strict confidentiality and data protection obligations.</p>
            </div>

            <div>
              <h3 className="font-semibold mb-2">4. Data Security</h3>
              <p className="mb-2">We implement industry-standard security measures including:</p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Encrypted connections (HTTPS)</li>
                <li>Secure storage via trusted platforms</li>
                <li>Access restrictions to personal data</li>
              </ul>
              <p className="mt-2 text-sm">However, no system is 100% secure. We encourage you to use strong passwords and keep them confidential.</p>
            </div>

            <div>
              <h3 className="font-semibold mb-2">5. Your Rights</h3>
              <p className="mb-2">Under the UK GDPR, you have the right to:</p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Access your personal data</li>
                <li>Correct inaccurate or outdated data</li>
                <li>Delete your account and data</li>
                <li>Object to certain types of processing</li>
              </ul>
              <p className="mt-2 text-sm">You can make changes via your profile or by contacting us.</p>
            </div>

            <div>
              <h3 className="font-semibold mb-2">6. Cookies and Tracking</h3>
              <p className="mb-2">We may use cookies or similar technologies to:</p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Remember your preferences</li>
                <li>Analyse usage for performance improvements</li>
              </ul>
              <p className="mt-2 text-sm">You can disable cookies in your browser settings, but some features may be affected.</p>
            </div>

            <div>
              <h3 className="font-semibold mb-2">7. Updates to This Policy</h3>
              <p>This Privacy Policy may be updated periodically. We'll notify you of major changes by posting updates in the app or via email.</p>
            </div>

            <div>
              <h3 className="font-semibold mb-2">8. Contact Us</h3>
              <p>If you have any questions or requests about your data, please contact:</p>
              <p className="mt-1">📧 <a href="mailto:shiftsyncpro@gmail.com" className="text-primary-600 hover:text-primary-500 underline">shiftsyncpro@gmail.com</a></p>
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}