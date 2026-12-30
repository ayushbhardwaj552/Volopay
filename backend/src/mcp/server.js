import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { registerRenewalRadarTools } from './tools.js';

/**
 * Creates a fresh stateless MCP server scoped strictly to the authenticated user.
 */
export function createUserMcpServer(user) {
  const server = new McpServer({
    name: 'RenewalRadar',
    version: '1.0.0',
  });

  registerRenewalRadarTools(server, user);
  return server;
}

/**
 * Express handler for the remote MCP Streamable HTTP endpoint (/mcp).
 * Uses stateless mode so it scales cleanly on Render/cloud hosting without
 * losing sessions on restarts or multi-instance routing.
 */
export async function handleMcpRequest(req, res) {
  // Streamable HTTP stateless mode handles POST JSON-RPC requests;
  // GET/DELETE return 405 gracefully when no SSE session is maintained.
  if (req.method === 'GET' || req.method === 'DELETE') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'Method not allowed in stateless Streamable HTTP mode. Use POST for MCP JSON-RPC requests.',
      },
      id: null,
    });
  }

  let server;
  let transport;

  try {
    server = createUserMcpServer(req.user);
    transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    res.on('close', () => {
      transport.close().catch(() => {});
      server.close().catch(() => {});
    });

    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error('[MCP] Error handling request:', err);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: { code: -32603, message: 'Internal MCP server error' },
        id: null,
      });
    }
  }
}
