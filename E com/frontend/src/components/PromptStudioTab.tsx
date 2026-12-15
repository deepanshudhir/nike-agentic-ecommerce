import React, { useState } from 'react';
import { Sparkles, Play, Download, BarChart2, Database, FileSpreadsheet, AlertTriangle } from 'lucide-react';
import { apiRequest, getDownloadUrl } from '../api/client';
import { DashboardResponse, HumanRole } from '../types';
import { DynamicChart } from './DynamicChart';

interface Props {
  token: string;
  role: HumanRole;
  onInventoryChanged: () => void;
}

export const PromptStudioTab: React.FC<Props> = ({ token, role, onInventoryChanged }) => {
  const [mode, setMode] = useState<'crud' | 'dashboard' | 'transfer'>(role === 'ANALYST' ? 'dashboard' : 'crud');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [crudResult, setCrudResult] = useState<Record<string, unknown> | null>(null);
  const [dashResult, setDashResult] = useState<DashboardResponse | null>(null);
  const [transferResult, setTransferResult] = useState<{ intent: Record<string, unknown>; downloadUrl?: string } | null>(
    null
  );

  const examples: Record<'crud' | 'dashboard' | 'transfer', string[]> = {
    crud: [
      'Show all Running shoes with low stock',
      'Add Nike Air Max Pulse SKU NK-AMP-101 Running $150 40 units',
      'Update stock of NK-AJ1-CHI to 60',
      'Delete SKU NK-AMP-101',
    ],
    dashboard: [
      'Show revenue by channel and stock units by category',
      'Show sales revenue by region and inventory value by category',
    ],
    transfer: [
      'Download low stock Nike inventory as CSV',
      'Export Nike sales report to Excel',
      'Download full Nike inventory as XLSX',
    ],
  };

  async function runPrompt(customText?: string) {
    const text = (customText ?? prompt).trim();
    if (!text) return;
    if (customText) setPrompt(customText);

    setLoading(true);
    setError('');
    try {
      if (mode === 'crud') {
        const res = await apiRequest<Record<string, unknown>>('/api/prompt/crud', token, {
          method: 'POST',
          body: JSON.stringify({ prompt: text }),
        });
        setCrudResult(res);
        onInventoryChanged();
      } else if (mode === 'dashboard') {
        const res = await apiRequest<DashboardResponse>('/api/prompt/dashboard', token, {
          method: 'POST',
          body: JSON.stringify({ prompt: text }),
        });
        setDashResult(res);
      } else {
        const res = await apiRequest<{ intent: Record<string, unknown>; downloadUrl?: string }>(
          '/api/prompt/transfer',
          token,
          {
            method: 'POST',
            body: JSON.stringify({ prompt: text }),
          }
        );
        setTransferResult(res);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-orange-100 text-orange-700">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Google Gemini Prompt Studio</h2>
              <p className="text-xs text-slate-500">
                Natural-language CRUD, on-demand BI dashboards, and Excel/CSV exports with strict RBAC ({role}).
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 p-1 bg-slate-50">
            <button
              onClick={() => setMode('crud')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 cursor-pointer ${
                mode === 'crud' ? 'bg-slate-950 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Database className="w-3.5 h-3.5" /> Prompt CRUD
            </button>
            <button
              onClick={() => setMode('dashboard')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 cursor-pointer ${
                mode === 'dashboard' ? 'bg-slate-950 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart2 className="w-3.5 h-3.5" /> Prompt Dashboards
            </button>
            <button
              onClick={() => setMode('transfer')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 cursor-pointer ${
                mode === 'transfer' ? 'bg-slate-950 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Prompt Exports
            </button>
          </div>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && runPrompt()}
            placeholder={
              mode === 'crud'
                ? 'e.g. "Update stock of NK-AJ1-CHI to 60" or "Show all Running shoes"'
                : mode === 'dashboard'
                  ? 'e.g. "Show sales revenue by region and stock value by category"'
                  : 'e.g. "Download low stock Nike inventory as CSV"'
            }
            className="flex-1 px-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          <button
            onClick={() => runPrompt()}
            disabled={loading}
            className="px-5 py-2.5 bg-slate-950 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Play className="w-4 h-4" /> {loading ? 'Running...' : 'Execute'}
          </button>
        </div>

        <div className="flex flex-wrap gap-2 mt-3">
          {examples[mode].map((ex) => (
            <button
              key={ex}
              onClick={() => runPrompt(ex)}
              className="text-xs px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              {ex}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {mode === 'crud' && crudResult && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 mb-2">Prompt CRUD Execution Result</h3>
          <pre className="text-xs bg-slate-950 text-slate-100 p-4 rounded-lg overflow-auto max-h-96">
            {JSON.stringify(crudResult, null, 2)}
          </pre>
        </div>
      )}

      {mode === 'dashboard' && dashResult && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-lg font-bold text-slate-900">{dashResult.intent.title}</h3>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                engine: {dashResult.intent.engine}
              </span>
            </div>
            <p className="text-sm text-slate-600 mb-4">{dashResult.intent.summary}</p>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                <DynamicChart
                  chartType={dashResult.intent.chartType}
                  data={dashResult.primaryData}
                  xKey={dashResult.intent.xKey}
                  yKey={dashResult.intent.yKey}
                />
              </div>
              {dashResult.secondaryData.length > 0 && dashResult.intent.secondaryXKey && dashResult.intent.secondaryYKey && (
                <div className="p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    {dashResult.intent.secondaryTitle}
                  </h4>
                  <DynamicChart
                    chartType={dashResult.intent.secondaryChartType || 'pie'}
                    data={dashResult.secondaryData}
                    xKey={dashResult.intent.secondaryXKey}
                    yKey={dashResult.intent.secondaryYKey}
                  />
                </div>
              )}
            </div>

            {dashResult.intent.insights?.length > 0 && (
              <div className="mt-4 p-4 rounded-lg bg-orange-50 border border-orange-100">
                <h4 className="text-xs font-bold uppercase tracking-wider text-orange-900 mb-1.5">AI Insights</h4>
                <ul className="list-disc list-inside text-sm text-orange-950 space-y-1">
                  {dashResult.intent.insights.map((ins, i) => (
                    <li key={i}>{ins}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {mode === 'transfer' && transferResult && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Prompt Export / Transfer Result</h3>
          <p className="text-sm text-slate-600">{String(transferResult.intent.explanation || '')}</p>
          {transferResult.downloadUrl && (
            <a
              href={getDownloadUrl(transferResult.downloadUrl, token)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
            >
              <Download className="w-4 h-4" /> Download Generated File
            </a>
          )}
        </div>
      )}
    </div>
  );
};
