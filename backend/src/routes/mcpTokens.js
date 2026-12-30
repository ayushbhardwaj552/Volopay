import { Router } from 'express';
import { Activity, McpApiToken, OAuthAccessToken } from '../models/index.js';
import { isValidObjectId } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { generateOpaqueToken, sha256 } from '../services/tokenService.js';
import { logActivity } from '../services/activity.js';
import { env } from '../config/env.js';
import { MCP_TOOL_CATALOG } from '../mcp/tools.js';

const router = Router();
router.use(requireAuth);

router.get('/status', async (req, res, next) => {
  try {
    const [tokens, oauthConnections, mcpActivityCount] = await Promise.all([
      McpApiToken.find({ userId: req.user.id, revokedAt: null })
        .select('name tokenPrefix lastUsedAt createdAt')
        .sort({ createdAt: -1 }),
      OAuthAccessToken.countDocuments({
        userId: req.user.id,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      }),
      Activity.countDocuments({ userId: req.user.id, source: 'MCP' }),
    ]);

    return res.json({
      status: 'online',
      transport: 'Streamable HTTP',
      mcpUrl: `${env.backendUrl}/mcp`,
      oauthDiscoveryUrl: `${env.backendUrl}/.well-known/oauth-protected-resource`,
      oauthServerUrl: `${env.backendUrl}/.well-known/oauth-authorization-server`,
      tools: MCP_TOOL_CATALOG,
      tokens: tokens.map((t) => t.toJSON()),
      activeOAuthConnections: oauthConnections,
      mcpToolCallsLogged: mcpActivityCount,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/tokens', async (req, res, next) => {
  try {
    const name =
      typeof req.body?.name === 'string' && req.body.name.trim()
        ? req.body.name.trim().slice(0, 80)
        : 'Claude MCP Token';
    const revokePrevious = Boolean(req.body?.revokePrevious);

    if (revokePrevious) {
      await McpApiToken.updateMany(
        { userId: req.user.id, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }

    const rawToken = generateOpaqueToken('rr_mcp_');
    const tokenDoc = await McpApiToken.create({
      userId: req.user.id,
      name,
      tokenHash: sha256(rawToken),
      tokenPrefix: rawToken.slice(0, 14),
    });

    await logActivity({
      userId: req.user.id,
      action: revokePrevious ? 'MCP_TOKEN_REGENERATED' : 'MCP_TOKEN_CREATED',
      description: revokePrevious
        ? `Regenerated MCP access token "${name}" (previous tokens revoked).`
        : `Created new MCP access token "${name}".`,
      source: 'WEB',
    });

    return res.status(201).json({
      token: rawToken,
      record: tokenDoc.toJSON(),
      message: 'Copy this token now. For security reasons, it will not be shown again.',
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/tokens/:id', async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid token ID.' });
    }

    const existing = await McpApiToken.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
      { new: true }
    );
    if (!existing) {
      return res.status(404).json({ error: 'Token not found or already revoked.' });
    }

    await logActivity({
      userId: req.user.id,
      action: 'MCP_TOKEN_REVOKED',
      description: `Revoked MCP access token "${existing.name}".`,
      source: 'WEB',
    });

    return res.json({ success: true, id: existing._id.toString() });
  } catch (err) {
    next(err);
  }
});

router.post('/revoke-oauth', async (req, res, next) => {
  try {
    const result = await OAuthAccessToken.updateMany(
      { userId: req.user.id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );

    await logActivity({
      userId: req.user.id,
      action: 'MCP_OAUTH_REVOKED',
      description: `Revoked ${result.modifiedCount} active OAuth MCP session(s).`,
      source: 'WEB',
    });

    return res.json({ success: true, revokedCount: result.modifiedCount });
  } catch (err) {
    next(err);
  }
});

export default router;
