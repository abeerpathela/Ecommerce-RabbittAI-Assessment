import { Router } from 'express';
import multer from 'multer';
import * as XLSX from 'xlsx';
import { prisma } from '../lib/prisma';
import { requireHumanAuth, requireHumanRole, AuthRequest, logAudit } from '../middleware/auth';

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

function computeStatus(stock: number, reorderLevel: number): string {
  if (stock <= 0) return 'OUT_OF_STOCK';
  if (stock <= reorderLevel) return 'LOW_STOCK';
  return 'ACTIVE';
}

router.post(
  '/upload',
  requireHumanAuth,
  requireHumanRole('ADMIN', 'INVENTORY_MANAGER'),
  upload.single('file'),
  async (req: AuthRequest, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded. Attach a .xlsx or .csv file.' });
    }

    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const rows = XLSX.utils.sheet_to_json<Record<string, any>>(workbook.Sheets[sheetName]);

    let upserted = 0;
    const errors: string[] = [];

    for (const row of rows) {
      const sku = String(row.sku || row.SKU || '').trim();
      const name = String(row.name || row.Name || '').trim();
      const brand = String(row.brand || row.Brand || 'Nike').trim();
      const category = String(row.category || row.Category || 'General').trim();
      const price = Number(row.price ?? row.Price ?? 0);
      const cost = Number(row.cost ?? row.Cost ?? 0);
      const stock = Number(row.stock ?? row.Stock ?? 0);
      const reorderLevel = Number(row.reorderLevel ?? row.ReorderLevel ?? 15);

      if (!sku || !name) {
        errors.push(`Skipped row missing sku or name: ${JSON.stringify(row)}`);
        continue;
      }

      await prisma.product.upsert({
        where: { sku },
        update: {
          name,
          brand,
          category,
          price,
          cost,
          stock,
          reorderLevel,
          status: computeStatus(stock, reorderLevel),
        },
        create: {
          sku,
          name,
          brand,
          category,
          price,
          cost,
          stock,
          reorderLevel,
          status: computeStatus(stock, reorderLevel),
        },
      });
      upserted++;
    }

    await logAudit('HUMAN', req.user!.id, 'EXCEL_UPLOAD', 'products', `Upserted ${upserted} products`);
    res.json({ message: 'Excel/CSV processed', upserted, errors });
  }
);

router.get('/download', requireHumanAuth, async (req, res) => {
  const format = String(req.query.format || 'xlsx').toLowerCase();
  const type = String(req.query.type || 'inventory').toLowerCase();

  let data: any[] = [];
  if (type === 'sales') {
    const sales = await prisma.sale.findMany({ include: { product: true } });
    data = sales.map((s) => ({
      orderId: s.orderId,
      sku: s.product.sku,
      productName: s.product.name,
      category: s.product.category,
      quantity: s.quantity,
      unitPrice: s.unitPrice,
      totalAmount: s.totalAmount,
      channel: s.channel,
      soldAt: s.soldAt.toISOString(),
    }));
  } else {
    const products = await prisma.product.findMany({ orderBy: { sku: 'asc' } });
    data = products.map((p) => ({
      sku: p.sku,
      name: p.name,
      brand: p.brand,
      category: p.category,
      price: p.price,
      cost: p.cost,
      stock: p.stock,
      reorderLevel: p.reorderLevel,
      status: p.status,
    }));
  }

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, type === 'sales' ? 'Sales' : 'Inventory');

  if (format === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(worksheet);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="nike_${type}.csv"`);
    return res.send(csv);
  }

  const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="nike_${type}.xlsx"`);
  res.send(buffer);
});

export default router;
