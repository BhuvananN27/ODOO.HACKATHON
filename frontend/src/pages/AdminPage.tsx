import { useEffect, useState } from 'react';
import { api } from '../api';
import { formatIST } from '../components/Money';
import { StatusBadge } from '../components/StatusBadge';

export function AdminPage() {
  const [tab, setTab] = useState<'config' | 'audit' | 'notifications' | 'users'>('config');
  const [cfg, setCfg] = useState<any[]>([]);
  const [audit, setAudit] = useState<any[]>([]);
  const [notifs, setNotifs] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [msg, setMsg] = useState('');

  async function load() {
    const [c, a, n, u] = await Promise.all([
      api('/api/config'),
      api('/api/audit'),
      api('/api/notifications'),
      api('/api/users'),
    ]);
    setCfg(c.config || []);
    setAudit(a.audit || []);
    setNotifs(n.notifications || []);
    setUsers(u.users || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function saveKey(key: string, rawVal: string) {
    let val: any = rawVal;
    try {
      val = JSON.parse(rawVal);
    } catch {
      val = rawVal;
    }
    await api('/api/config', { method: 'PATCH', body: JSON.stringify({ key, value: val }) });
    setMsg(`Updated config "${key}" (logged in AuditLog).`);
    load();
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Admin, Config, Notifications & Audit</h1>
        <p className="text-xs text-stone-600 mt-0.5">Configuration over code — Bigha factors, GST rate (0%), late fees, thresholds, and immutable audit trail.</p>
      </div>

      {msg && <div className="px-4 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900">{msg}</div>}

      <div className="inline-flex rounded-lg border border-stone-300 bg-white overflow-hidden">
        {(['config', 'notifications', 'audit', 'users'] as const).map((tb) => (
          <button
            key={tb}
            onClick={() => setTab(tb)}
            className={`px-4 py-2 text-xs font-semibold capitalize ${tab === tb ? 'bg-[#14532d] text-white' : 'text-stone-700 hover:bg-stone-100'}`}
          >
            {tb}
          </button>
        ))}
      </div>

      {tab === 'config' && (
        <div className="bg-white rounded-xl border border-stone-200 divide-y divide-stone-100">
          {cfg.map((c) => (
            <ConfigRow key={c.key} item={c} onSave={saveKey} />
          ))}
        </div>
      )}

      {tab === 'notifications' && (
        <div className="bg-white rounded-xl border border-stone-200 divide-y divide-stone-100">
          {notifs.map((n) => (
            <div key={n.id} className="p-3.5 text-xs flex justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-stone-900">{n.template}</span>
                  <StatusBadge status={n.channel} />
                  <span className="text-stone-500">{n.recipient_role} • {n.recipient_phone}</span>
                </div>
                <div className="text-stone-800 mt-1">{n.body}</div>
              </div>
              <div className="text-[11px] text-stone-500 whitespace-nowrap">{formatIST(n.sent_at)}</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white rounded-xl border border-stone-200 overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-[#f3efe6] text-stone-600">
              <tr>
                <th className="px-4 py-2.5 text-left">Time (IST)</th>
                <th className="px-4 py-2.5 text-left">Action</th>
                <th className="px-4 py-2.5 text-left">Entity</th>
                <th className="px-4 py-2.5 text-left">By</th>
                <th className="px-4 py-2.5 text-left">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {audit.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-2 font-mono whitespace-nowrap">{formatIST(a.created_at)}</td>
                  <td className="px-4 py-2 font-semibold">{a.action}</td>
                  <td className="px-4 py-2 font-mono text-stone-500">{a.entity}:{String(a.entity_id).slice(0, 8)}</td>
                  <td className="px-4 py-2">{a.by_user_name}</td>
                  <td className="px-4 py-2 text-stone-600">{a.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'users' && (
        <div className="bg-white rounded-xl border border-stone-200 overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-[#f3efe6] text-stone-600">
              <tr>
                <th className="px-4 py-2.5 text-left">Name</th>
                <th className="px-4 py-2.5 text-left">Role</th>
                <th className="px-4 py-2.5 text-left">Phone</th>
                <th className="px-4 py-2.5 text-left">Email</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-2 font-semibold">{u.name}</td>
                  <td className="px-4 py-2"><StatusBadge status={u.role} /></td>
                  <td className="px-4 py-2 font-mono">{u.phone}</td>
                  <td className="px-4 py-2 font-mono text-stone-500">{u.email}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ConfigRow({ item, onSave }: { item: any; onSave: (k: string, v: string) => void }) {
  const [val, setVal] = useState(JSON.stringify(item.value));
  return (
    <div className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
      <div className="max-w-md">
        <div className="font-mono font-bold text-stone-900">{item.key}</div>
        <div className="text-stone-500 mt-0.5">{item.description}</div>
      </div>
      <div className="flex items-center gap-2">
        <input value={val} onChange={(e) => setVal(e.target.value)} className="w-64 px-2.5 py-1.5 font-mono border border-stone-300 rounded-lg" />
        <button onClick={() => onSave(item.key, val)} className="px-3 py-1.5 rounded-lg bg-[#14532d] text-white font-semibold">
          Save
        </button>
      </div>
    </div>
  );
}
