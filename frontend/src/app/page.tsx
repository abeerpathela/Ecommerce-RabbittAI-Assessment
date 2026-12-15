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
  Loader2,
  Copy,
  Check,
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
  Legend,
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
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<'inventory' | 'prompt' | 'agent'>('inventory');
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // Add Product Form
  const [showAdd, setShowAdd] = useState(false);
  const [addingProduct, setAddingProduct] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [newProd, setNewProd] = useState({ sku: '', name: '', category: 'Footwear', price: 120, cost: 45, stock: 50 });

  // Prompt Studio
  const [promptText, setPromptText] = useState('Generate a sales and inventory dashboard');
  const [promptResult, setPromptResult] = useState<any>(null);
  const [promptLoading, setPromptLoading] = useState(false);

  // Agentic JSON Explorer
  const [agentKey, setAgentKey] = useState('agt_admin_demo_key_2026');
  const [agentEndpoint, setAgentEndpoint] = useState('/api/agent/inventory');
  const [agentResponse, setAgentResponse] = useState<any>(null);
  const [agentLoading, setAgentLoading] = useState(false);
  const [copiedTarget, setCopiedTarget] = useState<string | null>(null);

  function handleCopyJson(target: string, data: unknown) {
    navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    setCopiedTarget(target);
    setTimeout(() => setCopiedTarget(null), 2000);
  }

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
    setAuthLoading(true);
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
    } finally {
      setAuthLoading(false);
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
    setProductsLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/products?search=${encodeURIComponent(search)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) setProducts(data.products || []);
    } finally {
      setProductsLoading(false);
    }
  }

  async function handleAddProduct(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg('');
    setAddingProduct(true);
    try {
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
    } finally {
      setAddingProduct(false);
    }
  }

  async function handleDeleteProduct(id: string, sku: string) {
    setStatusMsg('');
    setDeletingId(id);
    try {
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
    } finally {
      setDeletingId(null);
    }
  }

  async function handleExcelUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setUploading(true);
    try {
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
    } finally {
      setUploading(false);
      e.target.value = '';
    }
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
    setAgentLoading(true);
    try {
      const res = await fetch(`${API_URL}${endpoint}`, {
        headers: { 'x-api-key': agentKey },
      });
      const data = await res.json();
      setAgentResponse({ status: res.status, data });
    } finally {
      setAgentLoading(false);
    }
  }

  if (!token || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black p-4">
        <div className="w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-xl p-8">
          <div className="flex items-center gap-3 mb-7">
            <div className="p-2.5 bg-blue-600/10 border border-blue-500/30 rounded-lg">
              <ShieldCheck className="w-6 h-6 text-blue-500" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-white">Nike D2C Admin</h1>
              <p className="text-xs text-zinc-400">Agentic Inventory &amp; Operations Portal</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Work Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@nike-ops.demo"
                className="w-full px-3.5 py-2.5 bg-black border border-zinc-800 rounded-lg text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-blue-500 transition"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 bg-black border border-zinc-800 rounded-lg text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-blue-500 transition"
              />
            </div>
            {authError && (
              <div className="px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400">
                {authError}
              </div>
            )}
            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-medium rounded-lg text-sm transition cursor-pointer flex items-center justify-center gap-2"
            >
              {authLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              {authLoading ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-zinc-800">
            <p className="text-[11px] uppercase tracking-wider text-zinc-500 font-medium mb-2.5">
              Demo RBAC Access
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => { setEmail('admin@nike-ops.demo'); setPassword('Admin@123'); }}
                className="px-2.5 py-2 text-xs font-medium bg-zinc-900 border border-zinc-800 hover:border-blue-500/50 hover:text-blue-400 text-zinc-300 rounded-lg transition cursor-pointer"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => { setEmail('manager@nike-ops.demo'); setPassword('Manager@123'); }}
                className="px-2.5 py-2 text-xs font-medium bg-zinc-900 border border-zinc-800 hover:border-blue-500/50 hover:text-blue-400 text-zinc-300 rounded-lg transition cursor-pointer"
              >
                Manager
              </button>
              <button
                type="button"
                onClick={() => { setEmail('analyst@nike-ops.demo'); setPassword('Analyst@123'); }}
                className="px-2.5 py-2 text-xs font-medium bg-zinc-900 border border-zinc-800 hover:border-blue-500/50 hover:text-blue-400 text-zinc-300 rounded-lg transition cursor-pointer"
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
    <div className="min-h-screen bg-black text-zinc-100">
      {/* Topbar */}
      <header className="border-b border-zinc-800 bg-zinc-950/90 backdrop-blur sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Package className="w-5 h-5 text-blue-500" />
            <span className="font-semibold tracking-tight text-white">Nike D2C Agentic Admin</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 font-medium">
              {user.role}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs text-zinc-400 hidden sm:inline">{user.name}</span>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-300 rounded-lg transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Logout
            </button>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="max-w-7xl mx-auto px-6 pt-6">
        <div className="flex gap-2 border-b border-zinc-800 pb-3">
          <button
            onClick={() => setActiveTab('inventory')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
              activeTab === 'inventory' ? 'bg-blue-600 text-white' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
            }`}
          >
            <Package className="w-4 h-4" /> Inventory & Excel
          </button>
          <button
            onClick={() => setActiveTab('prompt')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
              activeTab === 'prompt' ? 'bg-blue-600 text-white' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
            }`}
          >
            <Sparkles className="w-4 h-4" /> Prompt Studio & Dashboards
          </button>
          <button
            onClick={() => setActiveTab('agent')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
              activeTab === 'agent' ? 'bg-blue-600 text-white' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
            }`}
          >
            <Bot className="w-4 h-4" /> Agentic JSON & MCP
          </button>
        </div>

        {statusMsg && (
          <div className="mt-4 px-4 py-2.5 bg-zinc-950 border border-blue-500/30 rounded-lg text-xs text-blue-300 flex items-center justify-between">
            <span>{statusMsg}</span>
            <button onClick={() => setStatusMsg('')} className="text-zinc-400 hover:text-white cursor-pointer">✕</button>
          </div>
        )}

        {/* TAB 1: INVENTORY & EXCEL */}
        {activeTab === 'inventory' && (
          <div className="py-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search SKU, name, category..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && fetchProducts()}
                    className="pl-9 pr-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-white placeholder-zinc-600 w-64 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <button onClick={fetchProducts} disabled={productsLoading} className="px-3 py-2 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 disabled:opacity-60 rounded-lg text-sm cursor-pointer flex items-center gap-1.5">
                  {productsLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Search
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-medium cursor-pointer transition">
                  {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  {uploading ? 'Uploading...' : 'Upload Excel/CSV'}
                  <input type="file" accept=".xlsx,.csv" onChange={handleExcelUpload} disabled={uploading} className="hidden" />
                </label>
                <button
                  onClick={() => handleDownload('inventory', 'xlsx')}
                  className="flex items-center gap-1.5 px-3 py-2 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-lg text-xs font-medium cursor-pointer transition"
                >
                  <Download className="w-3.5 h-3.5" /> Export .xlsx
                </button>
                <button
                  onClick={() => handleDownload('sales', 'csv')}
                  className="flex items-center gap-1.5 px-3 py-2 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-lg text-xs font-medium cursor-pointer transition"
                >
                  <Download className="w-3.5 h-3.5" /> Sales .csv
                </button>
                <button
                  onClick={() => setShowAdd(!showAdd)}
                  className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-medium cursor-pointer transition"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Product
                </button>
              </div>
            </div>

            {showAdd && (
              <form onSubmit={handleAddProduct} className="p-4 bg-zinc-950 border border-zinc-800 rounded-xl grid grid-cols-2 md:grid-cols-6 gap-3">
                <input placeholder="SKU (NK-NEW-01)" required value={newProd.sku} onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })} className="px-3 py-2 bg-black border border-zinc-800 rounded-lg text-xs focus:outline-none focus:border-blue-500" />
                <input placeholder="Product Name" required value={newProd.name} onChange={(e) => setNewProd({ ...newProd, name: e.target.value })} className="px-3 py-2 bg-black border border-zinc-800 rounded-lg text-xs focus:outline-none focus:border-blue-500" />
                <input placeholder="Category" required value={newProd.category} onChange={(e) => setNewProd({ ...newProd, category: e.target.value })} className="px-3 py-2 bg-black border border-zinc-800 rounded-lg text-xs focus:outline-none focus:border-blue-500" />
                <input type="number" placeholder="Price" required value={newProd.price} onChange={(e) => setNewProd({ ...newProd, price: Number(e.target.value) })} className="px-3 py-2 bg-black border border-zinc-800 rounded-lg text-xs focus:outline-none focus:border-blue-500" />
                <input type="number" placeholder="Stock" required value={newProd.stock} onChange={(e) => setNewProd({ ...newProd, stock: Number(e.target.value) })} className="px-3 py-2 bg-black border border-zinc-800 rounded-lg text-xs focus:outline-none focus:border-blue-500" />
                <button type="submit" disabled={addingProduct} className="px-3 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-medium rounded-lg text-xs cursor-pointer flex items-center justify-center gap-1.5">
                  {addingProduct && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {addingProduct ? 'Saving...' : 'Save'}
                </button>
              </form>
            )}

            <div className="overflow-x-auto bg-zinc-950 border border-zinc-800 rounded-xl">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-800 text-xs text-zinc-400 uppercase">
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
                <tbody className="divide-y divide-zinc-800/70">
                  {productsLoading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-zinc-400">
                        <span className="inline-flex items-center gap-2 text-xs">
                          <Loader2 className="w-4 h-4 animate-spin text-blue-500" /> Loading inventory...
                        </span>
                      </td>
                    </tr>
                  ) : products.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-xs text-zinc-500">
                        No products found.
                      </td>
                    </tr>
                  ) : (
                    products.map((p) => (
                      <tr key={p.id} className="hover:bg-zinc-900/50">
                        <td className="px-4 py-3 font-mono text-xs text-blue-400">{p.sku}</td>
                        <td className="px-4 py-3 font-medium text-white">{p.name}</td>
                        <td className="px-4 py-3 text-zinc-400">{p.category}</td>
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
                            disabled={deletingId === p.id}
                            className="p-1.5 text-zinc-500 hover:text-rose-400 disabled:opacity-50 cursor-pointer"
                            title="Delete (ADMIN only)"
                          >
                            {deletingId === p.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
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
                className="flex-1 px-4 py-3 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                disabled={promptLoading}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-medium rounded-xl text-sm cursor-pointer transition flex items-center gap-2"
              >
                {promptLoading && <Loader2 className="w-4 h-4 animate-spin" />}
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
                  className="text-xs px-3 py-1.5 bg-zinc-950 border border-zinc-800 hover:border-blue-500/50 rounded-full text-zinc-300 cursor-pointer transition"
                >
                  {sample}
                </button>
              ))}
            </div>

            {promptLoading && (
              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-8 flex items-center justify-center gap-2.5 text-xs text-zinc-400">
                <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                Executing prompt...
              </div>
            )}

            {promptResult && !promptLoading && (
              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-6 space-y-6">
                {promptResult.intent === 'DASHBOARD' && promptResult.result ? (
                  <>
                    <h2 className="text-lg font-semibold text-white">{promptResult.result.title}</h2>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {promptResult.result.kpis.map((kpi: any) => (
                        <div key={kpi.label} className="p-4 bg-black border border-zinc-800 rounded-xl">
                          <p className="text-xs text-zinc-400">{kpi.label}</p>
                          <p className="text-2xl font-bold text-blue-400 mt-1">{kpi.value}</p>
                        </div>
                      ))}
                    </div>
                    <div className="grid md:grid-cols-2 gap-6">
                      <div className="p-4 bg-black border border-zinc-800 rounded-xl h-80">
                        <p className="text-xs font-medium text-zinc-400 mb-3">Revenue by Category</p>
                        <ResponsiveContainer width="100%" height="88%">
                          <BarChart data={promptResult.result.charts[0].data}>
                            <XAxis dataKey="category" stroke="#71717a" fontSize={12} />
                            <YAxis stroke="#71717a" fontSize={12} />
                            <Tooltip />
                            <Bar dataKey="revenue" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="p-4 bg-black border border-zinc-800 rounded-xl h-80">
                        <p className="text-xs font-medium text-zinc-400 mb-3">Revenue by Channel</p>
                        <ResponsiveContainer width="100%" height="88%">
                          <PieChart>
                            <Pie data={promptResult.result.charts[1].data} dataKey="value" nameKey="name" cx="50%" cy="45%" outerRadius={62} label>
                              {promptResult.result.charts[1].data.map((_: any, idx: number) => (
                                <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip />
                            <Legend wrapperStyle={{ fontSize: '11px' }} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </>
                ) : promptResult.intent === 'DOWNLOAD' && promptResult.result ? (
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-emerald-400">{promptResult.result.message}</p>
                      <p className="text-xs text-zinc-400 mt-1">Triggered via natural language prompt</p>
                    </div>
                    <button
                      onClick={() => handleDownload(promptResult.result.type, promptResult.result.format)}
                      className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-4 h-4" /> Download .{promptResult.result.format}
                    </button>
                  </div>
                ) : promptResult.intent === 'UPLOAD_TRIGGER' && promptResult.result ? (
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-blue-400">{promptResult.result.message}</p>
                      <p className="text-xs text-zinc-400 mt-1">Select a .xlsx or .csv file to upsert inventory</p>
                    </div>
                    <label className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold cursor-pointer">
                      <Upload className="w-4 h-4" /> Choose File
                      <input type="file" accept=".xlsx,.csv" onChange={handleExcelUpload} className="hidden" />
                    </label>
                  </div>
                ) : (
                  <div className="bg-black border border-zinc-800 rounded-lg overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-2 border-b border-zinc-800 bg-zinc-900/40">
                      <span className="text-[11px] text-zinc-400">JSON Response</span>
                      <button
                        type="button"
                        onClick={() => handleCopyJson('prompt', promptResult)}
                        className="flex items-center gap-1.5 px-2.5 py-1 bg-zinc-900 border border-zinc-700 hover:border-blue-500/50 rounded-md text-[11px] text-zinc-300 cursor-pointer"
                      >
                        {copiedTarget === 'prompt' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        {copiedTarget === 'prompt' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <pre className="text-xs text-emerald-300 overflow-x-auto p-4 max-h-96">
                      {JSON.stringify(promptResult, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: AGENTIC JSON & MCP */}
        {activeTab === 'agent' && (
          <div className="py-6 space-y-6">
            <div className="p-5 bg-zinc-950 border border-zinc-800 rounded-xl space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <h2 className="text-base font-semibold text-white flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-blue-500" /> Agentic JSON Serving & RBAC Tester
                  </h2>
                  <p className="text-xs text-zinc-400">Test how external AI agents (e.g. Claude) authenticate and read/write JSON.</p>
                </div>
                <select
                  value={agentKey}
                  onChange={(e) => setAgentKey(e.target.value)}
                  className="px-3 py-2 bg-black border border-zinc-800 rounded-lg text-xs text-zinc-200 focus:outline-none focus:border-blue-500"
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
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono border cursor-pointer transition ${
                      agentEndpoint === ep ? 'bg-blue-600/20 border-blue-500 text-blue-300' : 'bg-black border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    GET {ep}
                  </button>
                ))}
              </div>

              {agentLoading ? (
                <div className="bg-black border border-zinc-800 rounded-lg p-8 flex items-center justify-center gap-2.5 text-xs text-zinc-400">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                  Fetching {agentEndpoint}...
                </div>
              ) : agentResponse && (
                <div className="bg-black border border-zinc-800 rounded-lg overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-2 border-b border-zinc-800 bg-zinc-900/40">
                    <span className="text-[11px] text-zinc-400 font-mono">{agentEndpoint} • HTTP {agentResponse.status}</span>
                    <button
                      type="button"
                      onClick={() => handleCopyJson('agent', agentResponse)}
                      className="flex items-center gap-1.5 px-2.5 py-1 bg-zinc-900 border border-zinc-700 hover:border-blue-500/50 rounded-md text-[11px] text-zinc-300 cursor-pointer"
                    >
                      {copiedTarget === 'agent' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      {copiedTarget === 'agent' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="text-xs text-blue-300 p-4 overflow-x-auto max-h-96">
                    {JSON.stringify(agentResponse, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
