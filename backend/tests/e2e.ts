import assert from 'assert/strict';
import fs from 'fs';
import path from 'path';

const BASE = process.env.TEST_BASE_URL || 'http://localhost:5000';

async function req(urlPath: string, options: RequestInit = {}) {
  const res = await fetch(`${BASE}${urlPath}`, options);
  const text = await res.text();
  let body: any = text;
  try {
    body = JSON.parse(text);
  } catch {
    // non-JSON (e.g. CSV/XLSX)
  }
  return { status: res.status, body, headers: res.headers };
}

async function runTests() {
  console.log('Running Full End-to-End API & RBAC Test Suite against', BASE);

  // 1. Health
  const health = await req('/health');
  assert.equal(health.status, 200);
  assert.equal(health.body.status, 'ok');
  console.log('✓ 1. /health OK');

  // 2. Human Auth (/login, /me, invalid login)
  const badLogin = await req('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@nike-ops.demo', password: 'wrong' }),
  });
  assert.equal(badLogin.status, 401);

  const login = async (email: string, password: string) => {
    const res = await req('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    assert.equal(res.status, 200);
    return res.body.token as string;
  };

  const adminToken = await login('admin@nike-ops.demo', 'Admin@123');
  const managerToken = await login('manager@nike-ops.demo', 'Manager@123');
  const analystToken = await login('analyst@nike-ops.demo', 'Analyst@123');

  const me = await req('/api/auth/me', { headers: { Authorization: `Bearer ${adminToken}` } });
  assert.equal(me.status, 200);
  assert.equal(me.body.user.role, 'ADMIN');
  console.log('✓ 2. Human Auth (/login, /me, 401 on bad password) OK');

  // 3. Human RBAC & Product CRUD
  const analystCreate = await req('/api/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${analystToken}` },
    body: JSON.stringify({ sku: 'TEST-RBAC-1', name: 'Test', category: 'Footwear', price: 100, cost: 40 }),
  });
  assert.equal(analystCreate.status, 403);

  const mgrCreate = await req('/api/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${managerToken}` },
    body: JSON.stringify({ sku: 'NK-E2E-999', name: 'Nike E2E Shoe', category: 'Footwear', price: 150, cost: 50, stock: 30 }),
  });
  assert.equal(mgrCreate.status, 201);
  const createdId = mgrCreate.body.product.id;

  const mgrUpdate = await req(`/api/products/${createdId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${managerToken}` },
    body: JSON.stringify({ stock: 45 }),
  });
  assert.equal(mgrUpdate.status, 200);
  assert.equal(mgrUpdate.body.product.stock, 45);

  const mgrDelete = await req(`/api/products/${createdId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${managerToken}` },
  });
  assert.equal(mgrDelete.status, 403);

  const adminDelete = await req(`/api/products/${createdId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(adminDelete.status, 200);
  console.log('✓ 3. Human RBAC & Product CRUD (ADMIN, MANAGER, ANALYST) OK');

  // 4. Sales & Summary
  const salesList = await req('/api/sales', { headers: { Authorization: `Bearer ${analystToken}` } });
  assert.equal(salesList.status, 200);
  const salesSummary = await req('/api/sales/summary', { headers: { Authorization: `Bearer ${analystToken}` } });
  assert.equal(salesSummary.status, 200);
  assert.ok(salesSummary.body.totalRevenue > 0);
  console.log('✓ 4. Sales & Summary Analytics OK');

  // 5. Excel/CSV Upload & Download
  const csvPath = path.resolve(__dirname, '../../sample-data/nike_inventory_upload.csv');
  const csvBlob = new Blob([fs.readFileSync(csvPath)], { type: 'text/csv' });
  const form = new FormData();
  form.append('file', csvBlob, 'nike_inventory_upload.csv');

  const uploadRes = await fetch(`${BASE}/api/excel/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: form,
  });
  assert.equal(uploadRes.status, 200);

  const dlXlsx = await req('/api/excel/download?type=inventory&format=xlsx', {
    headers: { Authorization: `Bearer ${analystToken}` },
  });
  assert.equal(dlXlsx.status, 200);

  const dlCsv = await req('/api/excel/download?type=sales&format=csv', {
    headers: { Authorization: `Bearer ${analystToken}` },
  });
  assert.equal(dlCsv.status, 200);
  console.log('✓ 5. Excel/CSV Upload & Download (.xlsx & .csv) OK');

  // 6. Prompt Studio (READ, CREATE, UPDATE, DELETE, DOWNLOAD, DASHBOARD, RBAC)
  const pDash = await req('/api/prompt/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${analystToken}` },
    body: JSON.stringify({ prompt: 'Generate a sales and inventory dashboard' }),
  });
  assert.equal(pDash.status, 200);
  assert.equal(pDash.body.intent, 'DASHBOARD');

  const pDl = await req('/api/prompt/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${analystToken}` },
    body: JSON.stringify({ prompt: 'Download inventory as xlsx' }),
  });
  assert.equal(pDl.status, 200);
  assert.equal(pDl.body.intent, 'DOWNLOAD');

  const pCreateBlocked = await req('/api/prompt/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${analystToken}` },
    body: JSON.stringify({ prompt: 'Add Nike Test SKU NK-PRM-888 price 100' }),
  });
  assert.equal(pCreateBlocked.status, 403);

  const pCreate = await req('/api/prompt/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ prompt: 'Add Nike Prompt Shoe SKU NK-PRM-888 category Running price 140 cost 50 stock 20' }),
  });
  assert.equal(pCreate.status, 200);
  assert.equal(pCreate.body.intent, 'CREATE');

  const pUpdate = await req('/api/prompt/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ prompt: 'Update NK-PRM-888 stock to 55' }),
  });
  assert.equal(pUpdate.status, 200);
  assert.equal(pUpdate.body.result.product.stock, 55);

  const pDelete = await req('/api/prompt/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ prompt: 'Delete NK-PRM-888' }),
  });
  assert.equal(pDelete.status, 200);
  assert.equal(pDelete.body.intent, 'DELETE');
  console.log('✓ 6. Prompt Studio (CRUD, Download, Dashboard, RBAC) OK');

  // 7. Agentic JSON & Agent Auth/RBAC
  const manifest = await req('/api/agent/manifest');
  assert.equal(manifest.status, 200);

  const badAgent = await req('/api/agent/inventory', { headers: { 'x-api-key': 'invalid_key' } });
  assert.equal(badAgent.status, 401);

  const agentLogin = await req('/api/agent/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ apiKey: 'agt_admin_demo_key_2026' }),
  });
  assert.equal(agentLogin.status, 200);
  const agentJwt = agentLogin.body.token;

  const agentCat = await req('/api/agent/catalog', { headers: { Authorization: `Bearer ${agentJwt}` } });
  assert.equal(agentCat.status, 200);

  const agentSales = await req('/api/agent/sales', { headers: { Authorization: `Bearer ${agentJwt}` } });
  assert.equal(agentSales.status, 200);

  const readonlyWrite = await req('/api/agent/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': 'agt_readonly_demo_key_2026' },
    body: JSON.stringify({ sku: 'NK-AGT-1', name: 'Blocked', category: 'Footwear', price: 100, cost: 40 }),
  });
  assert.equal(readonlyWrite.status, 403);

  const agentCreate = await req('/api/agent/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${agentJwt}` },
    body: JSON.stringify({ sku: 'NK-AGT-777', name: 'Agent Test Shoe', category: 'Running', price: 160, cost: 60, stock: 25 }),
  });
  assert.equal(agentCreate.status, 201);

  const agentPatch = await req('/api/agent/inventory/NK-AGT-777', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${agentJwt}` },
    body: JSON.stringify({ stock: 80 }),
  });
  assert.equal(agentPatch.status, 200);
  assert.equal(agentPatch.body.product.stock, 80);

  const agentDel = await req('/api/agent/products/NK-AGT-777', {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${agentJwt}` },
  });
  assert.equal(agentDel.status, 200);
  console.log('✓ 7. Agentic JSON & Agent Auth/RBAC (JWT, x-api-key, CRUD, 403/401) OK');

  console.log('\nALL 7 FULL-COVERAGE E2E TEST SUITES PASSED!');
}

runTests().catch((err) => {
  console.error('E2E Test Failed:', err);
  process.exit(1);
});
