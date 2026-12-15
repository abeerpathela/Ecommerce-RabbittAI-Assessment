import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import { requireAgentAuth, requireAgentRole, AuthRequest, logAudit } from '../middleware/auth';

const router = Router();
const AGENT_JWT_SECRET = process.env.AGENT_JWT_SECRET || 'dev-agent-jwt-secret';

function computeStatus(stock: number, reorderLevel: number): string {
  if (stock <= 0) return 'OUT_OF_STOCK';
  if (stock <= reorderLevel) return 'LOW_STOCK';
  return 'ACTIVE';
}

// Agent Discovery Manifest (for external AI agents like Claude)
router.get('/manifest', (_req, res) => {
  res.json({
    service: 'Nike D2C Agentic E-Commerce Admin API',
    version: '1.0.0',
    auth: {
      methods: ['x-api-key header', 'POST /api/agent/auth/login -> Bearer JWT'],
      roles: ['AGENT_ADMIN', 'AGENT_MANAGER', 'AGENT_READONLY'],
    },
    endpoints: [
      { method: 'POST', path: '/api/agent/auth/login', description: 'Exchange apiKey for Agent JWT' },
      { method: 'GET', path: '/api/agent/catalog', description: 'Get full product catalog in JSON' },
      { method: 'GET', path: '/api/agent/inventory', description: 'Get inventory levels & low-stock alerts' },
      { method: 'GET', path: '/api/agent/sales', description: 'Get sales records & revenue summary' },
      { method: 'POST', path: '/api/agent/products', description: 'Create product (AGENT_ADMIN, AGENT_MANAGER)' },
      { method: 'PATCH', path: '/api/agent/inventory/:sku', description: 'Update stock/price (AGENT_ADMIN, AGENT_MANAGER)' },
      { method: 'DELETE', path: '/api/agent/products/:sku', description: 'Delete product (AGENT_ADMIN only)' },
    ],
  });
});

// Agent Login (exchange API key for JWT)
router.post('/auth/login', async (req, res) => {
  const { apiKey } = req.body;
  if (!apiKey) {
    return res.status(400).json({ error: 'apiKey is required' });
  }

  const agent = await prisma.agent.findUnique({ where: { apiKey } });
  if (!agent || !agent.isActive) {
    return res.status(401).json({ error: 'Invalid or inactive agent API key' });
  }

  await prisma.agent.update({
    where: { id: agent.id },
    data: { lastUsedAt: new Date() },
  });

  const token = jwt.sign(
    { id: agent.id, name: agent.name, role: agent.role },
    AGENT_JWT_SECRET,
    { expiresIn: '12h' }
  );

  await logAudit('AGENT', agent.id, 'AGENT_LOGIN', 'agent-auth', `Role=${agent.role}`);
  res.json({
    token,
    agent: { id: agent.id, name: agent.name, role: agent.role },
  });
});

// Agentic JSON Serving: Catalog
router.get('/catalog', requireAgentAuth, async (req: AuthRequest, res) => {
  const products = await prisma.product.findMany({ orderBy: { sku: 'asc' } });
  await logAudit('AGENT', req.agent!.id, 'AGENT_READ_CATALOG', 'catalog');
  res.json({
    brand: 'Nike',
    count: products.length,
    agent: req.agent,
    catalog: products,
  });
});

// Agentic JSON Serving: Inventory
router.get('/inventory', requireAgentAuth, async (req: AuthRequest, res) => {
  const products = await prisma.product.findMany({ orderBy: { stock: 'asc' } });
  const lowStock = products.filter((p) => p.stock <= p.reorderLevel);
  await logAudit('AGENT', req.agent!.id, 'AGENT_READ_INVENTORY', 'inventory');
  res.json({
    totalSkus: products.length,
    totalUnits: products.reduce((s, p) => s + p.stock, 0),
    lowStockCount: lowStock.length,
    lowStockSkus: lowStock.map((p) => ({ sku: p.sku, name: p.name, stock: p.stock, status: p.status })),
    inventory: products.map((p) => ({
      sku: p.sku,
      name: p.name,
      category: p.category,
      stock: p.stock,
      reorderLevel: p.reorderLevel,
      status: p.status,
      price: p.price,
    })),
  });
});

// Agentic JSON Serving: Sales
router.get('/sales', requireAgentAuth, async (req: AuthRequest, res) => {
  const sales = await prisma.sale.findMany({
    include: { product: { select: { sku: true, name: true, category: true } } },
    orderBy: { soldAt: 'desc' },
  });
  const totalRevenue = sales.reduce((s, x) => s + x.totalAmount, 0);
  await logAudit('AGENT', req.agent!.id, 'AGENT_READ_SALES', 'sales');
  res.json({
    totalOrders: sales.length,
    totalRevenue,
    sales,
  });
});

// Agentic Write: Create Product
router.post(
  '/products',
  requireAgentAuth,
  requireAgentRole('AGENT_ADMIN', 'AGENT_MANAGER'),
  async (req: AuthRequest, res) => {
    const { sku, name, brand = 'Nike', category, price, cost, stock = 0, reorderLevel = 15 } = req.body;
    if (!sku || !name || !category || price === undefined || cost === undefined) {
      return res.status(400).json({ error: 'sku, name, category, price, and cost are required' });
    }

    const existing = await prisma.product.findUnique({ where: { sku } });
    if (existing) return res.status(409).json({ error: `SKU ${sku} already exists` });

    const product = await prisma.product.create({
      data: {
        sku,
        name,
        brand,
        category,
        price: Number(price),
        cost: Number(cost),
        stock: Number(stock),
        reorderLevel: Number(reorderLevel),
        status: computeStatus(Number(stock), Number(reorderLevel)),
      },
    });

    await logAudit('AGENT', req.agent!.id, 'AGENT_CREATE_PRODUCT', `product:${sku}`);
    res.status(201).json({ product });
  }
);

// Agentic Write: Update Inventory by SKU
router.patch(
  '/inventory/:sku',
  requireAgentAuth,
  requireAgentRole('AGENT_ADMIN', 'AGENT_MANAGER'),
  async (req: AuthRequest, res) => {
    const sku = String(req.params.sku);
    const existing = await prisma.product.findUnique({ where: { sku } });
    if (!existing) return res.status(404).json({ error: `SKU ${sku} not found` });

    const { stock, price } = req.body;
    const newStock = stock !== undefined ? Number(stock) : existing.stock;
    const newPrice = price !== undefined ? Number(price) : existing.price;

    const product = await prisma.product.update({
      where: { sku },
      data: {
        stock: newStock,
        price: newPrice,
        status: computeStatus(newStock, existing.reorderLevel),
      },
    });

    await logAudit('AGENT', req.agent!.id, 'AGENT_UPDATE_INVENTORY', `product:${sku}`, `stock=${newStock}`);
    res.json({ product });
  }
);

// Agentic Write: Delete Product (AGENT_ADMIN only)
router.delete(
  '/products/:sku',
  requireAgentAuth,
  requireAgentRole('AGENT_ADMIN'),
  async (req: AuthRequest, res) => {
    const sku = String(req.params.sku);
    const existing = await prisma.product.findUnique({ where: { sku } });
    if (!existing) return res.status(404).json({ error: `SKU ${sku} not found` });

    await prisma.product.delete({ where: { sku } });
    await logAudit('AGENT', req.agent!.id, 'AGENT_DELETE_PRODUCT', `product:${sku}`);
    res.json({ message: `Deleted ${sku}` });
  }
);

export default router;
