import React, { useEffect, useState } from 'react';
import { Shield, RefreshCw } from 'lucide-react';
import { apiRequest } from '../api/client';

interface Props {
  token: string;
}

export const AdminAuditTab: React.FC<Props> = ({ token }) => {
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [agents, setAgents] = useState<Array<Record<string, unknown>>>([]);
  const [logs, setLogs] = useState<Array<Record<string, unknown>>>([]);

  async function loadAll() {
    const [u, a, l] = await Promise.all([
      apiRequest<{ users: Array<Record<string, unknown>> }>('/api/auth/users', token),
      apiRequest<{ agents: Array<Record<string, unknown>> }>('/api/agent/agents', token),
      apiRequest<{ logs: Array<Record<string, unknown>> }>('/api/auth/audit-logs?limit=40', token),
    ]);
    setUsers(u.users);
    setAgents(a.agents);
    setLogs(l.logs);
  }

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  return (
    <div className="space-y-5">
      <div className="grid md:grid-cols-2 gap-5">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
            <Shield className="w-4 h-4 text-orange-600" /> Human RBAC Accounts
          </h3>
          <div className="space-y-2">
            {users.map((u) => (
              <div key={String(u.id)} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 text-xs">
                <div>
                  <div className="font-semibold text-slate-900">{String(u.name)}</div>
                  <div className="font-mono text-slate-500">{String(u.email)}</div>
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-[11px]">
                  {String(u.role)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Registered AI Agents &amp; MCP Clients</h3>
          <div className="space-y-2">
            {agents.map((a) => (
              <div key={String(a.id)} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 text-xs">
                <div>
                  <div className="font-semibold text-slate-900">{String(a.name)}</div>
                  <div className="font-mono text-slate-500">{String(a.agent_id)}</div>
                </div>
                <span className="px-2 py-0.5 rounded bg-orange-100 text-orange-900 font-mono text-[11px]">
                  {String(a.role)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-slate-900">RBAC Security &amp; Audit Trail</h3>
          <button
            onClick={loadAll}
            className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase">
                <th className="py-2 px-3">Time</th>
                <th className="py-2 px-3">Actor</th>
                <th className="py-2 px-3">Role</th>
                <th className="py-2 px-3">Action</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={String(l.id)}>
                  <td className="py-2 px-3 font-mono text-slate-500">{String(l.created_at)}</td>
                  <td className="py-2 px-3 font-mono">{String(l.actor_id)}</td>
                  <td className="py-2 px-3 font-mono">{String(l.actor_role)}</td>
                  <td className="py-2 px-3 font-mono">{String(l.action)}</td>
                  <td className="py-2 px-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        l.status === 'ALLOWED' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                      }`}
                    >
                      {String(l.status)}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-slate-600 truncate max-w-xs">{String(l.details)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
