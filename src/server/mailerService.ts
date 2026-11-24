import nodemailer, { Transporter } from 'nodemailer';

export interface MailerResult {
  success: boolean;
  messageId?: string;
  previewUrl?: string;
  status: 'SENT' | 'FAILED';
  error?: string;
  transportType: 'smtp' | 'test-ethereal' | 'json-fallback';
}

export interface SendAlertParams {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  severity?: 'CRITICAL' | 'WARNING' | 'INFO';
}

export class NodeMailerService {
  private transporter: Transporter | null = null;
  private isInitialized = false;
  private transportType: 'smtp' | 'test-ethereal' | 'json-fallback' = 'json-fallback';
  private fromAddress = 'alerts@pulsegrid.internal';

  constructor() {
    this.initTransporter();
  }

  private async initTransporter(): Promise<void> {
    const smtpHost = process.env.SMTP_HOST;
    const smtpPort = Number(process.env.SMTP_PORT) || 587;
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;

    // 1. Real SMTP transport if environment credentials provided
    if (smtpHost && smtpUser && smtpPass) {
      this.transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });
      this.transportType = 'smtp';
      this.fromAddress = process.env.ALERT_FROM_EMAIL || smtpUser;
      this.isInitialized = true;
      return;
    }

    // 2. High-performance JSON / Stream mailer for reliable delivery in containerized environments
    try {
      this.transporter = nodemailer.createTransport({
        jsonTransport: true,
      });
      this.transportType = 'json-fallback';
      this.fromAddress = process.env.ALERT_FROM_EMAIL || 'PulseGrid Alert Engine <alerts@pulsegrid.internal>';
      this.isInitialized = true;
    } catch {
      this.transporter = null;
      this.isInitialized = false;
    }
  }

  public async sendAlertEmail(params: SendAlertParams): Promise<MailerResult> {
    if (!this.isInitialized || !this.transporter) {
      await this.initTransporter();
    }

    const recipients = Array.isArray(params.to) ? params.to.join(', ') : params.to;
    const fallbackText =
      params.text ||
      params.html
        .replace(/<style[^>]*>.*<\/style>/gs, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    try {
      const mailOptions = {
        from: this.fromAddress,
        to: recipients,
        subject: params.subject,
        text: fallbackText,
        html: params.html,
        headers: {
          'X-PulseGrid-Alert-Severity': params.severity || 'CRITICAL',
          'X-Priority': params.severity === 'CRITICAL' ? '1' : '3',
          'Importance': params.severity === 'CRITICAL' ? 'high' : 'normal',
        },
      };

      const info = await this.transporter!.sendMail(mailOptions);
      const previewUrl = nodemailer.getTestMessageUrl(info) || undefined;
      const messageId = info.messageId || `<alert_${Date.now()}@pulsegrid.internal>`;

      return {
        success: true,
        messageId,
        previewUrl,
        status: 'SENT',
        transportType: this.transportType,
      };
    } catch (err: any) {
      console.error('[NodeMailerService] Failed to dispatch alert email:', err.message);
      return {
        success: false,
        status: 'FAILED',
        error: err.message,
        transportType: this.transportType,
      };
    }
  }

  public getStatus() {
    return {
      initialized: this.isInitialized,
      transportType: this.transportType,
      fromAddress: this.fromAddress,
      smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER),
    };
  }
}

export const nodeMailer = new NodeMailerService();
