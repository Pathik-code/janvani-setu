import express from 'express';
import dns from 'node:dns';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// Prevent intermittent IPv6/DNS "fetch failed" errors in Node 22 inside Docker
dns.setDefaultResultOrder('ipv4first');
import type { AIRequestPayload } from '../src/types.ts';
import { getProviderStatus, handleAIRequest } from './aiAdapter.ts';
import {
  getTwilioStatus,
  sendTwilioNotification,
  type NotifyRequest,
} from './twilioService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, '../.env');
const distDir = path.resolve(__dirname, '../dist');

// Load .env if present (app still boots cleanly in Demo Mode with NO .env file)
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile(envPath);
  } catch {
    // ignore malformed or missing .env
  }
}

const app = express();
app.use(express.json({ limit: '12mb' }));

// Allow mobile app (Expo Go / LAN / tunnel) to call /api/ai and /api/notify
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

// Status endpoint (never exposes secrets)
app.get('/api/ai/status', (_req, res) => {
  res.json({
    ...getProviderStatus(),
    twilio: getTwilioStatus(),
  });
});

// Single backend AI endpoint
app.post('/api/ai', async (req, res) => {
  try {
    const payload = req.body as AIRequestPayload;
    if (!payload || !payload.action) {
      res.status(400).json({ ok: false, message: 'Missing action in /api/ai request' });
      return;
    }
    const result = await handleAIRequest(payload);
    res.json(result);
  } catch (err) {
    res.status(500).json({
      ok: false,
      mode: 'live',
      providerUsed: 'none',
      modelUsed: 'none',
      message: err instanceof Error ? err.message : 'Unexpected server error',
    });
  }
});

// Twilio messaging endpoint (SMS, WhatsApp, JanVani Saathi alert) with safe mock fallback
app.post('/api/notify', async (req, res) => {
  try {
    const payload = req.body as NotifyRequest;
    if (!payload || !payload.channel || !payload.body) {
      res.status(400).json({ ok: false, mode: 'mock', message: 'Missing channel or body' });
      return;
    }
    const result = await sendTwilioNotification(payload);
    res.json(result);
  } catch (err) {
    res.status(500).json({
      ok: false,
      mode: 'mock',
      message: err instanceof Error ? err.message : 'Notification error',
    });
  }
});

// Serve built Vite frontend in production / Docker
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = Number(process.env.PORT || 3000);
app.listen(PORT, '0.0.0.0', () => {
  const status = getProviderStatus();
  const twilio = getTwilioStatus();
  console.log(
    `JanVani Setu server running on http://0.0.0.0:${PORT} | Active AI: ${status.defaultProvider} | Twilio SMS: ${twilio.smsConfigured ? 'LIVE' : 'MOCK'}`
  );
});
