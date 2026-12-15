import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { requireHumanAuth, requireHumanRole, AuthRequest, logAudit } from '../middleware/auth';

const router = Router();

function computeStatus(stock: number, reorderLevel: number): string {
  if (stock <= 0) return 'OUT_OF_STOCK';
  if (stock <= reorderLevel) return 'LOW_STOCK';
  return 'ACTIVE';
}

router.get('/', requireHumanAuth, async (req, res) => {
  const { category, status, search } = req.query;
  const where: any = {};
  if (category) where.category = String(category);
  if (status) where.status = String(status);
  if (search) {
    where.OR = [
      { name: { contains: String(search) } },
      { sku: { contains: String(search) } },
      { category: { contains: String(search) } },
    ];
  }

  const products = await prisma.product.findMany({
    where,
    orderBy: { updatedAt: 'desc' },
  });
  res.json({ products, count: products.length });
});

router.get('/:id', requireHumanAuth, async (req, res) => {
  const product = await prisma.product.findUnique({ where: { id: String(req.params.id) } });
  if (!product) return res.status(404).json({ error: 'Product not found' });
  res.json({ product });
});

router.post(
  '/',
  requireHumanAuth,
  requireHumanRole('ADMIN', 'INVENTORY_MANAGER'),
  async (req: AuthRequest, res) => {
    const { sku, name, brand = 'Nike', category, price, cost, stock = 0, reorderLevel = 15 } = req.body;
    if (!sku || !name || !category || price === undefined || cost === undefined) {
      return res.status(400).json({ error: 'sku, name, category, price, and cost are required' });
    }

    const existing = await prisma.product.findUnique({ where: { sku } });
    if (existing) {
      return res.status(409).json({ error: `Product with SKU ${sku} already exists` });
    }

    const status = computeStatus(Number(stock), Number(reorderLevel));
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
        status,
      },
    });

    await logAudit('HUMAN', req.user!.id, 'CREATE_PRODUCT', `product:${product.sku}`, `Created ${product.name}`);
    res.status(201).json({ product });
  }
);

router.put(
  '/:id',
  requireHumanAuth,
  requireHumanRole('ADMIN', 'INVENTORY_MANAGER'),
  async (req: AuthRequest, res) => {
    const existing = await prisma.product.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) return res.status(404).json({ error: 'Product not found' });

    const { name, brand, category, price, cost, stock, reorderLevel } = req.body;
    const newStock = stock !== undefined ? Number(stock) : existing.stock;
    const newReorder = reorderLevel !== undefined ? Number(reorderLevel) : existing.reorderLevel;

    const product = await prisma.product.update({
      where: { id: String(req.params.id) },
      data: {
        name: name ?? existing.name,
        brand: brand ?? existing.brand,
        category: category ?? existing.category,
        price: price !== undefined ? Number(price) : existing.price,
        cost: cost !== undefined ? Number(cost) : existing.cost,
        stock: newStock,
        reorderLevel: newReorder,
        status: computeStatus(newStock, newReorder),
      },
    });

    await logAudit('HUMAN', req.user!.id, 'UPDATE_PRODUCT', `product:${product.sku}`, `Updated stock=${product.stock}`);
    res.json({ product });
  }
);

router.delete(
  '/:id',
  requireHumanAuth,
  requireHumanRole('ADMIN'),
  async (req: AuthRequest, res) => {
    const existing = await prisma.product.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) return res.status(404).json({ error: 'Product not found' });

    await prisma.product.delete({ where: { id: String(req.params.id) } });
    await logAudit('HUMAN', req.user!.id, 'DELETE_PRODUCT', `product:${existing.sku}`, `Deleted ${existing.name}`);
    res.json({ message: 'Product deleted', sku: existing.sku });
  }
);

export default router;
