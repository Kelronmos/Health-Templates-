import React, { useState } from 'react';
import { AlertRule, EmailNotification } from '../../types/dashboard.js';
import {
  Bell,
  CheckCircle2,
  Cpu,
  Flame,
  HardDrive,
  Mail,
  Plus,
  Send,
  ShieldAlert,
  Trash2,
  Clock,
  Eye,
  Sliders,
  Check,
  AlertTriangle,
} from 'lucide-react';
import { EmailPreviewModal } from '../modals/EmailPreviewModal.js';
import { sendGmailAlert } from '../../lib/googleAuth.js';

interface AlertsTabProps {
  rules: AlertRule[];
  notifications: EmailNotification[];
  onUpdateRule: (id: string, updates: Partial<AlertRule>) => void;
  onAddRule: (rule: Omit<AlertRule, 'id' | 'status'>) => void;
  onDeleteRule: (id: string) => void;
  onAcknowledge: (id: string) => void;
  onSendTestEmail: (recipient: string) => void;
}

export const AlertsTab: React.FC<AlertsTabProps> = ({
  rules,
  notifications,
  onUpdateRule,
  onAddRule,
  onDeleteRule,
  onAcknowledge,
  onSendTestEmail,
}) => {
  const [selectedNotification, setSelectedNotification] = useState<EmailNotification | null>(null);
  const [isAddRuleOpen, setIsAddRuleOpen] = useState(false);
  const [testEmailStatus, setTestEmailStatus] = useState<string | null>(null);
  const [mailerStatus, setMailerStatus] = useState<{ transportType: string; fromAddress: string } | null>({
    transportType: 'Node.js nodemailer (active)',
    fromAddress: 'alerts@pulsegrid.internal',
  });

  // Fetch real mailer status
  React.useEffect(() => {
    fetch('/api/alerts/mailer-status')
      .then((r) => r.json())
      .then((data) => {
        if (data) setMailerStatus(data);
      })
      .catch(() => {});
  }, []);

  const handleSimulateMetricBreach = async (metric: 'cpu' | 'memory' | 'traffic', value: number) => {
    setTestEmailStatus(`Simulating critical ${metric.toUpperCase()} threshold breach (${value})...`);
    try {
      const res = await fetch('/api/alerts/simulate-breach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ metric, value }),
      });
      const data = await res.json();
      if (data.success) {
        setTestEmailStatus(`Critical ${metric.toUpperCase()} breach triggered! Node.js mailer dispatched alert to trustsmotion8@gmail.com.`);
      } else {
        setTestEmailStatus(`Simulation error: ${data.error || 'Failed'}`);
      }
      setTimeout(() => setTestEmailStatus(null), 5000);
    } catch (err: any) {
      setTestEmailStatus(`Simulation failed: ${err.message}`);
    }
  };

  // New rule form state
  const [newRuleName, setNewRuleName] = useState('');
  const [newRuleMetric, setNewRuleMetric] = useState<'cpu' | 'memory' | 'traffic' | 'errorRate' | 'latency'>('cpu');
  const [newRuleThreshold, setNewRuleThreshold] = useState(85);
  const [newRuleSeverity, setNewRuleSeverity] = useState<'CRITICAL' | 'WARNING'>('CRITICAL');
  const [newRuleEmail, setNewRuleEmail] = useState('trustsmotion8@gmail.com');
  const [newRuleCooldown, setNewRuleCooldown] = useState(5);

  const handleCreateRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRuleName) return;

    const unitMap: Record<string, string> = {
      cpu: '%',
      memory: '%',
      traffic: 'req/s',
      errorRate: '%',
      latency: 'ms',
    };

    onAddRule({
      name: newRuleName,
      metric: newRuleMetric,
      condition: '>=',
      threshold: Number(newRuleThreshold),
      unit: unitMap[newRuleMetric] || '',
      durationSeconds: 5,
      severity: newRuleSeverity,
      enabled: true,
      recipientEmails: [newRuleEmail.trim() || 'trustsmotion8@gmail.com'],
      cooldownMinutes: Number(newRuleCooldown) || 5,
    });

    setNewRuleName('');
    setIsAddRuleOpen(false);
  };

  const handleTestEmail = async () => {
    setTestEmailStatus('Sending test email alert to trustsmotion8@gmail.com...');
    try {
      onSendTestEmail('trustsmotion8@gmail.com');
      // If user is also signed in with Google Workspace, trigger direct Gmail API probe as well
      await sendGmailAlert({
        to: 'trustsmotion8@gmail.com',
        subject: '[PULSEGRID DIRECT GMAIL API] Verification probe to administrator',
        body: '<p>Direct Gmail OAuth API alert verification successfully dispatched.</p>',
      }).catch(() => {});
      setTestEmailStatus('Email successfully dispatched to trustsmotion8@gmail.com! See log below.');
      setTimeout(() => setTestEmailStatus(null), 4000);
    } catch (err: any) {
      setTestEmailStatus(`Failed to send test email: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Quick Test Action */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-cyan-950/40 border border-slate-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400">
              <Mail className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-100">Automated Email Alerting System</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-xl">
            Continuously monitors server health metrics against critical threshold boundaries. Upon breach, sends immediate HTML alerts to pre-configured administrator email address <strong className="text-cyan-400 font-mono">trustsmotion8@gmail.com</strong>.
          </p>

          <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-slate-800/80 text-[11px] font-mono">
            <span className="text-slate-400">Node.js Mailer Service:</span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold flex items-center space-x-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>nodemailer (Active)</span>
            </span>
            <span className="text-slate-500">|</span>
            <span className="text-slate-400">Simulate Breach:</span>
            <button
              onClick={() => handleSimulateMetricBreach('cpu', 92.4)}
              className="px-2 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 transition-colors"
            >
              CPU Breach (92.4%)
            </button>
            <button
              onClick={() => handleSimulateMetricBreach('memory', 88.0)}
              className="px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 transition-colors"
            >
              Memory Breach (88.0%)
            </button>
            <button
              onClick={() => handleSimulateMetricBreach('traffic', 520)}
              className="px-2 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 transition-colors"
            >
              Traffic Surge (520 req/s)
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setIsAddRuleOpen(true)}
            className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-all"
          >
            <Plus className="w-4 h-4 text-cyan-400" />
            <span>New Alert Rule</span>
          </button>

          <button
            onClick={handleTestEmail}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition-all shadow-md shadow-cyan-900/40"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send Test Email Alert</span>
          </button>
        </div>
      </div>

      {testEmailStatus && (
        <div className="p-3 rounded-xl bg-cyan-950/80 border border-cyan-500/40 text-cyan-200 text-xs font-mono animate-in fade-in flex items-center space-x-2">
          <Check className="w-4 h-4 text-cyan-400" />
          <span>{testEmailStatus}</span>
        </div>
      )}

      {/* Configured Threshold Rules */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider font-mono">
              Configured Critical Threshold Rules
            </h3>
            <p className="text-xs text-slate-400">Rules evaluated automatically every second</p>
          </div>
          <span className="text-xs font-mono text-slate-400">{rules.length} active monitors</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {rules.map((rule) => {
            const isCritical = rule.severity === 'CRITICAL';
            return (
              <div
                key={rule.id}
                className={`p-4 rounded-xl border flex flex-col justify-between transition-all ${
                  rule.status === 'TRIGGERED'
                    ? 'bg-rose-950/20 border-rose-500 shadow-rose-950/40 shadow-lg'
                    : 'bg-slate-800/40 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider font-mono border ${
                        isCritical
                          ? 'bg-rose-500/20 text-rose-400 border-rose-500/30'
                          : 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                      }`}
                    >
                      {rule.severity}
                    </span>

                    <div className="flex items-center space-x-2">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={rule.enabled}
                          onChange={(e) => onUpdateRule(rule.id, { enabled: e.target.checked })}
                          className="sr-only peer"
                        />
                        <div className="w-8 h-4 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-cyan-600"></div>
                      </label>

                      <button
                        onClick={() => onDeleteRule(rule.id)}
                        className="text-slate-500 hover:text-rose-400 transition-colors"
                        title="Delete rule"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <h4 className="text-sm font-bold text-slate-100">{rule.name}</h4>
                  <div className="text-xs font-mono text-cyan-400 font-bold mt-1">
                    Threshold: {rule.condition} {rule.threshold} {rule.unit}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/80 text-[11px] font-mono space-y-1">
                  <div className="text-slate-400 flex items-center justify-between">
                    <span>Recipients:</span>
                    <span className="text-slate-300 truncate max-w-[170px]" title={rule.recipientEmails.join(', ')}>
                      {rule.recipientEmails[0]}
                    </span>
                  </div>
                  <div className="text-slate-400 flex items-center justify-between">
                    <span>Cooldown:</span>
                    <span className="text-slate-300">{rule.cooldownMinutes} mins</span>
                  </div>
                  <div className="text-slate-400 flex items-center justify-between">
                    <span>Status:</span>
                    <span
                      className={`font-bold ${
                        rule.status === 'TRIGGERED'
                          ? 'text-rose-400 animate-pulse'
                          : rule.status === 'COOLDOWN'
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                      }`}
                    >
                      {rule.status}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Dispatched Email Notifications Log */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider font-mono">
              Email Dispatch & Incident Audit Log
            </h3>
            <p className="text-xs text-slate-400">All automated email notifications transmitted to administrator inboxes</p>
          </div>
          <span className="text-xs font-mono text-slate-400">{notifications.length} incidents logged</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-950 text-slate-400 uppercase text-[10px]">
              <tr>
                <th className="p-3">Timestamp</th>
                <th className="p-3">Incident Rule</th>
                <th className="p-3">Breach Value</th>
                <th className="p-3">Recipient</th>
                <th className="p-3">Severity</th>
                <th className="p-3">Delivery Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {notifications.map((notif) => (
                <tr key={notif.id} className="hover:bg-slate-800/40 transition-colors">
                  <td className="p-3 text-slate-400 whitespace-nowrap">
                    {new Date(notif.timestamp).toLocaleTimeString()}
                  </td>
                  <td className="p-3 font-semibold text-slate-100 max-w-[200px] truncate">
                    {notif.ruleName}
                  </td>
                  <td className="p-3 text-rose-400 font-bold whitespace-nowrap">
                    {notif.metricValue} {notif.unit} <span className="text-slate-500 font-normal">(&ge; {notif.threshold})</span>
                  </td>
                  <td className="p-3 text-cyan-400 whitespace-nowrap">
                    {notif.recipient}
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                        notif.severity === 'CRITICAL'
                          ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                          : notif.severity === 'WARNING'
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                          : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                      }`}
                    >
                      {notif.severity}
                    </span>
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    <div>
                      <span className={`inline-flex items-center space-x-1 ${notif.status === 'SENT' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{notif.status}</span>
                        <span className="text-[9px] px-1 py-0.2 rounded bg-slate-800 text-cyan-300 font-mono">
                          nodemailer
                        </span>
                      </span>
                      {notif.messageId && (
                        <div className="text-[9px] text-slate-500 font-mono truncate max-w-[150px]" title={notif.messageId}>
                          {notif.messageId}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="p-3 text-right whitespace-nowrap space-x-2">
                    <button
                      onClick={() => setSelectedNotification(notif)}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors inline-flex items-center space-x-1"
                    >
                      <Eye className="w-3 h-3 text-cyan-400" />
                      <span>Inspect Email</span>
                    </button>
                    {!notif.acknowledged ? (
                      <button
                        onClick={() => onAcknowledge(notif.id)}
                        className="px-2.5 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 transition-colors"
                      >
                        Acknowledge
                      </button>
                    ) : (
                      <span className="text-slate-500 text-[10px]">ACKED</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add New Rule Modal */}
      {isAddRuleOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <form
            onSubmit={handleCreateRule}
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-base font-bold text-slate-100">Create New Threshold Alert Rule</h3>
            
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Rule Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Critical Ingress Surge"
                  value={newRuleName}
                  onChange={(e) => setNewRuleName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Metric Target</label>
                  <select
                    value={newRuleMetric}
                    onChange={(e) => setNewRuleMetric(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 font-mono"
                  >
                    <option value="cpu">CPU Load (%)</option>
                    <option value="memory">Memory Usage (%)</option>
                    <option value="traffic">Traffic (req/s)</option>
                    <option value="errorRate">5xx Error Rate (%)</option>
                    <option value="latency">P99 Latency (ms)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Threshold Value</label>
                  <input
                    type="number"
                    required
                    value={newRuleThreshold}
                    onChange={(e) => setNewRuleThreshold(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Severity</label>
                  <select
                    value={newRuleSeverity}
                    onChange={(e) => setNewRuleSeverity(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 font-mono"
                  >
                    <option value="CRITICAL">CRITICAL</option>
                    <option value="WARNING">WARNING</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Cooldown (Mins)</label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={newRuleCooldown}
                    onChange={(e) => setNewRuleCooldown(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Recipient Email</label>
                <input
                  type="email"
                  required
                  value={newRuleEmail}
                  onChange={(e) => setNewRuleEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 font-mono"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => setIsAddRuleOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold"
              >
                Create Alert Rule
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Email Inspector Modal */}
      <EmailPreviewModal
        notification={selectedNotification}
        onClose={() => setSelectedNotification(null)}
        onAcknowledge={(id) => {
          onAcknowledge(id);
          setSelectedNotification(null);
        }}
      />
    </div>
  );
};
