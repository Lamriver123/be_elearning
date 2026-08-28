import { Injectable } from '@nestjs/common';
import { EmailService } from '../../../common/email/email.service.js';
import { OtpMailerPort } from '../domain/otp-mailer.port.js';

@Injectable()
export class EmailOtpMailer implements OtpMailerPort {
  constructor(private readonly emailService: EmailService) {}

  sendOtpEmail(email: string, otp: string, fullName: string): Promise<void> {
    return this.emailService.sendOtpEmail(email, otp, fullName);
  }
}
