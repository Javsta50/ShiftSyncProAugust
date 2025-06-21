import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import LoginForm from "@/components/auth/login-form";
import SignupForm from "@/components/auth/signup-form";
import ForgotPassword from "@/components/auth/forgot-password";
import EmailVerification from "@/components/auth/email-verification";
import FirebaseEmailVerification from "@/components/auth/firebase-email-verification";
import AppPreview from "@/components/app-preview";
import TermsOfService from "@/components/legal/terms-of-service";
import PrivacyPolicy from "@/components/legal/privacy-policy";

export default function AuthTabs() {
  const [activeTab, setActiveTab] = useState<string>("signin");
  const [showForgotPassword, setShowForgotPassword] = useState<boolean>(false);
  const [showEmailVerification, setShowEmailVerification] = useState<boolean>(false);
  const [showFirebaseVerification, setShowFirebaseVerification] = useState<boolean>(false);
  const [emailToVerify, setEmailToVerify] = useState<string>("");
  const [showTerms, setShowTerms] = useState<boolean>(false);
  const [showPrivacy, setShowPrivacy] = useState<boolean>(false);
  
  const handleTabChange = (value: string) => {
    setActiveTab(value);
    setShowForgotPassword(false);
    setShowEmailVerification(false);
    setShowFirebaseVerification(false);
  };
  
  const handleForgotPasswordClick = () => {
    setShowForgotPassword(true);
  };
  
  const handleBackToLogin = () => {
    setShowForgotPassword(false);
    setShowEmailVerification(false);
    setShowFirebaseVerification(false);
  };

  const handleShowEmailVerification = (email: string) => {
    setEmailToVerify(email);
    setShowEmailVerification(true);
  };

  const handleShowFirebaseVerification = () => {
    setShowFirebaseVerification(true);
  };
  
  return (
    <div className="min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      {/* Logo and app name header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="flex justify-center mb-2">
          <div className="bg-primary-500 p-2 rounded-full inline-flex">
            <svg className="h-6 w-6 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
            </svg>
          </div>
        </div>
        <h2 className="text-3xl font-extrabold text-gray-900">ShiftSyncpro</h2>
        <p className="mt-2 text-gray-600">Paramedic shift management made simple</p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10 border border-gray-200">
          {showFirebaseVerification ? (
            <FirebaseEmailVerification onBack={handleBackToLogin} />
          ) : showEmailVerification ? (
            <EmailVerification onBack={handleBackToLogin} emailToVerify={emailToVerify} />
          ) : showForgotPassword ? (
            <ForgotPassword onBackToLogin={handleBackToLogin} />
          ) : (
            <Tabs defaultValue={activeTab} onValueChange={handleTabChange} className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-6">
                <TabsTrigger value="signin" className="py-3">Sign In</TabsTrigger>
                <TabsTrigger value="signup" className="py-3">Sign Up</TabsTrigger>
              </TabsList>
              
              <TabsContent value="signin">
                <LoginForm 
                  onForgotPasswordClick={handleForgotPasswordClick} 
                  onShowEmailVerification={handleShowEmailVerification}
                  onShowFirebaseVerification={handleShowFirebaseVerification}
                />
              </TabsContent>
              
              <TabsContent value="signup">
                <SignupForm 
                  onShowEmailVerification={handleShowEmailVerification}
                  onShowFirebaseVerification={handleShowFirebaseVerification}
                />
              </TabsContent>
            </Tabs>
          )}
        </div>

        <div className="mt-6 text-center text-sm text-gray-600">
          <p>
            By signing up, you agree to our{' '}
            <button 
              onClick={() => setShowTerms(true)}
              className="font-medium text-primary-600 hover:text-primary-500 underline"
            >
              Terms
            </button>{' '}
            and{' '}
            <button 
              onClick={() => setShowPrivacy(true)}
              className="font-medium text-primary-600 hover:text-primary-500 underline"
            >
              Privacy Policy
            </button>
            .
          </p>
        </div>
      </div>
      
      {/* App Preview - visible on medium screens and up */}
      <div className="fixed bottom-6 right-6 z-10 md:block hidden">
        <AppPreview />
      </div>

      {/* Legal Documents Modals */}
      <TermsOfService open={showTerms} onOpenChange={setShowTerms} />
      <PrivacyPolicy open={showPrivacy} onOpenChange={setShowPrivacy} />
    </div>
  );
}
