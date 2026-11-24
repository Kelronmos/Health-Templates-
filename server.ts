import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { alertsEngine } from './src/server/alertsEngine.js';
import { historicalDb } from './src/server/historicalDb.js';
import { rbac } from './src/server/rbac.js';
import { redis } from './src/server/redisStore.js';
import { telemetry } from './src/server/telemetry.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const isProduction = process.env.NODE_ENV === 'production';

  app.use(express.json());

  // --- Telemetry Endpoints ---
  app.get('/api/telemetry/live', (req, res) => {
    const data = telemetry.getLiveSnapshot();
    const redisStats = redis.getStats();
    const chaos = telemetry.getChaosStatus();
    res.json({ ...data, redis: redisStats, chaos });
  });

  // Server-Sent Events (SSE) stream for real-time live updates
  app.get('/api/telemetry/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const unsubscribe = telemetry.subscribe((data) => {
      const redisStats = redis.getStats();
      const chaos = telemetry.getChaosStatus();
      const payload = { ...data, redis: redisStats, chaos };
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    });

    req.on('close', () => {
      unsubscribe();
      res.end();
    });
  });

  // Historical time-series query endpoint
  app.get('/api/telemetry/history', (req, res) => {
    const metric = String(req.query.metric || 'cpu');
    const server = String(req.query.server || 'us-east-prod-1');
    const timeRange = (req.query.timeRange as any) || '1h';
    const useCache = req.query.useCache !== 'false';
    const useOptimization = req.query.useOptimization !== 'false';

    const result = historicalDb.queryHistory({
      metric,
      server,
      timeRange,
      useCache,
      useOptimization,
    });

    res.json(result);
  });

  // --- Alerts & Automated Email Endpoints ---
  app.get('/api/alerts/rules', (req, res) => {
    res.json(alertsEngine.getRules());
  });

  app.post('/api/alerts/rules', (req, res) => {
    const { name, metric, condition, threshold, unit, durationSeconds, severity, enabled, recipientEmails, cooldownMinutes } = req.body;
    const rule = alertsEngine.addRule({
      name,
      metric,
      condition,
      threshold: Number(threshold),
      unit,
      durationSeconds: Number(durationSeconds) || 5,
      severity,
      enabled: enabled ?? true,
      recipientEmails: Array.isArray(recipientEmails) && recipientEmails.length > 0 ? recipientEmails : ['trustsmotion8@gmail.com'],
      cooldownMinutes: Number(cooldownMinutes) || 5,
    });
    res.json(rule);
  });

  app.put('/api/alerts/rules/:id', (req, res) => {
    const rule = alertsEngine.updateRule(req.params.id, req.body);
    if (!rule) return res.status(404).json({ error: 'Rule not found' });
    res.json(rule);
  });

  app.delete('/api/alerts/rules/:id', (req, res) => {
    const ok = alertsEngine.deleteRule(req.params.id);
    res.json({ success: ok });
  });

  app.get('/api/alerts/notifications', (req, res) => {
    res.json(alertsEngine.getNotifications());
  });

  app.post('/api/alerts/acknowledge/:id', (req, res) => {
    const ok = alertsEngine.acknowledgeNotification(req.params.id);
    res.json({ success: ok });
  });

  app.post('/api/alerts/test-email', (req, res) => {
    const recipient = req.body.recipient || 'trustsmotion8@gmail.com';
    const notif = alertsEngine.sendTestEmail(recipient);
    res.json({ success: true, notification: notif });
  });

  app.get('/api/alerts/mailer-status', (req, res) => {
    res.json(alertsEngine.getMailerStatus());
  });

  app.post('/api/alerts/simulate-breach', (req, res) => {
    const { metric = 'cpu', value, server = 'us-east-prod-1' } = req.body;
    let breachedVal = Number(value);
    if (!breachedVal) {
      if (metric === 'cpu') breachedVal = 92.4;
      else if (metric === 'memory') breachedVal = 87.5;
      else if (metric === 'traffic') breachedVal = 520;
      else breachedVal = 99;
    }

    const rules = alertsEngine.getRules().filter((r) => r.metric === metric && r.enabled);
    if (rules.length === 0) {
      return res.status(404).json({ error: `No active rules found for metric: ${metric}` });
    }

    const rule = rules[0];
    alertsEngine.dispatchEmailAlert(rule, breachedVal, server);
    res.json({
      success: true,
      message: `Breach triggered for ${rule.name} with value ${breachedVal} ${rule.unit}`,
      rule,
      breachedValue: breachedVal,
    });
  });

  // --- Role-Based Access Control (RBAC) ---
  app.get('/api/rbac/users', (req, res) => {
    res.json(rbac.getUsers());
  });

  app.post('/api/rbac/users', (req, res) => {
    const { name, email, role, department, avatar } = req.body;
    const user = rbac.addUser({
      name,
      email,
      role: role || 'VIEWER',
      department: department || 'Engineering',
      avatar: avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=128&auto=format&fit=crop&q=80',
      status: 'ACTIVE',
    });
    res.json(user);
  });

  app.put('/api/rbac/users/:id/role', (req, res) => {
    const actorId = String(req.headers['x-user-id'] || 'usr_001');
    const actor = rbac.getUserById(actorId) || rbac.getUsers()[0];
    const { role } = req.body;
    const ok = rbac.updateUserRole(req.params.id, role, actor);
    if (!ok) {
      return res.status(403).json({ error: 'Forbidden: Insufficient permissions to manage roles' });
    }
    res.json({ success: true });
  });

  app.put('/api/rbac/users/:id/status', (req, res) => {
    const actorId = String(req.headers['x-user-id'] || 'usr_001');
    const actor = rbac.getUserById(actorId) || rbac.getUsers()[0];
    const ok = rbac.toggleUserStatus(req.params.id, actor);
    if (!ok) {
      return res.status(403).json({ error: 'Forbidden: Insufficient permissions to modify user status' });
    }
    res.json({ success: true });
  });

  app.get('/api/rbac/audit', (req, res) => {
    res.json(rbac.getAuditLogs());
  });

  // --- Redis Console & Memory Store ---
  app.post('/api/redis/command', (req, res) => {
    const { command } = req.body;
    if (!command || typeof command !== 'string') {
      return res.status(400).json({ error: 'Missing command string' });
    }
    const result = redis.executeRawCommand(command);
    res.json(result);
  });

  app.get('/api/redis/stats', (req, res) => {
    res.json(redis.getStats());
  });

  // --- Database Optimization & Benchmarks ---
  app.get('/api/database/benchmark', (req, res) => {
    const metric = String(req.query.metric || 'cpu');
    const server = String(req.query.server || 'us-east-prod-1');
    const benchmark = historicalDb.runOptimizationBenchmark(metric, server);
    res.json(benchmark);
  });

  // --- Google Gemini: Joe and Alita Mode ---
  app.post('/api/gemini/analyze', async (req, res) => {
    const { mode, userPrompt, caseRecord } = req.body;
    const { runGeminiAnalysis } = await import('./src/server/geminiService.js');
    const snapshot = telemetry.getLiveSnapshot();
    const result = await runGeminiAnalysis({
      mode: mode || 'dual',
      userPrompt,
      telemetrySnapshot: snapshot.metrics,
      caseRecord,
    });
    res.json(result);
  });

  // --- SWI No-Shortcut Execution Gate Tests ---
  app.get('/api/swi/run-shortcut-attacks', async (req, res) => {
    const { runAllShortcutAttacks } = await import('./src/server/swiExecutionGate.js');
    const results = runAllShortcutAttacks();
    res.json({
      status: 'IMPLEMENTED_AND_TESTED',
      timestamp: new Date().toISOString(),
      results,
    });
  });

  // --- Chaos Monkey / Stress Simulator ---
  app.post('/api/chaos/inject', (req, res) => {
    const { type, durationSec } = req.body;
    telemetry.injectChaos(type, Number(durationSec) || 20);

    const actorId = String(req.headers['x-user-id'] || 'usr_001');
    const actor = rbac.getUserById(actorId) || rbac.getUsers()[0];
    rbac.logAudit({
      userId: actor.id,
      userName: actor.name,
      userRole: actor.role,
      action: `CHAOS_INJECT_${type.toUpperCase()}`,
      resource: 'cluster:stress_simulator',
      status: 'SUCCESS',
      details: { durationSec: Number(durationSec) || 20 },
      ipAddress: '127.0.0.1',
    });

    res.json({ success: true, chaos: telemetry.getChaosStatus() });
  });

  // Health check
  app.get('/api/server/health', (req, res) => {
    res.json({
      status: 'OK',
      timestamp: new Date().toISOString(),
      version: 'PulseGrid-v3.0.0',
    });
  });

  // Mount Vite dev middleware or serve production build
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[PulseGrid Server] Running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[PulseGrid Server] Fatal startup error:', err);
  process.exit(1);
});
