import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const API_BASE = process.env.MCP_API_BASE_URL || 'http://localhost:5000';
const AGENT_API_KEY = process.env.MCP_AGENT_API_KEY || '';

async function callAgentApi(path: string, method = 'GET', body?: unknown) {
  if (!AGENT_API_KEY) {
    throw new Error('MCP_AGENT_API_KEY is not set. Authentication required.');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': AGENT_API_KEY,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(`API ${res.status}: ${JSON.stringify(data)}`);
  }
  return data;
}

const server = new McpServer({
  name: 'nike-ecommerce-admin-mcp',
  version: '1.0.0',
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mcpServer = server as any;

mcpServer.tool('get_catalog', 'Get the full Nike D2C product catalog in JSON', {}, async () => {
  const data = await callAgentApi('/api/agent/catalog');
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
});

mcpServer.tool('get_inventory', 'Get current inventory levels and low-stock alerts', {}, async () => {
  const data = await callAgentApi('/api/agent/inventory');
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
});

mcpServer.tool('get_sales', 'Get sales orders and revenue summary', {}, async () => {
  const data = await callAgentApi('/api/agent/sales');
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
});

mcpServer.tool(
  'create_product',
  'Create a new product in the inventory database (requires AGENT_ADMIN or AGENT_MANAGER)',
  {
    sku: z.string(),
    name: z.string(),
    category: z.string(),
    price: z.number(),
    cost: z.number(),
    stock: z.number().default(0),
    reorderLevel: z.number().default(15),
  },
  async (args: any) => {
    const data = await callAgentApi('/api/agent/products', 'POST', args);
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
  }
);

mcpServer.tool(
  'update_inventory',
  'Update stock or price for a product by SKU (requires AGENT_ADMIN or AGENT_MANAGER)',
  {
    sku: z.string(),
    stock: z.number().optional(),
    price: z.number().optional(),
  },
  async ({ sku, stock, price }: { sku: string; stock?: number; price?: number }) => {
    const data = await callAgentApi(`/api/agent/inventory/${sku}`, 'PATCH', { stock, price });
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
  }
);

mcpServer.tool(
  'delete_product',
  'Delete a product by SKU (requires AGENT_ADMIN)',
  { sku: z.string() },
  async ({ sku }: { sku: string }) => {
    const data = await callAgentApi(`/api/agent/products/${sku}`, 'DELETE');
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Nike E-Commerce Admin MCP Server running on stdio');
}

main().catch((err) => {
  console.error('MCP Server error:', err);
  process.exit(1);
});
