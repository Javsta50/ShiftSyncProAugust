import nodemailer from 'nodemailer';
import crypto from 'crypto';

// Email service configuration
export class EmailService {
  private transporter: nodemailer.Transporter;

  constructor() {
    // Configure email transporter based on environment
    if (process.env.NODE_ENV === 'production') {
      // Production configuration - will use environment variables
      this.transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
    } else {
      // Development configuration - use Ethereal for testing
      this.transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: 'ethereal.user@ethereal.email',
          pass: 'ethereal.pass',
        },
      });
    }
  }

  // Generate secure verification token
  generateVerificationToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  // Generate token expiry (24 hours from now)
  generateTokenExpiry(): Date {
    const expiry = new Date();
    expiry.setHours(expiry.getHours() + 24);
    return expiry;
  }

  // Send email verification
  async sendEmailVerification(email: string, firstName: string, token: string): Promise<void> {
    const verificationUrl = process.env.NODE_ENV === 'production' 
      ? `https://${process.env.REPLIT_DOMAINS?.split(',')[0]}/verify-email?token=${token}`
      : `http://localhost:5000/verify-email?token=${token}`;

    const mailOptions = {
      from: process.env.SMTP_FROM || 'ShiftSyncPro <noreply@shiftsyncpro.app>',
      to: email,
      subject: 'Verify Your ShiftSyncPro Account',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: #1e40af; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
            <h1 style="margin: 0; font-size: 24px;">ShiftSyncPro</h1>
            <p style="margin: 5px 0 0 0; opacity: 0.9;">Paramedic Shift Management</p>
          </div>
          
          <div style="background: #f8fafc; padding: 30px; border-radius: 0 0 8px 8px; border: 1px solid #e2e8f0;">
            <h2 style="color: #1e293b; margin-top: 0;">Welcome to ShiftSyncPro, ${firstName}!</h2>
            
            <p style="color: #475569; line-height: 1.6;">
              Thank you for registering with your NHS WMAS email address. To complete your account setup and start managing your shifts, please verify your email address.
            </p>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${verificationUrl}" 
                 style="background: #1e40af; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
                Verify My Email
              </a>
            </div>
            
            <p style="color: #64748b; font-size: 14px; margin-top: 30px;">
              If the button doesn't work, copy and paste this link into your browser:<br>
              <a href="${verificationUrl}" style="color: #1e40af; word-break: break-all;">${verificationUrl}</a>
            </p>
            
            <p style="color: #64748b; font-size: 14px; margin-top: 20px;">
              This verification link will expire in 24 hours. If you didn't create this account, please ignore this email.
            </p>
          </div>
          
          <div style="text-align: center; margin-top: 20px; color: #94a3b8; font-size: 12px;">
            <p>ShiftSyncPro - NHS WMAS Paramedic Shift Management</p>
          </div>
        </div>
      `,
      text: `
        Welcome to ShiftSyncPro, ${firstName}!
        
        Thank you for registering with your NHS WMAS email address. To complete your account setup and start managing your shifts, please verify your email address.
        
        Click here to verify: ${verificationUrl}
        
        This verification link will expire in 24 hours. If you didn't create this account, please ignore this email.
        
        ShiftSyncPro - NHS WMAS Paramedic Shift Management
      `
    };

    try {
      const info = await this.transporter.sendMail(mailOptions);
      console.log('Email verification sent:', info.messageId);
      
      // In development, log the preview URL
      if (process.env.NODE_ENV !== 'production') {
        console.log('Preview URL:', nodemailer.getTestMessageUrl(info));
      }
    } catch (error) {
      console.error('Failed to send verification email:', error);
      throw new Error('Failed to send verification email');
    }
  }

  // Send password reset email
  async sendPasswordReset(email: string, firstName: string, token: string): Promise<void> {
    const resetUrl = process.env.NODE_ENV === 'production' 
      ? `https://${process.env.REPLIT_DOMAINS?.split(',')[0]}/reset-password?token=${token}`
      : `http://localhost:5000/reset-password?token=${token}`;

    const mailOptions = {
      from: process.env.SMTP_FROM || 'ShiftSyncPro <noreply@shiftsyncpro.app>',
      to: email,
      subject: 'Reset Your ShiftSyncPro Password',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: #dc2626; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
            <h1 style="margin: 0; font-size: 24px;">ShiftSyncPro</h1>
            <p style="margin: 5px 0 0 0; opacity: 0.9;">Password Reset Request</p>
          </div>
          
          <div style="background: #f8fafc; padding: 30px; border-radius: 0 0 8px 8px; border: 1px solid #e2e8f0;">
            <h2 style="color: #1e293b; margin-top: 0;">Password Reset Request</h2>
            
            <p style="color: #475569; line-height: 1.6;">
              Hello ${firstName}, we received a request to reset your ShiftSyncPro password. Click the button below to set a new password.
            </p>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${resetUrl}" 
                 style="background: #dc2626; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
                Reset My Password
              </a>
            </div>
            
            <p style="color: #64748b; font-size: 14px; margin-top: 30px;">
              If the button doesn't work, copy and paste this link into your browser:<br>
              <a href="${resetUrl}" style="color: #dc2626; word-break: break-all;">${resetUrl}</a>
            </p>
            
            <p style="color: #64748b; font-size: 14px; margin-top: 20px;">
              This reset link will expire in 1 hour. If you didn't request this reset, please ignore this email and your password will remain unchanged.
            </p>
          </div>
          
          <div style="text-align: center; margin-top: 20px; color: #94a3b8; font-size: 12px;">
            <p>ShiftSyncPro - NHS WMAS Paramedic Shift Management</p>
          </div>
        </div>
      `,
      text: `
        Password Reset Request
        
        Hello ${firstName}, we received a request to reset your ShiftSyncPro password.
        
        Click here to reset: ${resetUrl}
        
        This reset link will expire in 1 hour. If you didn't request this reset, please ignore this email and your password will remain unchanged.
        
        ShiftSyncPro - NHS WMAS Paramedic Shift Management
      `
    };

    try {
      const info = await this.transporter.sendMail(mailOptions);
      console.log('Password reset email sent:', info.messageId);
      
      // In development, log the preview URL
      if (process.env.NODE_ENV !== 'production') {
        console.log('Preview URL:', nodemailer.getTestMessageUrl(info));
      }
    } catch (error) {
      console.error('Failed to send password reset email:', error);
      throw new Error('Failed to send password reset email');
    }
  }
}

// Export singleton instance
export const emailService = new EmailService();