import { McpApiToken, OAuthAccessToken, User } from '../models/index.js';
import { isValidObjectId } from '../config/db.js';
import { sha256, verifyJwt } from '../services/tokenService.js';
import { env } from '../config/env.js';

/**
 * Authenticates standard REST API requests via JWT in Authorization header.
 */
export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }

    const payload = verifyJwt(token);
    if (!isValidObjectId(payload.sub)) {
      return res.status(401).json({ error: 'Invalid session token.' });
    }

    const user = await User.findById(payload.sub).select('name email plan createdAt');
    if (!user) {
      return res.status(401).json({ error: 'User account not found.' });
    }

    req.user = user.toJSON();
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token.' });
  }
}

/**
 * Resolves an MCP caller from either:
 *  1) A static personal MCP API token (rr_mcp_...) stored hashed in McpApiToken
 *  2) An OAuth 2.1 access token (rr_oat_...) stored hashed in OAuthAccessToken
 */
export async function resolveMcpUser(bearerToken) {
  if (!bearerToken) return null;
  const tokenHash = sha256(bearerToken);

  // Check static MCP API tokens first
  const apiToken = await McpApiToken.findOne({ tokenHash, revokedAt: null }).populate(
    'userId',
    'name email plan'
  );

  if (apiToken && apiToken.userId) {
    McpApiToken.updateOne({ _id: apiToken._id }, { $set: { lastUsedAt: new Date() } }).catch(() => {});
    return {
      user: apiToken.userId.toJSON(),
      authType: 'api_token',
      tokenId: apiToken._id.toString(),
    };
  }

  // Check OAuth 2.1 access tokens
  const oauthToken = await OAuthAccessToken.findOne({
    tokenHash,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  }).populate('userId', 'name email plan');

  if (oauthToken && oauthToken.userId) {
    return {
      user: oauthToken.userId.toJSON(),
      authType: 'oauth',
      tokenId: oauthToken._id.toString(),
    };
  }

  return null;
}

/**
 * Express middleware protecting the /mcp endpoint.
 */
export async function requireMcpAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      res.setHeader(
        'WWW-Authenticate',
        `Bearer realm="RenewalRadar MCP", resource_metadata="${env.backendUrl}/.well-known/oauth-protected-resource"`
      );
      return res.status(401).json({
        error: 'unauthorized',
        error_description: 'Missing Bearer token. Provide a RenewalRadar MCP API token or authenticate via OAuth 2.1.',
      });
    }

    const resolved = await resolveMcpUser(token);
    if (!resolved) {
      res.setHeader(
        'WWW-Authenticate',
        `Bearer realm="RenewalRadar MCP", error="invalid_token", resource_metadata="${env.backendUrl}/.well-known/oauth-protected-resource"`
      );
      return res.status(401).json({
        error: 'invalid_token',
        error_description: 'The provided MCP token is invalid, revoked, or expired.',
      });
    }

    req.mcpAuth = resolved;
    req.user = resolved.user;
    next();
  } catch (err) {
    next(err);
  }
}
