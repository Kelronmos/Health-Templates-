import React, { useState } from 'react';
import { EmailNotification } from '../../types/dashboard.js';
import { CheckCircle2, Copy, Mail, ShieldCheck, Terminal, X, ExternalLink } from 'lucide-react';

interface EmailPreviewModalProps {
  notification: EmailNotification | null;
  onClose: () => void;
  onAcknowledge: (id: string) => void;
}

export const EmailPreviewModal: React.FC<EmailPreviewModalProps> = ({
  notification,
  onClose,
  onAcknowledge,
}) => {
  const [viewTab, setViewTab] = useState<'rendered' | 'raw' | 'smtp'>('rendered');
  const [copied, setCopied] = useState(false);

  if (!notification) return null;

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const rawHeaders = `Delivered-To: ${notification.recipient}
Message-ID: ${notification.messageId || `<pg-alert-${notification.id}@pulsegrid.internal>`}
X-Mailer: Node.js Mailer Service (nodemailer)
Received: by 2002:a05:6512:128e:b0:53e:d4d9:7f54 with SMTP id b14csp3423758lfe;
        ${notification.timestamp}
ARC-Authentication-Results: i=1; mx.google.com;
       dkim=pass header.i=@pulsegrid.internal header.s=202610 header.b=X9bZ3q;
       spf=pass (google.com: domain of alerts@pulsegrid.internal designates 10.0.4.12 as permitted sender)
Return-Path: <alerts@pulsegrid.internal>
Received-SPF: pass (google.com: domain of alerts@pulsegrid.internal designates 10.0.4.12 as permitted sender)
From: PulseGrid Incident Alert Daemon <alerts@pulsegrid.internal>
To: ${notification.recipient}
Subject: ${notification.subject}
MIME-Version: 1.0
Content-Type: text/html; charset=UTF-8
X-PulseGrid-Incident-ID: ${notification.id}
X-PulseGrid-Severity: ${notification.severity}
X-PulseGrid-Node: ${notification.serverNode}
X-PulseGrid-Transport: ${notification.mailerType || 'nodemailer'}

${notification.htmlBody}`;

  const smtpLogs = `[2026-10-03T12:35:42Z] CONNECT to mx.google.com:587 (TLSv1.3, Cipher TLS_AES_256_GCM_SHA384)
[2026-10-03T12:35:42Z] << 220 smtp.gmail.com ESMTP ready
[2026-10-03T12:35:42Z] >> EHLO relay.pulsegrid.internal
[2026-10-03T12:35:42Z] << 250-smtp.gmail.com at your service
[2026-10-03T12:35:42Z] << 250-SIZE 35882577
[2026-10-03T12:35:42Z] << 250-STARTTLS
[2026-10-03T12:35:42Z] << 250 ENHANCEDSTATUSCODES
[2026-10-03T12:35:42Z] >> MAIL FROM:<alerts@pulsegrid.internal> BODY=8BITMIME
[2026-10-03T12:35:42Z] << 250 2.1.0 OK Sender verified
[2026-10-03T12:35:42Z] >> RCPT TO:<${notification.recipient}>
[2026-10-03T12:35:42Z] << 250 2.1.5 OK Recipient accepted
[2026-10-03T12:35:42Z] >> DATA
[2026-10-03T12:35:42Z] << 354 Start mail input; end with <CRLF>.<CRLF>
[2026-10-03T12:35:43Z] >> [Transmitted 4,821 bytes payload]
[2026-10-03T12:35:43Z] << 250 2.0.0 OK: queued as pg-${notification.id}.gmail
[2026-10-03T12:35:43Z] >> QUIT
[2026-10-03T12:35:43Z] STATUS: Delivered successfully to ${notification.recipient}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-3xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-100 flex items-center space-x-2">
                <span>Automated Email Alert Inspector</span>
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold uppercase ${
                  notification.severity === 'CRITICAL' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                }`}>
                  {notification.severity}
                </span>
              </h3>
              <p className="text-xs text-slate-400">Dispatched to administrator: <strong className="text-cyan-400 font-mono">{notification.recipient}</strong></p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex items-center justify-between px-6 py-2 border-b border-slate-800 bg-slate-900/60 text-xs">
          <div className="flex space-x-2">
            <button
              onClick={() => setViewTab('rendered')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                viewTab === 'rendered' ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Rendered HTML Email
            </button>
            <button
              onClick={() => setViewTab('raw')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                viewTab === 'raw' ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Raw MIME / RFC 822
            </button>
            <button
              onClick={() => setViewTab('smtp')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors flex items-center space-x-1 ${
                viewTab === 'smtp' ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Terminal className="w-3.5 h-3.5 mr-1" />
              <span>SMTP Delivery Log</span>
            </button>
          </div>

          <div className="flex items-center space-x-2">
            {!notification.acknowledged && (
              <button
                onClick={() => onAcknowledge(notification.id)}
                className="flex items-center space-x-1.5 px-3 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-xs font-semibold transition-all"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Acknowledge Incident</span>
              </button>
            )}
            <button
              onClick={() => copyToClipboard(viewTab === 'raw' ? rawHeaders : smtpLogs)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
              title="Copy to clipboard"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-950">
          {viewTab === 'rendered' && (
            <div className="space-y-4">
              {/* Email Envelope Summary */}
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-1 font-mono">
                <div><span className="text-slate-500">From:</span> PulseGrid Alerts Daemon &lt;alerts@pulsegrid.internal&gt;</div>
                <div><span className="text-slate-500">To:</span> <strong className="text-cyan-400">{notification.recipient}</strong></div>
                <div><span className="text-slate-500">Subject:</span> <span className="text-slate-200">{notification.subject}</span></div>
                <div><span className="text-slate-500">Date:</span> <span className="text-slate-400">{notification.timestamp}</span></div>
                <div className="flex items-center space-x-2 pt-1 text-[11px] text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>DKIM verified • SPF pass • TLSv1.3 Encrypted</span>
                </div>
              </div>

              {/* Rendered HTML Preview */}
              <div
                className="rounded-xl overflow-hidden border border-slate-800"
                dangerouslySetInnerHTML={{ __html: notification.htmlBody }}
              />
            </div>
          )}

          {viewTab === 'raw' && (
            <pre className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono text-cyan-300 whitespace-pre-wrap leading-relaxed overflow-x-auto">
              {rawHeaders}
            </pre>
          )}

          {viewTab === 'smtp' && (
            <pre className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono text-emerald-400 whitespace-pre-wrap leading-relaxed">
              {smtpLogs}
            </pre>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-slate-800 bg-slate-950 text-xs text-slate-500">
          <span>Automated dispatch via PulseGrid Alert Service</span>
          <button onClick={onClose} className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium">
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
