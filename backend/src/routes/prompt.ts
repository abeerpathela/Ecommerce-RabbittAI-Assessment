import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { requireHumanAuth, AuthRequest, logAudit } from '../middleware/auth';

const router = Router();

function computeStatus(stock: number, reorderLevel: number): string {
  if (stock <= 0) return 'OUT_OF_STOCK';
  if (stock <= reorderLevel) return 'LOW_STOCK';
  return 'ACTIVE';
}

async function buildDashboardData(prompt: string) {
  const [products, sales] = await Promise.all([
    prisma.product.findMany(),
    prisma.sale.findMany({ include: { product: true } }),
  ]);

  const totalRevenue = sales.reduce((s, x) => s + x.totalAmount, 0);
  const totalUnitsSold = sales.reduce((s, x) => s + x.quantity, 0);
  const totalStock = products.reduce((s, p) => s + p.stock, 0);
  const lowStockItems = products.filter((p) => p.stock <= p.reorderLevel);

  const byCategory: Record<string, { category: string; revenue: number; stock: number }> = {};
  for (const p of products) {
    if (!byCategory[p.category]) {
      byCategory[p.category] = { category: p.category, revenue: 0, stock: 0 };
    }
    byCategory[p.category].stock += p.stock;
  }
  for (const s of sales) {
    const cat = s.product.category;
    if (!byCategory[cat]) byCategory[cat] = { category: cat, revenue: 0, stock: 0 };
    byCategory[cat].revenue += s.totalAmount;
  }

  const byChannel: Record<string, number> = {};
  for (const s of sales) {
    byChannel[s.channel] = (byChannel[s.channel] || 0) + s.totalAmount;
  }

  return {
    type: 'DASHBOARD',
    title: prompt.toLowerCase().includes('sales')
      ? 'Nike D2C Sales & Revenue Dashboard'
      : 'Nike Inventory & Stock Health Dashboard',
    kpis: [
      { label: 'Total Revenue', value: `$${totalRevenue.toLocaleString()}` },
      { label: 'Units Sold', value: totalUnitsSold },
      { label: 'Total Stock Units', value: totalStock },
      { label: 'Low / Out of Stock SKUs', value: lowStockItems.length },
    ],
    charts: [
      {
        title: 'Revenue & Stock by Category',
        chartType: 'bar',
        data: Object.values(byCategory),
      },
      {
        title: 'Revenue by Channel',
        chartType: 'pie',
        data: Object.entries(byChannel).map(([name, value]) => ({ name, value })),
      },
    ],
    lowStockItems: lowStockItems.map((p) => ({
      sku: p.sku,
      name: p.name,
      stock: p.stock,
      reorderLevel: p.reorderLevel,
      status: p.status,
    })),
  };
}

router.post('/execute', requireHumanAuth, async (req: AuthRequest, res) => {
  const { prompt } = req.body;
  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'prompt string is required' });
  }

  const text = prompt.trim();
  const lower = text.toLowerCase();
  const role = req.user!.role;

  // 1. Prompt Dashboards
  if (lower.includes('dashboard') || lower.includes('chart') || lower.includes('analytics') || lower.includes('summary')) {
    const dashboard = await buildDashboardData(text);
    await logAudit('HUMAN', req.user!.id, 'PROMPT_DASHBOARD', 'dashboard', text);
    return res.json({ intent: 'DASHBOARD', result: dashboard });
  }

  // 2. Prompt Downloads
  if (lower.includes('download') || lower.includes('export')) {
    const format = lower.includes('csv') ? 'csv' : 'xlsx';
    const type = lower.includes('sales') ? 'sales' : 'inventory';
    await logAudit('HUMAN', req.user!.id, 'PROMPT_DOWNLOAD', type, `format=${format}`);
    return res.json({
      intent: 'DOWNLOAD',
      result: {
        message: `Ready to download ${type} as .${format}`,
        downloadUrl: `/api/excel/download?type=${type}&format=${format}`,
        format,
        type,
      },
    });
  }

  // 3. Prompt Upload Trigger
  if (lower.includes('upload') || lower.includes('import')) {
    return res.json({
      intent: 'UPLOAD_TRIGGER',
      result: {
        message: 'Opening Excel/CSV upload workflow. Select a .xlsx or .csv file to upsert inventory.',
        action: 'OPEN_UPLOAD_MODAL',
      },
    });
  }

  // 4. Prompt CRUD - CREATE
  if (lower.startsWith('add ') || lower.startsWith('create ')) {
    if (role === 'ANALYST') {
      return res.status(403).json({ error: 'Forbidden: ANALYST role cannot create products via prompt' });
    }
    const skuMatch = text.match(/sku\s+([A-Za-z0-9-_]+)/i);
    const priceMatch = text.match(/price\s+(\d+(?:\.\d+)?)/i);
    const costMatch = text.match(/cost\s+(\d+(?:\.\d+)?)/i);
    const stockMatch = text.match(/stock\s+(\d+)/i);
    const catMatch = text.match(/category\s+([A-Za-z]+)/i);

    const sku = skuMatch ? skuMatch[1].toUpperCase() : `NK-PRM-${Date.now().toString().slice(-4)}`;
    const price = priceMatch ? Number(priceMatch[1]) : 99;
    const cost = costMatch ? Number(costMatch[1]) : 35;
    const stock = stockMatch ? Number(stockMatch[1]) : 25;
    const category = catMatch ? catMatch[1] : 'Footwear';
    const nameMatch = text.match(/(?:add|create)\s+(?:product\s+)?(.+?)(?:\s+sku|\s+category|\s+price|\s+stock|$)/i);
    const name = nameMatch ? nameMatch[1].trim() : `Nike Product ${sku}`;

    const product = await prisma.product.upsert({
      where: { sku },
      update: { name, category, price, cost, stock, status: computeStatus(stock, 15) },
      create: { sku, name, brand: 'Nike', category, price, cost, stock, reorderLevel: 15, status: computeStatus(stock, 15) },
    });

    await logAudit('HUMAN', req.user!.id, 'PROMPT_CREATE', `product:${sku}`, text);
    return res.json({ intent: 'CREATE', result: { message: `Created/updated ${product.name} (${product.sku})`, product } });
  }

  // 5. Prompt CRUD - UPDATE
  if (lower.startsWith('update ') || lower.startsWith('set ')) {
    if (role === 'ANALYST') {
      return res.status(403).json({ error: 'Forbidden: ANALYST role cannot update products via prompt' });
    }
    const skuMatch = text.match(/([A-Za-z0-9]+-[A-Za-z0-9]+-[A-Za-z0-9]+)/);
    const stockMatch = text.match(/stock\s+(?:to\s+)?(\d+)|to\s+(\d+)/i);
    const priceMatch = text.match(/price\s+(?:to\s+)?(\d+(?:\.\d+)?)/i);

    if (!skuMatch) {
      return res.status(400).json({ error: 'Please specify a valid SKU (e.g. NK-DUNK-003) to update.' });
    }
    const sku = skuMatch[1].toUpperCase();
    const existing = await prisma.product.findUnique({ where: { sku } });
    if (!existing) return res.status(404).json({ error: `Product ${sku} not found` });

    const newStock = stockMatch ? Number(stockMatch[1] || stockMatch[2]) : existing.stock;
    const newPrice = priceMatch ? Number(priceMatch[1]) : existing.price;

    const product = await prisma.product.update({
      where: { sku },
      data: {
        stock: newStock,
        price: newPrice,
        status: computeStatus(newStock, existing.reorderLevel),
      },
    });

    await logAudit('HUMAN', req.user!.id, 'PROMPT_UPDATE', `product:${sku}`, text);
    return res.json({ intent: 'UPDATE', result: { message: `Updated ${sku}: stock=${product.stock}, price=$${product.price}`, product } });
  }

  // 6. Prompt CRUD - DELETE
  if (lower.startsWith('delete ') || lower.startsWith('remove ')) {
    if (role !== 'ADMIN') {
      return res.status(403).json({ error: 'Forbidden: Only ADMIN role can delete products via prompt' });
    }
    const skuMatch = text.match(/([A-Za-z0-9]+-[A-Za-z0-9]+-[A-Za-z0-9]+)/);
    if (!skuMatch) {
      return res.status(400).json({ error: 'Please specify a valid SKU (e.g. NK-AZP-099) to delete.' });
    }
    const sku = skuMatch[1].toUpperCase();
    const existing = await prisma.product.findUnique({ where: { sku } });
    if (!existing) return res.status(404).json({ error: `Product ${sku} not found` });

    await prisma.product.delete({ where: { sku } });
    await logAudit('HUMAN', req.user!.id, 'PROMPT_DELETE', `product:${sku}`, text);
    return res.json({ intent: 'DELETE', result: { message: `Deleted product ${sku}` } });
  }

  // 7. Prompt CRUD - READ (default)
  const where: any = {};
  if (lower.includes('low stock')) where.status = { in: ['LOW_STOCK', 'OUT_OF_STOCK'] };
  else if (lower.includes('out of stock')) where.status = 'OUT_OF_STOCK';
  if (lower.includes('footwear')) where.category = 'Footwear';
  if (lower.includes('apparel')) where.category = 'Apparel';
  if (lower.includes('running')) where.category = 'Running';
  if (lower.includes('accessories')) where.category = 'Accessories';

  const products = await prisma.product.findMany({ where, orderBy: { stock: 'asc' } });
  await logAudit('HUMAN', req.user!.id, 'PROMPT_READ', 'products', text);
  return res.json({
    intent: 'READ',
    result: {
      message: `Found ${products.length} matching products`,
      products,
    },
  });
});

export default router;
