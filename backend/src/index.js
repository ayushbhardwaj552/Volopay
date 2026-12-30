import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { connectDB, disconnectDB, isDbConnected } from './config/db.js';
import { apiLimiter, mcpLimiter } from './middleware/rateLimit.js';
import { requireMcpAuth } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { startReminderScheduler } from './services/reminderScheduler.js';
import { handleMcpRequest } from './mcp/server.js';

import authRoutes from './routes/auth.js';
import contractRoutes from './routes/contracts.js';
import reminderRoutes from './routes/reminders.js';
import dashboardRoutes from './routes/dashboard.js';
import analyticsRoutes from './routes/analytics.js';
import notificationRoutes from './routes/notifications.js';
import mcpTokenRoutes from './routes/mcpTokens.js';
import oauthRoutes from './routes/oauth.js';

const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (env.allowedOrigins.includes(origin) || origin.endsWith('.vercel.app')) {
        return callback(null, true);
      }
      if (!env.isProduction) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'Mcp-Session-Id', 'Last-Event-ID'],
    exposedHeaders: ['Mcp-Session-Id', 'WWW-Authenticate'],
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', async (req, res) => {
  const connected = isDbConnected();
  return res.status(connected ? 200 : 503).json({
    status: connected ? 'ok' : 'degraded',
    service: 'RenewalRadar API & MCP Server',
    database: connected ? 'connected (MongoDB Atlas)' : 'disconnected',
    mcpEndpoint: `${env.backendUrl}/mcp`,
    timestamp: new Date().toISOString(),
  });
});

// OAuth 2.1 Discovery & Authorization routes
app.use('/', oauthRoutes);

// Remote MCP Streamable HTTP endpoint (protected by Bearer token OR OAuth 2.1)
app.all('/mcp', mcpLimiter, requireMcpAuth, handleMcpRequest);

// REST API routes
app.use('/api', apiLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/contracts', contractRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/mcp', mcpTokenRoutes);

// Root info
app.get('/', (req, res) => {
  res.json({
    name: 'RenewalRadar API',
    tagline: 'Never miss a renewal. Never waste money.',
    database: 'MongoDB Atlas (Mongoose)',
    mcp: `${env.backendUrl}/mcp`,
    health: `${env.backendUrl}/health`,
    oauthMetadata: `${env.backendUrl}/.well-known/oauth-protected-resource`,
  });
});

app.use(notFoundHandler);
app.use(errorHandler);

async function startServer() {
  try {
    if (env.mongodbUri) {
      await connectDB();
      startReminderScheduler();
    } else {
      console.warn('[WARN] MONGODB_URI not set. Connect MongoDB Atlas before using database endpoints.');
    }
  } catch (err) {
    console.error('[Startup] MongoDB connection failed:', err.message);
  }

  const server = app.listen(env.port, () => {
    console.log(`RenewalRadar backend running on http://localhost:${env.port}`);
    console.log(`MCP Streamable HTTP endpoint: ${env.backendUrl}/mcp`);
  });

  process.on('SIGTERM', () => {
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  });
}

startServer();

export default app;
