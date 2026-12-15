import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Nike D2C Admin & Inventory database...');

  // 1. Seed Human RBAC Users
  const adminPassword = await bcrypt.hash('Admin@123', 10);
  const managerPassword = await bcrypt.hash('Manager@123', 10);
  const analystPassword = await bcrypt.hash('Analyst@123', 10);

  await prisma.user.upsert({
    where: { email: 'admin@nike-ops.demo' },
    update: {},
    create: {
      email: 'admin@nike-ops.demo',
      name: 'Alex Morgan (Admin)',
      passwordHash: adminPassword,
      role: 'ADMIN',
    },
  });

  await prisma.user.upsert({
    where: { email: 'manager@nike-ops.demo' },
    update: {},
    create: {
      email: 'manager@nike-ops.demo',
      name: 'Jordan Lee (Inventory Manager)',
      passwordHash: managerPassword,
      role: 'INVENTORY_MANAGER',
    },
  });

  await prisma.user.upsert({
    where: { email: 'analyst@nike-ops.demo' },
    update: {},
    create: {
      email: 'analyst@nike-ops.demo',
      name: 'Samira Patel (Analyst)',
      passwordHash: analystPassword,
      role: 'ANALYST',
    },
  });

  // 2. Seed AI Agent Accounts
  await prisma.agent.upsert({
    where: { apiKey: 'agt_admin_demo_key_2026' },
    update: {},
    create: {
      name: 'Claude Ops Agent (Admin)',
      apiKey: 'agt_admin_demo_key_2026',
      role: 'AGENT_ADMIN',
      isActive: true,
    },
  });

  await prisma.agent.upsert({
    where: { apiKey: 'agt_readonly_demo_key_2026' },
    update: {},
    create: {
      name: 'Claude Analyst Agent (Read-Only)',
      apiKey: 'agt_readonly_demo_key_2026',
      role: 'AGENT_READONLY',
      isActive: true,
    },
  });

  // 3. Seed Nike D2C Product Catalog
  const productsData = [
    { sku: 'NK-AF1-001', name: "Nike Air Force 1 '07", brand: 'Nike', category: 'Footwear', price: 115.0, cost: 42.0, stock: 145, reorderLevel: 25, status: 'ACTIVE' },
    { sku: 'NK-AM90-002', name: 'Nike Air Max 90', brand: 'Nike', category: 'Footwear', price: 130.0, cost: 48.0, stock: 88, reorderLevel: 20, status: 'ACTIVE' },
    { sku: 'NK-DUNK-003', name: 'Nike Dunk Low Retro', brand: 'Nike', category: 'Footwear', price: 115.0, cost: 40.0, stock: 12, reorderLevel: 20, status: 'LOW_STOCK' },
    { sku: 'NK-PEG41-004', name: 'Nike Pegasus 41 Running', brand: 'Nike', category: 'Running', price: 140.0, cost: 52.0, stock: 64, reorderLevel: 15, status: 'ACTIVE' },
    { sku: 'NK-VF3-005', name: 'Nike Vaporfly 3', brand: 'Nike', category: 'Running', price: 260.0, cost: 95.0, stock: 0, reorderLevel: 10, status: 'OUT_OF_STOCK' },
    { sku: 'NK-TFH-006', name: 'Nike Tech Fleece Hoodie', brand: 'Nike', category: 'Apparel', price: 130.0, cost: 45.0, stock: 210, reorderLevel: 30, status: 'ACTIVE' },
    { sku: 'NK-TFJ-007', name: 'Nike Tech Fleece Joggers', brand: 'Nike', category: 'Apparel', price: 115.0, cost: 39.0, stock: 175, reorderLevel: 25, status: 'ACTIVE' },
    { sku: 'NK-DRI-008', name: 'Nike Dri-FIT Legend Tee', brand: 'Nike', category: 'Apparel', price: 35.0, cost: 11.0, stock: 320, reorderLevel: 50, status: 'ACTIVE' },
    { sku: 'NK-BRS-009', name: 'Nike Brasilia 9.5 Duffel Bag', brand: 'Nike', category: 'Accessories', price: 48.0, cost: 16.0, stock: 9, reorderLevel: 15, status: 'LOW_STOCK' },
    { sku: 'NK-ELT-010', name: 'Nike Everyday Plus Cushioned Socks (6-Pack)', brand: 'Nike', category: 'Accessories', price: 24.0, cost: 7.5, stock: 410, reorderLevel: 60, status: 'ACTIVE' },
  ];

  const createdProducts: Record<string, { id: string; price: number }> = {};

  for (const p of productsData) {
    const product = await prisma.product.upsert({
      where: { sku: p.sku },
      update: p,
      create: p,
    });
    createdProducts[p.sku] = { id: product.id, price: product.price };
  }

  // 4. Seed Sample Sales Data
  const salesData = [
    { orderId: 'ORD-10001', sku: 'NK-AF1-001', quantity: 3, channel: 'D2C_WEB', daysAgo: 1 },
    { orderId: 'ORD-10002', sku: 'NK-DUNK-003', quantity: 5, channel: 'APP', daysAgo: 2 },
    { orderId: 'ORD-10003', sku: 'NK-TFH-006', quantity: 2, channel: 'D2C_WEB', daysAgo: 2 },
    { orderId: 'ORD-10004', sku: 'NK-PEG41-004', quantity: 4, channel: 'APP', daysAgo: 3 },
    { orderId: 'ORD-10005', sku: 'NK-DRI-008', quantity: 10, channel: 'MARKETPLACE', daysAgo: 4 },
    { orderId: 'ORD-10006', sku: 'NK-AM90-002', quantity: 2, channel: 'RETAIL', daysAgo: 5 },
    { orderId: 'ORD-10007', sku: 'NK-TFJ-007', quantity: 3, channel: 'D2C_WEB', daysAgo: 6 },
    { orderId: 'ORD-10008', sku: 'NK-ELT-010', quantity: 8, channel: 'APP', daysAgo: 7 },
    { orderId: 'ORD-10009', sku: 'NK-AF1-001', quantity: 6, channel: 'MARKETPLACE', daysAgo: 8 },
    { orderId: 'ORD-10010', sku: 'NK-BRS-009', quantity: 4, channel: 'D2C_WEB', daysAgo: 10 },
  ];

  for (const s of salesData) {
    const prod = createdProducts[s.sku];
    if (!prod) continue;
    const soldAt = new Date(Date.now() - s.daysAgo * 24 * 60 * 60 * 1000);
    await prisma.sale.upsert({
      where: { orderId: s.orderId },
      update: {},
      create: {
        orderId: s.orderId,
        productId: prod.id,
        quantity: s.quantity,
        unitPrice: prod.price,
        totalAmount: prod.price * s.quantity,
        channel: s.channel,
        soldAt,
      },
    });
  }

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
