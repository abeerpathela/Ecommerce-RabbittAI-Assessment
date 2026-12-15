'use client';

import React, { useState, useEffect } from 'react';
import {
  Package,
  Sparkles,
  Bot,
  Upload,
  Download,
  LogOut,
  Plus,
  Trash2,
  ShieldCheck,
  AlertTriangle,
  Search,
  Terminal,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
const COLORS = ['#38bdf8', '#818cf8', '#34d399', '#fbbf24', '#f87171'];

type User = { id: string; email: string; name: string; role: 'ADMIN' | 'INVENTORY_MANAGER' | 'ANALYST' };
type Product = {
  id: string;
  sku: string;
  name: string;
  brand: string;
  category: string;
  price: number;
  cost: number;
  stock: number;
  reorderLevel: number;
  status: string;
};

export default function AdminApp() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState('admin@nike-ops.demo');
  const [password, setPassword] = useState('Admin@123');
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState<'inventory' | 'prompt' | 'agent'>('inventory');
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // Add Product Form
  const [showAdd, setShowAdd] = useState(false);
  const [newProd, setNewProd] = useState({ sku: '', name: '', category: 'Footwear', price: 120, cost: 45, stock: 50 });

  // Prompt Studio
  const [promptText, setPromptText] = useState('Generate a sales and inventory dashboard');
  const [promptResult, setPromptResult] = useState<any>(null);
  const [promptLoading, setPromptLoading] = useState(false);

  // Agentic JSON Explorer
  const [agentKey, setAgentKey] = useState('agt_admin_demo_key_2026');
  const [agentEndpoint, setAgentEndpoint] = useState('/api/agent/inventory');
  const [agentResponse, setAgentResponse] = useState<any>(null);

  useEffect(() => {
    const saved = localStorage.getItem('nike_admin_token');
    const savedUser = localStorage.getItem('nike_admin_user');
    if (saved && savedUser) {
      setToken(saved);
      setUser(JSON.parse(savedUser));
    }
  }, []);

  useEffect(() => {
    if (token) fetchProducts();
  }, [token]);

  useEffect(() => {
    if (!statusMsg) return;
    const timer = setTimeout(() => setStatusMsg(''), 4000);
    return () => clearTimeout(timer);
  }, [statusMsg]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      setToken(data.token);
      setUser(data.user);
      localStorage.setItem('nike_admin_token', data.token);
      localStorage.setItem('nike_admin_user', JSON.stringify(data.user));
    } catch (err: any) {
      setAuthError(err.message);
    }
  }

  function handleLogout() {
    setToken(null);
    setUser(null);
    setStatusMsg('');
    localStorage.removeItem('nike_admin_token');
    localStorage.removeItem('nike_admin_user');
  }

  async function fetchProducts() {
    if (!token) return;
    const res = await fetch(`${API_URL}/api/products?search=${encodeURIComponent(search)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok) setProducts(data.products || []);
  }

  async function handleAddProduct(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg('');
    const res = await fetch(`${API_URL}/api/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(newProd),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg(`Error: ${data.error}`);
      return;
    }
    setShowAdd(false);
    setNewProd({ sku: '', name: '', category: 'Footwear', price: 120, cost: 45, stock: 50 });
    setStatusMsg(`Added ${data.product.sku}`);
    fetchProducts();
  }

  async function handleDeleteProduct(id: string, sku: string) {
    setStatusMsg('');
    const res = await fetch(`${API_URL}/api/products/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg(`RBAC Blocked: ${data.error}`);
      return;
    }
    setStatusMsg(`Deleted ${sku}`);
    fetchProducts();
  }

  async function handleExcelUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_URL}/api/excel/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg(`Upload Error: ${data.error}`);
      return;
    }
    setStatusMsg(`Excel/CSV uploaded: ${data.upserted} products upserted.`);
    fetchProducts();
  }

  async function handleDownload(type: 'inventory' | 'sales', format: 'xlsx' | 'csv') {
    const res = await fetch(`${API_URL}/api/excel/download?type=${type}&format=${format}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nike_${type}.${format}`;
    a.click();
  }

  async function runPrompt(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setPromptLoading(true);
    setPromptResult(null);
    try {
      const res = await fetch(`${API_URL}/api/prompt/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ prompt: promptText }),
      });
      const data = await res.json();
      setPromptResult({ status: res.status, ...data });
      if (['CREATE', 'UPDATE', 'DELETE'].includes(data.intent)) {
        fetchProducts();
      }
    } finally {
      setPromptLoading(false);
    }
  }

  async function testAgentEndpoint(endpoint: string) {
    setAgentEndpoint(endpoint);
    const res = await fetch(`${API_URL}${endpoint}`, {
      headers: { 'x-api-key': agentKey },
    });
    const data = await res.json();
    setAgentResponse({ status: res.status, data });
  }

  if (!token || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4">
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2.5 bg-sky-500/10 border border-sky-500/30 rounded-xl">
              <ShieldCheck className="w-6 h-6 text-sky-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Nike D2C Admin</h1>
              <p className="text-xs text-slate-400">Agentic Inventory & Operations Portal</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm focus:outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm focus:outline-none focus:border-sky-500"
              />
            </div>
            {authError && <p className="text-xs text-rose-400">{authError}</p>}
            <button
              type="submit"
              className="w-full py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold rounded-lg text-sm transition"
            >
              Sign In
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-800">
            <p className="text-xs text-slate-400 mb-2">Quick-fill Demo RBAC Roles:</p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => { setEmail('admin@nike-ops.demo'); setPassword('Admin@123'); }}
                className="px-2 py-1.5 text-xs bg-slate-800 hover:bg-slate-700 rounded-md"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => { setEmail('manager@nike-ops.demo'); setPassword('Manager@123'); }}
                className="px-2 py-1.5 text-xs bg-slate-800 hover:bg-slate-700 rounded-md"
              >
                Manager
              </button>
              <button
                type="button"
                onClick={() => { setEmail('analyst@nike-ops.demo'); setPassword('Analyst@123'); }}
                className="px-2 py-1.5 text-xs bg-slate-800 hover:bg-slate-700 rounded-md"
              >
                Analyst
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Topbar */}
      <header className="border-b border-slate-800 bg-slate-900/60 backdrop-blur sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Package className="w-6 h-6 text-sky-400" />
            <span className="font-bold tracking-tight">Nike D2C Agentic Admin</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20">
              {user.role}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs text-slate-400 hidden sm:inline">{user.name}</span>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg"
            >
              <LogOut className="w-3.5 h-3.5" /> Logout
            </button>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="max-w-7xl mx-auto px-6 pt-6">
        <div className="flex gap-2 border-b border-slate-800 pb-3">
          <button
            onClick={() => setActiveTab('inventory')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTab === 'inventory' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:bg-slate-900'
            }`}
          >
            <Package className="w-4 h-4" /> Inventory & Excel
          </button>
          <button
            onClick={() => setActiveTab('prompt')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTab === 'prompt' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:bg-slate-900'
            }`}
          >
            <Sparkles className="w-4 h-4" /> Prompt Studio & Dashboards
          </button>
          <button
            onClick={() => setActiveTab('agent')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTab === 'agent' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:bg-slate-900'
            }`}
          >
            <Bot className="w-4 h-4" /> Agentic JSON & MCP
          </button>
        </div>

        {statusMsg && (
          <div className="mt-4 px-4 py-2.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-sky-300 flex items-center justify-between">
            <span>{statusMsg}</span>
            <button onClick={() => setStatusMsg('')} className="text-slate-400 hover:text-white">✕</button>
          </div>
        )}

        {/* TAB 1: INVENTORY & EXCEL */}
        {activeTab === 'inventory' && (
          <div className="py-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search SKU, name, category..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && fetchProducts()}
                    className="pl-9 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm w-64 focus:outline-none focus:border-sky-500"
                  />
                </div>
                <button onClick={fetchProducts} className="px-3 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm">
                  Search
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-medium cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> Upload Excel/CSV
                  <input type="file" accept=".xlsx,.csv" onChange={handleExcelUpload} className="hidden" />
                </label>
                <button
                  onClick={() => handleDownload('inventory', 'xlsx')}
                  className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs font-medium"
                >
                  <Download className="w-3.5 h-3.5" /> Export .xlsx
                </button>
                <button
                  onClick={() => handleDownload('sales', 'csv')}
                  className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs font-medium"
                >
                  <Download className="w-3.5 h-3.5" /> Sales .csv
                </button>
                <button
                  onClick={() => setShowAdd(!showAdd)}
                  className="flex items-center gap-1.5 px-3 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-lg text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Product
                </button>
              </div>
            </div>

            {showAdd && (
              <form onSubmit={handleAddProduct} className="p-4 bg-slate-900 border border-slate-800 rounded-xl grid grid-cols-2 md:grid-cols-6 gap-3">
                <input placeholder="SKU (NK-NEW-01)" required value={newProd.sku} onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })} className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs" />
                <input placeholder="Product Name" required value={newProd.name} onChange={(e) => setNewProd({ ...newProd, name: e.target.value })} className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs" />
                <input placeholder="Category" required value={newProd.category} onChange={(e) => setNewProd({ ...newProd, category: e.target.value })} className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs" />
                <input type="number" placeholder="Price" required value={newProd.price} onChange={(e) => setNewProd({ ...newProd, price: Number(e.target.value) })} className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs" />
                <input type="number" placeholder="Stock" required value={newProd.stock} onChange={(e) => setNewProd({ ...newProd, stock: Number(e.target.value) })} className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs" />
                <button type="submit" className="px-3 py-2 bg-sky-500 text-slate-950 font-semibold rounded-lg text-xs">Save</button>
              </form>
            )}

            <div className="overflow-x-auto bg-slate-900 border border-slate-800 rounded-xl">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 text-xs text-slate-400 uppercase">
                  <tr>
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">Stock</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {products.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-800/30">
                      <td className="px-4 py-3 font-mono text-xs text-sky-400">{p.sku}</td>
                      <td className="px-4 py-3 font-medium">{p.name}</td>
                      <td className="px-4 py-3 text-slate-400">{p.category}</td>
                      <td className="px-4 py-3">${p.price}</td>
                      <td className="px-4 py-3">{p.stock}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${
                          p.status === 'ACTIVE' ? 'bg-emerald-500/10 text-emerald-400' :
                          p.status === 'LOW_STOCK' ? 'bg-amber-500/10 text-amber-400' :
                          'bg-rose-500/10 text-rose-400'
                        }`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => handleDeleteProduct(p.id, p.sku)}
                          className="p-1.5 text-slate-400 hover:text-rose-400"
                          title="Delete (ADMIN only)"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: PROMPT STUDIO & DASHBOARDS */}
        {activeTab === 'prompt' && (
          <div className="py-6 space-y-6">
            <form onSubmit={runPrompt} className="flex gap-3">
              <input
                type="text"
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                placeholder="e.g., Generate a sales and inventory dashboard, or Update NK-DUNK-003 stock to 50"
                className="flex-1 px-4 py-3 bg-slate-900 border border-slate-800 rounded-xl text-sm focus:outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                disabled={promptLoading}
                className="px-6 py-3 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold rounded-xl text-sm"
              >
                {promptLoading ? 'Running...' : 'Run Prompt'}
              </button>
            </form>

            <div className="flex flex-wrap gap-2">
              {[
                'Generate a sales and inventory dashboard',
                'Show all low stock products',
                'Add Nike Air Zoom Pegasus SKU NK-AZP-099 category Running price 150 cost 55 stock 40',
                'Update NK-DUNK-003 stock to 65',
                'Download inventory as xlsx',
              ].map((sample) => (
                <button
                  key={sample}
                  onClick={() => setPromptText(sample)}
                  className="text-xs px-3 py-1.5 bg-slate-900 border border-slate-800 hover:border-sky-500/50 rounded-full text-slate-300"
                >
                  {sample}
                </button>
              ))}
            </div>

            {promptResult && (
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6">
                {promptResult.intent === 'DASHBOARD' && promptResult.result ? (
                  <>
                    <h2 className="text-lg font-bold">{promptResult.result.title}</h2>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {promptResult.result.kpis.map((kpi: any) => (
                        <div key={kpi.label} className="p-4 bg-slate-950 border border-slate-800 rounded-xl">
                          <p className="text-xs text-slate-400">{kpi.label}</p>
                          <p className="text-2xl font-bold text-sky-400 mt-1">{kpi.value}</p>
                        </div>
                      ))}
                    </div>
                    <div className="grid md:grid-cols-2 gap-6">
                      <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl h-72">
                        <p className="text-xs font-medium text-slate-400 mb-3">Revenue by Category</p>
                        <ResponsiveContainer width="100%" height="85%">
                          <BarChart data={promptResult.result.charts[0].data}>
                            <XAxis dataKey="category" stroke="#94a3b8" fontSize={12} />
                            <YAxis stroke="#94a3b8" fontSize={12} />
                            <Tooltip />
                            <Bar dataKey="revenue" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl h-72">
                        <p className="text-xs font-medium text-slate-400 mb-3">Revenue by Channel</p>
                        <ResponsiveContainer width="100%" height="85%">
                          <PieChart>
                            <Pie data={promptResult.result.charts[1].data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                              {promptResult.result.charts[1].data.map((_: any, idx: number) => (
                                <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </>
                ) : promptResult.intent === 'DOWNLOAD' && promptResult.result ? (
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-emerald-400">{promptResult.result.message}</p>
                      <p className="text-xs text-slate-400 mt-1">Triggered via natural language prompt</p>
                    </div>
                    <button
                      onClick={() => handleDownload(promptResult.result.type, promptResult.result.format)}
                      className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold"
                    >
                      <Download className="w-4 h-4" /> Download .{promptResult.result.format}
                    </button>
                  </div>
                ) : promptResult.intent === 'UPLOAD_TRIGGER' && promptResult.result ? (
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-sky-400">{promptResult.result.message}</p>
                      <p className="text-xs text-slate-400 mt-1">Select a .xlsx or .csv file to upsert inventory</p>
                    </div>
                    <label className="flex items-center gap-2 px-4 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-lg text-xs font-semibold cursor-pointer">
                      <Upload className="w-4 h-4" /> Choose File
                      <input type="file" accept=".xlsx,.csv" onChange={handleExcelUpload} className="hidden" />
                    </label>
                  </div>
                ) : (
                  <pre className="text-xs text-emerald-300 overflow-x-auto p-4 bg-slate-950 rounded-lg">
                    {JSON.stringify(promptResult, null, 2)}
                  </pre>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: AGENTIC JSON & MCP */}
        {activeTab === 'agent' && (
          <div className="py-6 space-y-6">
            <div className="p-5 bg-slate-900 border border-slate-800 rounded-xl space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <h2 className="text-base font-bold flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-sky-400" /> Agentic JSON Serving & RBAC Tester
                  </h2>
                  <p className="text-xs text-slate-400">Test how external AI agents (e.g. Claude) authenticate and read/write JSON.</p>
                </div>
                <select
                  value={agentKey}
                  onChange={(e) => setAgentKey(e.target.value)}
                  className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs"
                >
                  <option value="agt_admin_demo_key_2026">Agent: Claude Ops (AGENT_ADMIN)</option>
                  <option value="agt_readonly_demo_key_2026">Agent: Claude Analyst (AGENT_READONLY)</option>
                </select>
              </div>

              <div className="flex flex-wrap gap-2">
                {['/api/agent/manifest', '/api/agent/catalog', '/api/agent/inventory', '/api/agent/sales'].map((ep) => (
                  <button
                    key={ep}
                    onClick={() => testAgentEndpoint(ep)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono border ${
                      agentEndpoint === ep ? 'bg-sky-500/20 border-sky-500 text-sky-300' : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    GET {ep}
                  </button>
                ))}
              </div>

              {agentResponse && (
                <pre className="text-xs text-sky-300 bg-slate-950 p-4 rounded-lg overflow-x-auto max-h-96">
                  {JSON.stringify(agentResponse, null, 2)}
                </pre>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
