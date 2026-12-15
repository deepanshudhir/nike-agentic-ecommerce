import React, { useState } from 'react';
import { Download, Upload, Plus, Trash2, Search, Lock } from 'lucide-react';
import { apiRequest, getDownloadUrl } from '../api/client';
import { HumanRole, Product } from '../types';

interface Props {
  token: string;
  role: HumanRole;
  products: Product[];
  onRefresh: () => void;
}

export const InventoryTab: React.FC<Props> = ({ token, role, products, onRefresh }) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newSku, setNewSku] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Running');
  const [newPrice, setNewPrice] = useState('150');
  const [newStock, setNewStock] = useState('30');
  const [newWarehouse, setNewWarehouse] = useState('WH-NA-01');

  const canWrite = role === 'ADMIN' || role === 'INVENTORY_MANAGER';
  const canDelete = role === 'ADMIN';

  const filtered = products.filter((p) => {
    if (category !== 'ALL' && p.category.toLowerCase() !== category.toLowerCase()) return false;
    if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.colorway.toLowerCase().includes(q);
    }
    return true;
  });

  async function adjustStock(sku: string, delta: number) {
    setMessage(null);
    try {
      await apiRequest(`/api/products/${encodeURIComponent(sku)}/adjust-stock`, token, {
        method: 'POST',
        body: JSON.stringify({ delta }),
      });
      setMessage({ type: 'ok', text: `Adjusted ${sku} by ${delta > 0 ? `+${delta}` : delta} units.` });
      onRefresh();
    } catch (err) {
      setMessage({ type: 'err', text: (err as Error).message });
    }
  }

  async function deleteProduct(sku: string) {
    setMessage(null);
    try {
      await apiRequest(`/api/products/${encodeURIComponent(sku)}`, token, { method: 'DELETE' });
      setMessage({ type: 'ok', text: `Deleted SKU ${sku}.` });
      onRefresh();
    } catch (err) {
      setMessage({ type: 'err', text: (err as Error).message });
    }
  }

  async function handleAddProduct(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      await apiRequest('/api/products', token, {
        method: 'POST',
        body: JSON.stringify({
          sku: newSku,
          name: newName,
          category: newCategory,
          price: Number(newPrice),
          stock_qty: Number(newStock),
          warehouse_location: newWarehouse,
        }),
      });
      setShowAdd(false);
      setNewSku('');
      setNewName('');
      setMessage({ type: 'ok', text: `Added ${newName} (${newSku.toUpperCase()}).` });
      onRefresh();
    } catch (err) {
      setMessage({ type: 'err', text: (err as Error).message });
    }
  }

  async function handleExcelUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setMessage(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiRequest<{ created: number; updated: number; skipped: number }>(
        '/api/excel/upload',
        token,
        { method: 'POST', body: fd }
      );
      setMessage({
        type: 'ok',
        text: `Excel import complete: ${res.created} created, ${res.updated} updated, ${res.skipped} skipped.`,
      });
      onRefresh();
    } catch (err) {
      setMessage({ type: 'err', text: (err as Error).message });
    } finally {
      e.target.value = '';
    }
  }

  const statusBadge = (s: Product['status']) => {
    if (s === 'ACTIVE') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (s === 'LOW_STOCK') return 'bg-amber-50 text-amber-700 border-amber-200';
    if (s === 'OUT_OF_STOCK') return 'bg-red-50 text-red-700 border-red-200';
    return 'bg-slate-100 text-slate-600 border-slate-200';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative min-w-[220px] flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search Nike SKU, model, colorway..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="ALL">All Categories</option>
            <option value="Running">Running</option>
            <option value="Basketball">Basketball</option>
            <option value="Lifestyle">Lifestyle</option>
            <option value="Training">Training</option>
            <option value="Football">Football</option>
            <option value="Apparel">Apparel</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active</option>
            <option value="LOW_STOCK">Low Stock</option>
            <option value="OUT_OF_STOCK">Out of Stock</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={getDownloadUrl('/api/excel/download?type=inventory&format=xlsx', token)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
          >
            <Download className="w-3.5 h-3.5" /> Export XLSX
          </a>
          <a
            href={getDownloadUrl('/api/excel/download?type=inventory&format=csv', token)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </a>
          {canWrite ? (
            <>
              <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-orange-200 bg-orange-50 hover:bg-orange-100 text-orange-800 cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Upload Excel/CSV
                <input type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelUpload} className="hidden" />
              </label>
              <button
                onClick={() => setShowAdd(!showAdd)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-950 hover:bg-slate-800 text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Nike SKU
              </button>
            </>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-500 text-xs">
              <Lock className="w-3.5 h-3.5" /> Read-Only ({role})
            </span>
          )}
        </div>
      </div>

      {message && (
        <div
          className={`p-3 rounded-xl text-sm border ${
            message.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {message.text}
        </div>
      )}

      {showAdd && canWrite && (
        <form
          onSubmit={handleAddProduct}
          className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs grid sm:grid-cols-6 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">SKU</label>
            <input
              required
              placeholder="NK-ZEG-01"
              value={newSku}
              onChange={(e) => setNewSku(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Product Name</label>
            <input
              required
              placeholder="Nike Zegama 2 Trail"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option>Running</option>
              <option>Basketball</option>
              <option>Lifestyle</option>
              <option>Training</option>
              <option>Football</option>
              <option>Apparel</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Price ($)</label>
            <input
              type="number"
              required
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex gap-2">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Stock</label>
              <input
                type="number"
                required
                value={newStock}
                onChange={(e) => setNewStock(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              Save
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4">Nike Product</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Warehouse</th>
                <th className="py-3 px-4 text-right">Price</th>
                <th className="py-3 px-4 text-right">Stock</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((p) => (
                <tr key={p.sku} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-700">{p.sku}</td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">{p.name}</div>
                    <div className="text-xs text-slate-500">
                      {p.colorway} · {p.gender}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-600">{p.category}</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-500">{p.warehouse_location}</td>
                  <td className="py-3 px-4 text-right font-semibold">${p.price.toFixed(2)}</td>
                  <td className="py-3 px-4 text-right font-mono font-semibold">{p.stock_qty}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${statusBadge(p.status)}`}>
                      {p.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {canWrite && (
                        <>
                          <button
                            onClick={() => adjustStock(p.sku, -5)}
                            className="px-2 py-1 text-xs font-semibold rounded border border-slate-200 hover:bg-slate-100 cursor-pointer"
                          >
                            -5
                          </button>
                          <button
                            onClick={() => adjustStock(p.sku, 10)}
                            className="px-2 py-1 text-xs font-semibold rounded border border-slate-200 hover:bg-slate-100 cursor-pointer"
                          >
                            +10
                          </button>
                        </>
                      )}
                      {canDelete && (
                        <button
                          onClick={() => deleteProduct(p.sku)}
                          title="Delete SKU (Admin only)"
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {!canWrite && <span className="text-xs text-slate-400">—</span>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
