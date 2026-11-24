import { AlertRule, EmailNotification, ServerMetrics } from '../types/dashboard.js';
import { redis } from './redisStore.js';
import { nodeMailer } from './mailerService.js';

export class AlertsEngine {
  private rules: AlertRule[] = [
    {
      id: 'rule_cpu_critical',
      name: 'Critical CPU Utilization Breach',
      metric: 'cpu',
      condition: '>=',
      threshold: 85,
      unit: '%',
      durationSeconds: 5,
      severity: 'CRITICAL',
      enabled: true,
      recipientEmails: ['trustsmotion8@gmail.com', 'infra-oncall@pulsegrid.internal'],
      cooldownMinutes: 5,
      status: 'OK',
    },
    {
      id: 'rule_memory_high',
      name: 'High Memory Pressure (Heap & RSS)',
      metric: 'memory',
      condition: '>=',
      threshold: 82,
      unit: '%',
      durationSeconds: 10,
      severity: 'WARNING',
      enabled: true,
      recipientEmails: ['trustsmotion8@gmail.com'],
      cooldownMinutes: 10,
      status: 'OK',
    },
    {
      id: 'rule_traffic_spike',
      name: 'Abnormal Traffic Spike Surge',
      metric: 'traffic',
      condition: '>=',
      threshold: 450,
      unit: 'req/s',
      durationSeconds: 3,
      severity: 'CRITICAL',
      enabled: true,
      recipientEmails: ['trustsmotion8@gmail.com', 'traffic-eng@pulsegrid.internal'],
      cooldownMinutes: 5,
      status: 'OK',
    },
    {
      id: 'rule_error_rate',
      name: 'HTTP 5xx Server Error Rate Spike',
      metric: 'errorRate',
      condition: '>=',
      threshold: 3.5,
      unit: '%',
      durationSeconds: 5,
      severity: 'CRITICAL',
      enabled: true,
      recipientEmails: ['trustsmotion8@gmail.com'],
      cooldownMinutes: 5,
      status: 'OK',
    },
    {
      id: 'rule_latency_p99',
      name: 'P99 Latency SLA Degradation',
      metric: 'latency',
      condition: '>=',
      threshold: 220,
      unit: 'ms',
      durationSeconds: 5,
      severity: 'WARNING',
      enabled: true,
      recipientEmails: ['trustsmotion8@gmail.com'],
      cooldownMinutes: 10,
      status: 'OK',
    },
  ];

  private notifications: EmailNotification[] = [];
  private lastTriggeredTimestamps: Map<string, number> = new Map();

  constructor() {
    this.seedRecentNotification();
  }

  private seedRecentNotification() {
    // Seed one previous resolved notification for history visibility
    const pastTime = new Date(Date.now() - 42 * 60 * 1000).toISOString();
    this.notifications.push({
      id: 'notif_seed_001',
      ruleId: 'rule_traffic_spike',
      ruleName: 'Abnormal Traffic Spike Surge',
      recipient: 'trustsmotion8@gmail.com',
      subject: '[PULSEGRID ALERT: CRITICAL] Abnormal Traffic Spike Surge on us-east-prod-1 (482 req/s)',
      severity: 'CRITICAL',
      timestamp: pastTime,
      metricValue: 482,
      threshold: 450,
      unit: 'req/s',
      serverNode: 'us-east-prod-1',
      htmlBody: this.generateHtmlEmailBody({
        ruleName: 'Abnormal Traffic Spike Surge',
        severity: 'CRITICAL',
        metricName: 'traffic',
        metricValue: 482,
        threshold: 450,
        unit: 'req/s',
        serverNode: 'us-east-prod-1',
        timestamp: pastTime,
        recipient: 'trustsmotion8@gmail.com',
      }),
      status: 'SENT',
      acknowledged: true,
    });
  }

  public getRules(): AlertRule[] {
    return this.rules;
  }

  public updateRule(ruleId: string, updates: Partial<AlertRule>): AlertRule | null {
    const idx = this.rules.findIndex((r) => r.id === ruleId);
    if (idx === -1) return null;
    this.rules[idx] = { ...this.rules[idx], ...updates };
    return this.rules[idx];
  }

  public addRule(rule: Omit<AlertRule, 'id' | 'status'>): AlertRule {
    const newRule: AlertRule = {
      ...rule,
      id: `rule_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      status: 'OK',
    };
    this.rules.push(newRule);
    return newRule;
  }

  public deleteRule(ruleId: string): boolean {
    const initialLen = this.rules.length;
    this.rules = this.rules.filter((r) => r.id !== ruleId);
    return this.rules.length < initialLen;
  }

  public getNotifications(): EmailNotification[] {
    return this.notifications.slice(0, 50);
  }

  public acknowledgeNotification(id: string): boolean {
    const notif = this.notifications.find((n) => n.id === id);
    if (notif) {
      notif.acknowledged = true;
      return true;
    }
    return false;
  }

  /**
   * Evaluate active server metrics against configured threshold rules
   */
  public evaluateMetrics(metrics: ServerMetrics, serverId: string = 'us-east-prod-1') {
    const now = Date.now();

    for (const rule of this.rules) {
      if (!rule.enabled) continue;

      let currentVal = 0;
      switch (rule.metric) {
        case 'cpu':
          currentVal = metrics.cpu.usagePercent;
          break;
        case 'memory':
          currentVal = metrics.memory.usagePercent;
          break;
        case 'traffic':
          currentVal = metrics.network.requestsPerSec;
          break;
        case 'errorRate':
          currentVal = metrics.http.errorRatePercent;
          break;
        case 'latency':
          currentVal = metrics.http.latencyP99;
          break;
        case 'disk':
          currentVal = metrics.disk.diskUsagePercent;
          break;
      }

      let isBreached = false;
      if (rule.condition === '>=' && currentVal >= rule.threshold) isBreached = true;
      else if (rule.condition === '>' && currentVal > rule.threshold) isBreached = true;
      else if (rule.condition === '<' && currentVal < rule.threshold) isBreached = true;

      const lastTriggered = this.lastTriggeredTimestamps.get(rule.id) || 0;
      const cooldownMs = (rule.cooldownMinutes || 5) * 60 * 1000;
      const isInCooldown = now - lastTriggered < cooldownMs;

      if (isBreached) {
        if (!isInCooldown) {
          // Trigger alert!
          rule.status = 'TRIGGERED';
          rule.lastTriggered = new Date().toISOString();
          this.lastTriggeredTimestamps.set(rule.id, now);

          this.dispatchEmailAlert(rule, currentVal, serverId);
        } else {
          rule.status = 'COOLDOWN';
        }
      } else {
        if (rule.status === 'TRIGGERED' || rule.status === 'COOLDOWN') {
          // Resolved notification
          rule.status = 'OK';
          this.dispatchRecoveryEmail(rule, currentVal, serverId);
        }
      }
    }
  }

  /**
   * Dispatch immediate email notifications to pre-configured administrator email addresses
   */
  public dispatchEmailAlert(rule: AlertRule, metricValue: number, serverNode: string) {
    const timestamp = new Date().toISOString();
    const formattedVal = typeof metricValue === 'number' ? metricValue.toFixed(1) : metricValue;

    for (const recipient of rule.recipientEmails) {
      const subject = `[PULSEGRID ALERT: ${rule.severity}] ${rule.name} on ${serverNode} (${formattedVal} ${rule.unit})`;
      const htmlBody = this.generateHtmlEmailBody({
        ruleName: rule.name,
        severity: rule.severity,
        metricName: rule.metric,
        metricValue: Number(formattedVal),
        threshold: rule.threshold,
        unit: rule.unit,
        serverNode,
        timestamp,
        recipient,
      });

      const notification: EmailNotification = {
        id: `notif_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        ruleId: rule.id,
        ruleName: rule.name,
        recipient,
        subject,
        severity: rule.severity,
        timestamp,
        metricValue: Number(formattedVal),
        threshold: rule.threshold,
        unit: rule.unit,
        serverNode,
        htmlBody,
        status: 'SENT',
        acknowledged: false,
      };

      // Dispatch via Node.js mailer service
      nodeMailer
        .sendAlertEmail({
          to: recipient,
          subject,
          html: htmlBody,
          severity: rule.severity,
        })
        .then((result) => {
          notification.messageId = result.messageId;
          notification.previewUrl = result.previewUrl;
          notification.mailerType = result.transportType;
          notification.status = result.success ? 'SENT' : 'FAILED';
        })
        .catch((err) => {
          console.error('[AlertsEngine] Mailer delivery error:', err);
          notification.status = 'FAILED';
        });

      this.notifications.unshift(notification);

      // Publish alert to Redis Pub/Sub so dashboard receives instant live popups
      redis.publish(
        'alerts:critical',
        JSON.stringify({
          type: 'ALERT_DISPATCHED',
          notification,
        })
      );
    }
  }

  public dispatchRecoveryEmail(rule: AlertRule, metricValue: number, serverNode: string) {
    const timestamp = new Date().toISOString();
    const formattedVal = typeof metricValue === 'number' ? metricValue.toFixed(1) : metricValue;

    for (const recipient of rule.recipientEmails) {
      const subject = `[RESOLVED] ${rule.name} on ${serverNode} returned to ${formattedVal} ${rule.unit}`;
      const htmlBody = this.generateRecoveryHtmlBody({
        ruleName: rule.name,
        serverNode,
        metricValue: Number(formattedVal),
        threshold: rule.threshold,
        unit: rule.unit,
        timestamp,
        recipient,
      });

      const notification: EmailNotification = {
        id: `notif_res_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        ruleId: rule.id,
        ruleName: `[RESOLVED] ${rule.name}`,
        recipient,
        subject,
        severity: 'INFO',
        timestamp,
        metricValue: Number(formattedVal),
        threshold: rule.threshold,
        unit: rule.unit,
        serverNode,
        htmlBody,
        status: 'SENT',
        acknowledged: true,
      };

      nodeMailer
        .sendAlertEmail({
          to: recipient,
          subject,
          html: htmlBody,
          severity: 'INFO',
        })
        .then((result) => {
          notification.messageId = result.messageId;
          notification.previewUrl = result.previewUrl;
          notification.mailerType = result.transportType;
        })
        .catch((err) => {
          console.error('[AlertsEngine] Recovery mailer error:', err);
        });

      this.notifications.unshift(notification);

      redis.publish(
        'alerts:resolved',
        JSON.stringify({
          type: 'ALERT_RESOLVED',
          notification,
        })
      );
    }
  }

  /**
   * Manual test email dispatch button
   */
  public sendTestEmail(recipient: string = 'trustsmotion8@gmail.com'): EmailNotification {
    const timestamp = new Date().toISOString();
    const subject = `[PULSEGRID TEST] Verification Email Alert to Administrator (${recipient})`;
    const htmlBody = this.generateHtmlEmailBody({
      ruleName: 'Manual Alert System Verification Probe',
      severity: 'WARNING',
      metricName: 'cpu',
      metricValue: 88.4,
      threshold: 80.0,
      unit: '%',
      serverNode: 'us-east-prod-1',
      timestamp,
      recipient,
      isTest: true,
    });

    const notif: EmailNotification = {
      id: `notif_test_${Date.now()}`,
      ruleId: 'rule_manual_test',
      ruleName: 'Manual Alert System Verification Probe',
      recipient,
      subject,
      severity: 'WARNING',
      timestamp,
      metricValue: 88.4,
      threshold: 80.0,
      unit: '%',
      serverNode: 'us-east-prod-1',
      htmlBody,
      status: 'SENT',
      acknowledged: false,
    };

    nodeMailer
      .sendAlertEmail({
        to: recipient,
        subject,
        html: htmlBody,
        severity: 'WARNING',
      })
      .then((res) => {
        notif.messageId = res.messageId;
        notif.previewUrl = res.previewUrl;
        notif.mailerType = res.transportType;
        notif.status = res.success ? 'SENT' : 'FAILED';
      })
      .catch((err) => {
        console.error('[AlertsEngine] Test email delivery error:', err);
        notif.status = 'FAILED';
      });

    this.notifications.unshift(notif);
    return notif;
  }

  public getMailerStatus() {
    return nodeMailer.getStatus();
  }

  private generateHtmlEmailBody(params: {
    ruleName: string;
    severity: 'CRITICAL' | 'WARNING' | 'INFO';
    metricName: string;
    metricValue: number;
    threshold: number;
    unit: string;
    serverNode: string;
    timestamp: string;
    recipient: string;
    isTest?: boolean;
  }): string {
    const isCrit = params.severity === 'CRITICAL';
    const accentColor = isCrit ? '#ef4444' : '#f59e0b';
    const bgHeader = isCrit ? '#450a0a' : '#451a03';

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>PulseGrid Incident Notification</title>
</head>
<body style="margin: 0; padding: 24px; background-color: #0b0f19; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #e2e8f0;">
  <div style="max-width: 620px; margin: 0 auto; background-color: #111827; border: 1px solid #1f2937; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5);">
    
    <!-- Header -->
    <div style="background-color: ${bgHeader}; border-bottom: 2px solid ${accentColor}; padding: 24px; display: flex; align-items: center;">
      <div style="font-size: 24px; font-weight: 800; letter-spacing: -0.5px; color: #ffffff;">
        ⚡ PULSEGRID <span style="background-color: ${accentColor}; color: #ffffff; font-size: 11px; padding: 4px 8px; border-radius: 9999px; text-transform: uppercase; margin-left: 8px; vertical-align: middle;">${params.severity}</span>
      </div>
    </div>

    <!-- Main Content -->
    <div style="padding: 28px;">
      <h2 style="margin: 0 0 12px 0; font-size: 20px; font-weight: 700; color: #f8fafc;">
        ${params.isTest ? '[TEST PROBE] ' : ''}${params.ruleName}
      </h2>
      <p style="margin: 0 0 24px 0; color: #94a3b8; font-size: 14px; line-height: 1.5;">
        Automated threshold monitor has identified an active breach on cluster instance <strong style="color: #38bdf8;">${params.serverNode}</strong>.
      </p>

      <!-- Metric Details Card -->
      <div style="background-color: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr>
            <td style="padding: 8px 0; color: #94a3b8;">Monitored Metric:</td>
            <td style="padding: 8px 0; color: #f8fafc; font-weight: 600; text-align: right; text-transform: uppercase;">${params.metricName}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #94a3b8;">Observed Value:</td>
            <td style="padding: 8px 0; color: ${accentColor}; font-weight: 800; font-size: 18px; text-align: right;">${params.metricValue} ${params.unit}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #94a3b8;">Critical Threshold:</td>
            <td style="padding: 8px 0; color: #f8fafc; font-weight: 600; text-align: right;">&ge; ${params.threshold} ${params.unit}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #94a3b8;">Server Node:</td>
            <td style="padding: 8px 0; color: #f8fafc; font-family: monospace; text-align: right;">${params.serverNode}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #94a3b8;">Breach Timestamp:</td>
            <td style="padding: 8px 0; color: #cbd5e1; font-family: monospace; text-align: right;">${params.timestamp}</td>
          </tr>
        </table>
      </div>

      <!-- Action Buttons -->
      <div style="margin-bottom: 28px;">
        <a href="#acknowledge" style="display: inline-block; background-color: ${accentColor}; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600; font-size: 14px; margin-right: 12px;">
          Acknowledge Incident
        </a>
        <a href="#dashboard" style="display: inline-block; background-color: #334155; color: #f8fafc; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600; font-size: 14px;">
          Open Live Telemetry
        </a>
      </div>

      <!-- Runbook Advice -->
      <div style="border-top: 1px solid #1f2937; padding-top: 20px;">
        <h4 style="margin: 0 0 8px 0; font-size: 13px; text-transform: uppercase; color: #94a3b8; letter-spacing: 0.5px;">Recommended Operator Runbook</h4>
        <ul style="margin: 0; padding-left: 20px; color: #cbd5e1; font-size: 13px; line-height: 1.6;">
          <li>Review traffic distribution across ingress load balancers.</li>
          <li>Check Redis query cache hit ratio on Redis Console tab.</li>
          <li>Inspect slow queries in Database Optimizer using <code style="color: #38bdf8;">EXPLAIN ANALYZE</code>.</li>
        </ul>
      </div>

    </div>

    <!-- Footer -->
    <div style="background-color: #0d131f; border-top: 1px solid #1f2937; padding: 16px 28px; font-size: 12px; color: #64748b; display: flex; justify-content: space-between;">
      <div>Sent to administrator: <strong>${params.recipient}</strong></div>
      <div>PulseGrid Automated Alert Daemon v3.2</div>
    </div>

  </div>
</body>
</html>`;
  }

  private generateRecoveryHtmlBody(params: {
    ruleName: string;
    serverNode: string;
    metricValue: number;
    threshold: number;
    unit: string;
    timestamp: string;
    recipient: string;
  }): string {
    return `<!DOCTYPE html>
<html lang="en">
<body style="margin: 0; padding: 24px; background-color: #0b0f19; font-family: sans-serif; color: #e2e8f0;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #111827; border: 1px solid #1f2937; border-radius: 10px; padding: 24px;">
    <div style="color: #10b981; font-size: 20px; font-weight: bold; margin-bottom: 12px;">
      ✅ RESOLVED: ${params.ruleName}
    </div>
    <p style="color: #94a3b8; font-size: 14px;">
      The metric has returned to healthy operating baseline (${params.metricValue} ${params.unit}) on node <strong>${params.serverNode}</strong>.
    </p>
    <div style="background: #1e293b; padding: 16px; border-radius: 6px; font-size: 13px; color: #cbd5e1; margin-top: 16px;">
      Resolved timestamp: ${params.timestamp}<br>
      Recipient: ${params.recipient}
    </div>
  </div>
</body>
</html>`;
  }
}

export const alertsEngine = new AlertsEngine();
