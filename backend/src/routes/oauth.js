import { Router } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { OAuthAccessToken, OAuthAuthCode, OAuthClient, User } from '../models/index.js';
import { env } from '../config/env.js';
import { generateOpaqueToken, sha256, verifyPkceS256 } from '../services/tokenService.js';
import { logActivity } from '../services/activity.js';

const router = Router();

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// RFC 9728 — OAuth Protected Resource Metadata
router.get('/.well-known/oauth-protected-resource', (req, res) => {
  res.json({
    resource: `${env.backendUrl}/mcp`,
    authorization_servers: [env.backendUrl],
    scopes_supported: ['mcp'],
    bearer_methods_supported: ['header'],
    resource_documentation: `${env.frontendUrl}/mcp`,
  });
});

// RFC 8414 — OAuth Authorization Server Metadata
router.get('/.well-known/oauth-authorization-server', (req, res) => {
  res.json({
    issuer: env.backendUrl,
    authorization_endpoint: `${env.backendUrl}/oauth/authorize`,
    token_endpoint: `${env.backendUrl}/oauth/token`,
    registration_endpoint: `${env.backendUrl}/oauth/register`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
    scopes_supported: ['mcp'],
  });
});

// RFC 7591 — Dynamic Client Registration (used automatically by Claude.ai custom connectors)
router.post('/oauth/register', async (req, res, next) => {
  try {
    const body = req.body || {};
    const redirectUris = Array.isArray(body.redirect_uris) ? body.redirect_uris : [];

    if (redirectUris.length === 0) {
      return res.status(400).json({
        error: 'invalid_client_metadata',
        error_description: 'At least one redirect_uri is required.',
      });
    }

    const clientId = `rr_client_${crypto.randomBytes(12).toString('hex')}`;
    const authMethod = body.token_endpoint_auth_method || 'none';
    const clientSecret = authMethod === 'none' ? null : `rr_sec_${crypto.randomBytes(24).toString('hex')}`;

    const client = await OAuthClient.create({
      clientId,
      clientSecretHash: clientSecret ? sha256(clientSecret) : null,
      clientName: body.client_name || 'Claude Custom Connector',
      redirectUris,
      grantTypes: Array.isArray(body.grant_types) ? body.grant_types : ['authorization_code'],
      tokenEndpointAuthMethod: authMethod,
    });

    return res.status(201).json({
      client_id: client.clientId,
      ...(clientSecret ? { client_secret: clientSecret } : {}),
      client_name: client.clientName,
      redirect_uris: client.redirectUris,
      grant_types: client.grantTypes,
      token_endpoint_auth_method: client.tokenEndpointAuthMethod,
    });
  } catch (err) {
    next(err);
  }
});

function renderAuthorizePage({ clientId, clientName, redirectUri, state, codeChallenge, codeChallengeMethod, scope, errorMessage }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Authorize RenewalRadar MCP</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      background: #f8fafc;
      color: #0f172a;
      display: flex;
      min-height: 100vh;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      box-shadow: 0 12px 32px rgba(15, 23, 42, 0.08);
      max-width: 420px;
      width: 100%;
      padding: 32px;
    }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 18px; color: #0f172a; margin-bottom: 18px; }
    .badge { width: 34px; height: 34px; border-radius: 10px; background: #312e81; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 14px; }
    h1 { font-size: 20px; margin: 0 0 8px; }
    p { font-size: 14px; color: #475569; margin: 0 0 20px; line-height: 1.5; }
    .perms { background: #f1f5f9; border-radius: 10px; padding: 12px 14px; margin-bottom: 20px; font-size: 13px; color: #334155; }
    .perms ul { margin: 6px 0 0; padding-left: 18px; }
    .error { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; border-radius: 8px; padding: 10px 12px; font-size: 13px; margin-bottom: 16px; }
    label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; color: #1e293b; }
    input[type="email"], input[type="password"] { width: 100%; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 14px; margin-bottom: 14px; }
    input:focus { outline: 2px solid #4f46e5; border-color: #4f46e5; }
    button { width: 100%; padding: 11px 16px; border: none; border-radius: 8px; background: #312e81; color: #ffffff; font-size: 14px; font-weight: 600; cursor: pointer; }
    button:hover { background: #3730a3; }
    .foot { margin-top: 14px; font-size: 12px; color: #64748b; text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <div class="brand"><div class="badge">RR</div>RenewalRadar</div>
    <h1>Connect ${escapeHtml(clientName || 'MCP Client')}</h1>
    <p>Sign in with your RenewalRadar account to authorize MCP tool access to your contracts and reminders.</p>
    <div class="perms">
      <strong>Requested permissions:</strong>
      <ul>
        <li>Read, add, update, and delete your contracts</li>
        <li>Check upcoming renewals and spending summaries</li>
        <li>Create and view renewal reminders</li>
      </ul>
    </div>
    ${errorMessage ? `<div class="error">${escapeHtml(errorMessage)}</div>` : ''}
    <form method="POST" action="/oauth/authorize">
      <input type="hidden" name="client_id" value="${escapeHtml(clientId)}" />
      <input type="hidden" name="redirect_uri" value="${escapeHtml(redirectUri)}" />
      <input type="hidden" name="state" value="${escapeHtml(state || '')}" />
      <input type="hidden" name="code_challenge" value="${escapeHtml(codeChallenge)}" />
      <input type="hidden" name="code_challenge_method" value="${escapeHtml(codeChallengeMethod || 'S256')}" />
      <input type="hidden" name="scope" value="${escapeHtml(scope || 'mcp')}" />
      <label for="email">Email address</label>
      <input id="email" name="email" type="email" required placeholder="you@company.com" />
      <label for="password">Password</label>
      <input id="password" name="password" type="password" required placeholder="Your password" />
      <button type="submit">Authorize & Connect</button>
    </form>
    <div class="foot">Your credentials are verified directly by RenewalRadar and never shared with Claude.</div>
  </div>
</body>
</html>`;
}

// GET /oauth/authorize
router.get('/oauth/authorize', async (req, res, next) => {
  try {
    const {
      response_type,
      client_id,
      redirect_uri,
      state,
      code_challenge,
      code_challenge_method = 'S256',
      scope = 'mcp',
    } = req.query;

    if (response_type !== 'code') {
      return res.status(400).send('Unsupported response_type. Expected "code".');
    }
    if (!client_id || !redirect_uri || !code_challenge) {
      return res.status(400).send('Missing required OAuth parameters (client_id, redirect_uri, code_challenge).');
    }
    if (code_challenge_method !== 'S256') {
      return res.status(400).send('Only S256 PKCE code_challenge_method is supported.');
    }

    const client = await OAuthClient.findOne({ clientId: String(client_id) });
    if (!client || !client.redirectUris.includes(String(redirect_uri))) {
      return res.status(400).send('Invalid client_id or unregistered redirect_uri.');
    }

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(
      renderAuthorizePage({
        clientId: String(client_id),
        clientName: client.clientName,
        redirectUri: String(redirect_uri),
        state: state ? String(state) : '',
        codeChallenge: String(code_challenge),
        codeChallengeMethod: String(code_challenge_method),
        scope: String(scope),
      })
    );
  } catch (err) {
    next(err);
  }
});

// POST /oauth/authorize
router.post('/oauth/authorize', async (req, res, next) => {
  try {
    const {
      client_id,
      redirect_uri,
      state,
      code_challenge,
      code_challenge_method = 'S256',
      scope = 'mcp',
      email,
      password,
    } = req.body || {};

    const client = await OAuthClient.findOne({ clientId: String(client_id || '') });
    if (!client || !client.redirectUris.includes(String(redirect_uri || ''))) {
      return res.status(400).send('Invalid client_id or redirect_uri.');
    }

    const user = await User.findOne({ email: String(email || '').trim().toLowerCase() });
    const valid = user ? await bcrypt.compare(String(password || ''), user.passwordHash) : false;

    if (!user || !valid) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.status(401).send(
        renderAuthorizePage({
          clientId: String(client_id),
          clientName: client.clientName,
          redirectUri: String(redirect_uri),
          state: state ? String(state) : '',
          codeChallenge: String(code_challenge),
          codeChallengeMethod: String(code_challenge_method),
          scope: String(scope),
          errorMessage: 'Invalid email or password. Please try again.',
        })
      );
    }

    const rawCode = generateOpaqueToken('rr_code_');
    await OAuthAuthCode.create({
      codeHash: sha256(rawCode),
      clientId: client.clientId,
      userId: user._id,
      redirectUri: String(redirect_uri),
      codeChallenge: String(code_challenge),
      codeChallengeMethod: String(code_challenge_method),
      scope: String(scope),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    const redirectUrl = new URL(String(redirect_uri));
    redirectUrl.searchParams.set('code', rawCode);
    if (state) redirectUrl.searchParams.set('state', String(state));

    return res.redirect(302, redirectUrl.toString());
  } catch (err) {
    next(err);
  }
});

// POST /oauth/token
router.post('/oauth/token', async (req, res, next) => {
  try {
    const { grant_type, code, redirect_uri, client_id, code_verifier } = req.body || {};

    if (grant_type !== 'authorization_code') {
      return res.status(400).json({ error: 'unsupported_grant_type' });
    }
    if (!code || !redirect_uri || !client_id || !code_verifier) {
      return res.status(400).json({
        error: 'invalid_request',
        error_description: 'code, redirect_uri, client_id, and code_verifier are required.',
      });
    }

    const authCode = await OAuthAuthCode.findOne({ codeHash: sha256(code) });

    if (
      !authCode ||
      authCode.usedAt ||
      authCode.expiresAt < new Date() ||
      authCode.clientId !== String(client_id) ||
      authCode.redirectUri !== String(redirect_uri)
    ) {
      return res.status(400).json({
        error: 'invalid_grant',
        error_description: 'Authorization code is invalid or expired.',
      });
    }

    if (!verifyPkceS256(String(code_verifier), authCode.codeChallenge)) {
      return res.status(400).json({
        error: 'invalid_grant',
        error_description: 'PKCE verification failed.',
      });
    }

    authCode.usedAt = new Date();
    await authCode.save();

    const accessToken = generateOpaqueToken('rr_oat_');
    const expiresIn = 60 * 60 * 24 * 30;
    await OAuthAccessToken.create({
      tokenHash: sha256(accessToken),
      clientId: authCode.clientId,
      userId: authCode.userId,
      scope: authCode.scope,
      expiresAt: new Date(Date.now() + expiresIn * 1000),
    });

    await logActivity({
      userId: authCode.userId,
      action: 'MCP_OAUTH_CONNECTED',
      description: 'Authorized an MCP client via OAuth 2.1.',
      source: 'MCP',
    });

    return res.json({
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: expiresIn,
      scope: authCode.scope,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
