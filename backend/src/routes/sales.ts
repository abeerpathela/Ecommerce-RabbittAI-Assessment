import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { requireHumanAuth, requireHumanRole, AuthRequest, logAudit } from '../middleware/auth';

const router = Router();

router.get('/', requireHumanAuth, async (_req, res) => {
  const sales = await prisma.sale.findMany({
    include: { product: { select: { sku: true, name: true, category: true } } },
    orderBy: { soldAt: 'desc' },
  });
  res.json({ sales, count: sales.length });
});

router.get('/summary', requireHumanAuth, async (_req, res) => {
  const [sales, products] = await Promise.all([
    prisma.sale.findMany({ include: { product: true } }),
    prisma.product.findMany(),
  ]);

  const totalRevenue = sales.reduce((sum, s) => sum + s.totalAmount, 0);
  const totalUnitsSold = sales.reduce((sum, s) => sum + s.quantity, 0);
  const totalStockUnits = products.reduce((sum, p) => sum + p.stock, 0);
  const lowStockCount = products.filter((p) => p.status === 'LOW_STOCK' || p.status === 'OUT_OF_STOCK').length;

  const revenueByCategory: Record<string, number> = {};
  const revenueByChannel: Record<string, number> = {};

  for (const s of sales) {
    const cat = s.product.category;
    revenueByCategory[cat] = (revenueByCategory[cat] || 0) + s.totalAmount;
    revenueByChannel[s.channel] = (revenueByChannel[s.channel] || 0) + s.totalAmount;
  }

  res.json({
    totalRevenue,
    totalUnitsSold,
    totalProducts: products.length,
    totalStockUnits,
    lowStockCount,
    revenueByCategory,
    revenueByChannel,
  });
});

router.post(
  '/',
  requireHumanAuth,
  requireHumanRole('ADMIN', 'INVENTORY_MANAGER'),
  async (req: AuthRequest, res) => {
    const { orderId, sku, quantity, channel = 'D2C_WEB' } = req.body;
    if (!orderId || !sku || !quantity) {
      return res.status(400).json({ error: 'orderId, sku, and quantity are required' });
    }

    const product = await prisma.product.findUnique({ where: { sku } });
    if (!product) return res.status(404).json({ error: `Product ${sku} not found` });

    const qty = Number(quantity);
    const sale = await prisma.sale.create({
      data: {
        orderId,
        productId: product.id,
        quantity: qty,
        unitPrice: product.price,
        totalAmount: product.price * qty,
        channel,
      },
    });

    await logAudit('HUMAN', req.user!.id, 'CREATE_SALE', `sale:${orderId}`, `SKU ${sku} x${qty}`);
    res.status(201).json({ sale });
  }
);

export default router;
