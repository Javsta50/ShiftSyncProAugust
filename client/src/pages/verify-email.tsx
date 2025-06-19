import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle, XCircle, Loader2, Mail } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useQueryClient } from "@tanstack/react-query";

export default function VerifyEmail() {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>('verifying');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const verifyEmail = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const token = urlParams.get('token');

      if (!token) {
        setStatus('error');
        setMessage('Invalid verification link. Please check your email for the correct link.');
        return;
      }

      try {
        const response = await fetch('/api/auth/verify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
          credentials: 'include'
        });

        if (!response.ok) {
          throw new Error('Verification failed');
        }

        setStatus('success');
        setMessage('Email verified successfully! You now have full access to ShiftSyncPro.');
        
        // Invalidate user query to refetch updated data
        queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
        
        // Redirect to dashboard after 3 seconds
        setTimeout(() => {
          navigate('/dashboard');
        }, 3000);
      } catch (error: any) {
        setStatus('error');
        setMessage(error.message || 'Failed to verify email. The link may be expired or invalid.');
      }
    };

    verifyEmail();
  }, [navigate, queryClient]);

  return (
    <div className="min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="flex justify-center mb-2">
          <div className="bg-primary-500 p-2 rounded-full inline-flex">
            <Mail className="h-6 w-6 text-white" />
          </div>
        </div>
        <h2 className="text-3xl font-extrabold text-gray-900">Email Verification</h2>
        <p className="mt-2 text-gray-600">ShiftSyncPro - NHS WMAS</p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <Card className="shadow-lg">
          <CardHeader className="text-center">
            <CardTitle className="flex items-center justify-center gap-2">
              {status === 'verifying' && <Loader2 className="h-5 w-5 animate-spin text-blue-500" />}
              {status === 'success' && <CheckCircle className="h-5 w-5 text-green-500" />}
              {status === 'error' && <XCircle className="h-5 w-5 text-red-500" />}
              
              {status === 'verifying' && 'Verifying Email...'}
              {status === 'success' && 'Email Verified!'}
              {status === 'error' && 'Verification Failed'}
            </CardTitle>
            <CardDescription>
              {status === 'verifying' && 'Please wait while we verify your email address.'}
              {status === 'success' && 'Your email has been successfully verified.'}
              {status === 'error' && 'There was a problem verifying your email.'}
            </CardDescription>
          </CardHeader>
          
          <CardContent className="space-y-4">
            <Alert className={`
              ${status === 'success' ? 'border-green-200 bg-green-50' : ''}
              ${status === 'error' ? 'border-red-200 bg-red-50' : ''}
              ${status === 'verifying' ? 'border-blue-200 bg-blue-50' : ''}
            `}>
              <AlertDescription className={`
                ${status === 'success' ? 'text-green-800' : ''}
                ${status === 'error' ? 'text-red-800' : ''}
                ${status === 'verifying' ? 'text-blue-800' : ''}
              `}>
                {message}
              </AlertDescription>
            </Alert>

            {status === 'success' && (
              <div className="text-center">
                <p className="text-sm text-gray-600 mb-4">
                  You will be redirected to your dashboard automatically.
                </p>
                <Button onClick={() => navigate('/dashboard')} className="w-full">
                  Go to Dashboard Now
                </Button>
              </div>
            )}

            {status === 'error' && (
              <div className="space-y-3">
                <Button onClick={() => navigate('/')} variant="outline" className="w-full">
                  Back to Login
                </Button>
                <p className="text-xs text-gray-500 text-center">
                  If you continue to have problems, please contact your system administrator.
                </p>
              </div>
            )}

            {status === 'verifying' && (
              <div className="text-center">
                <p className="text-sm text-gray-600">
                  This should only take a few seconds...
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}