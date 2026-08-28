export const OTP_MAILER = Symbol('OTP_MAILER');

export interface OtpMailerPort {
  sendOtpEmail(email: string, otp: string, fullName: string): Promise<void>;
}
