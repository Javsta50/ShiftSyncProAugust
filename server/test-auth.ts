/**
 * Authentication testing utility
 * This file can be used to test session persistence and authentication flow
 */

export function testSessionConfiguration() {
  console.log('=== Session Configuration Test ===');
  console.log('Environment Variables:');
  console.log('NODE_ENV:', process.env.NODE_ENV);
  console.log('REPLIT_DEPLOYMENT:', process.env.REPLIT_DEPLOYMENT);
  console.log('SESSION_SECRET set:', !!process.env.SESSION_SECRET);
  
  const isProduction = !!(process.env.REPLIT_DEPLOYMENT || process.env.NODE_ENV === 'production');
  console.log('Computed isProduction:', isProduction);
  
  console.log('Session Cookie Settings:');
  console.log('- secure:', isProduction);
  console.log('- httpOnly: true');
  console.log('- sameSite:', isProduction ? 'none' : 'lax');
  console.log('- maxAge: 30 days');
  console.log('- resave: false');
  console.log('- saveUninitialized: false');
  console.log('================================');
}

export function logAuthAttempt(req: any, result: 'success' | 'failure', reason?: string) {
  const logData = {
    timestamp: new Date().toISOString(),
    sessionId: req.session?.id,
    userId: req.session?.userId,
    result,
    reason,
    headers: {
      userAgent: req.headers['user-agent']?.substring(0, 50),
      cookies: req.headers.cookie ? 'present' : 'missing',
      referer: req.headers.referer
    },
    connection: {
      secure: req.secure,
      protocol: req.protocol,
      encrypted: req.connection?.encrypted
    }
  };
  
  console.log('Auth Attempt:', JSON.stringify(logData, null, 2));
}