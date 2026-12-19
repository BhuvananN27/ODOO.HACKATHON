import { useEffect, useState } from 'react';
import { Search, Plus, Users, MapPin } from 'lucide-react';
import { api } from '../api';
import { formatINR } from '../components/Money';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import type { MetaData } from '../types';

export function FarmersPage({ meta }: { meta: MetaData }) {
  const [query, setQuery] = useState('');
  const [farmers, setFarmers] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [ledger, setLedger] = useState<any>(null);
  const [showAddFarmer, setShowAddFarmer] = useState(false);
  const [showAddField, setShowAddField] = useState(false);

  const [newFarmer, setNewFarmer] = useState({ name: '', phone: '', village_id: meta.villages[0]?.id || '', language: 'hi' });
  const [newField, setNewField] = useState({ label: '', input_value: 10, input_unit: 'BIGHA', last_crop: 'Soybean' });

  async function load(q = query) {
    const [fr, gr] = await Promise.all([api(`/api/farmers?q=${encodeURIComponent(q)}`), api('/api/groups')]);
    setFarmers(fr.farmers || []);
    setGroups(gr.groups || []);
  }

  useEffect(() => {
    load('');
  }, []);

  async function openFarmer(id: string) {
    const [prof, lg] = await Promise.all([api(`/api/farmers/${id}`), api(`/api/farmers/${id}/ledger`)]);
    setSelected(prof);
    setLedger(lg);
  }

  async function createFarmer() {
    await api('/api/farmers', { method: 'POST', body: JSON.stringify(newFarmer) });
    setShowAddFarmer(false);
    setNewFarmer({ name: '', phone: '', village_id: meta.villages[0]?.id || '', language: 'hi' });
    load();
  }

  async function createField() {
    if (!selected) return;
    await api(`/api/farmers/${selected.farmer.id}/fields`, {
      method: 'POST',
      body: JSON.stringify({ ...newField, input_value: Number(newField.input_value) }),
    });
    setShowAddField(false);
    openFarmer(selected.farmer.id);
  }

  const previewAcres =
    newField.input_unit === 'BIGHA'
      ? (Number(newField.input_value) * meta.bigha_factor).toFixed(2)
      : newField.input_unit === 'HECTARE'
      ? (Number(newField.input_value) * 2.47105).toFixed(2)
      : Number(newField.input_value).toFixed(2);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Farmers, Fields & Groups</h1>
          <p className="text-xs text-stone-600 mt-0.5">
            District Bigha factor (Indore): <b>{meta.bigha_factor}</b> acre/bigha (configurable). Both original unit and canonical acres are retained.
          </p>
        </div>
        <button onClick={() => setShowAddFarmer(true)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#14532d] text-white text-xs font-semibold">
          <Plus className="w-4 h-4" /> Register Farmer
        </button>
      </div>

      {/* Group Rate Cards */}
      {groups.length > 0 && (
        <div className="grid md:grid-cols-2 gap-3">
          {groups.map((g) => (
            <div key={g.id} className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 font-bold text-sm text-emerald-950">
                  <Users className="w-4 h-4 text-[#14532d]" /> {g.name}
                </div>
                <div className="text-xs text-emerald-800 mt-0.5">
                  Leader: {g.leader_name} • {g.member_count} families • Valid {g.valid_from} to {g.valid_to}
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-white border border-emerald-300 text-[11px] font-semibold text-emerald-900">
                {g.rate_card_name || 'Standard'}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-stone-400" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              load(e.target.value);
            }}
            placeholder="Lookup returning farmer by phone, name, or village..."
            className="w-full pl-9 pr-3 py-2 border border-stone-300 rounded-lg bg-white text-sm"
          />
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-xl border border-stone-200 overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-[#f3efe6] border-b border-stone-200 text-stone-600">
              <tr>
                <th className="px-4 py-2.5 text-left">Farmer</th>
                <th className="px-4 py-2.5 text-left">Village</th>
                <th className="px-4 py-2.5 text-left">Group</th>
                <th className="px-4 py-2.5 text-right">Dues</th>
                <th className="px-4 py-2.5 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {farmers.map((f) => (
                <tr
                  key={f.id}
                  onClick={() => openFarmer(f.id)}
                  className={`cursor-pointer hover:bg-emerald-50/40 ${selected?.farmer?.id === f.id ? 'bg-emerald-50' : ''}`}
                >
                  <td className="px-4 py-2.5">
                    <div className="font-semibold text-stone-900">{f.name}</div>
                    <div className="font-mono text-[11px] text-stone-500">{f.phone} • {f.field_count} field(s)</div>
                  </td>
                  <td className="px-4 py-2.5">{f.village_name}</td>
                  <td className="px-4 py-2.5">{f.group_name ? <span className="text-emerald-800 font-semibold">{f.group_name}</span> : '—'}</td>
                  <td className={`px-4 py-2.5 text-right font-mono font-bold ${f.dues_paise > 0 ? 'text-amber-800' : 'text-stone-400'}`}>
                    {formatINR(f.dues_paise)}
                  </td>
                  <td className="px-4 py-2.5"><StatusBadge status={f.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Profile & Ledger Side Panel */}
        <div className="bg-white rounded-xl border border-stone-200 p-5">
          {!selected ? (
            <div className="text-xs text-stone-500 text-center py-12">Select a farmer to view fields, bigha→acre conversions, history, and ledger.</div>
          ) : (
            <div className="space-y-4">
              <div>
                <h2 className="font-bold text-base text-stone-900">{selected.farmer.name}</h2>
                <div className="text-xs text-stone-500 flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5" /> {selected.farmer.village_name} • {selected.farmer.phone}
                </div>
                <div className="mt-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 flex justify-between items-center text-xs">
                  <span>Ledger Balance Due</span>
                  <span className="font-mono font-extrabold text-amber-900">{formatINR(ledger?.balance_paise)}</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-stone-600">Fields (Acres Canonical)</h3>
                  <button onClick={() => setShowAddField(true)} className="text-[11px] font-semibold text-[#14532d] hover:underline">+ Add Field</button>
                </div>
                <div className="space-y-1.5">
                  {selected.fields.map((fl: any) => (
                    <div key={fl.id} className="p-2.5 rounded-lg bg-stone-50 border border-stone-200 text-xs">
                      <div className="font-semibold text-stone-900">{fl.label}</div>
                      <div className="text-stone-600">
                        <b>{fl.area_acres} acres</b> (saved from {fl.input_value} {fl.input_unit.toLowerCase()}
                        {fl.bigha_factor_used ? ` × ${fl.bigha_factor_used}` : ''}) • {fl.last_crop}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {ledger && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wide text-stone-600 mb-1.5">Aging Buckets</h3>
                  <div className="grid grid-cols-4 gap-1.5 text-center text-[10px]">
                    {Object.entries(ledger.aging).map(([k, v]: any) => (
                      <div key={k} className="p-1.5 rounded bg-stone-50 border border-stone-200">
                        <div className="text-stone-500">{k}d</div>
                        <div className="font-mono font-bold text-stone-900">{formatINR(v)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {ledger?.entries?.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wide text-stone-600 mb-1.5">Running Ledger</h3>
                  <div className="space-y-1 max-h-48 overflow-y-auto text-[11px]">
                    {ledger.entries.map((e: any) => (
                      <div key={e.id} className="flex justify-between p-1.5 rounded border border-stone-100">
                        <span className="truncate pr-2">{e.description}</span>
                        <span className={`font-mono font-semibold shrink-0 ${e.debit_paise > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                          {e.debit_paise > 0 ? `+${formatINR(e.debit_paise)}` : `−${formatINR(e.credit_paise)}`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <Modal open={showAddFarmer} title="Register New Farmer" onClose={() => setShowAddFarmer(false)}>
        <div className="space-y-3 text-sm">
          <input value={newFarmer.name} onChange={(e) => setNewFarmer({ ...newFarmer, name: e.target.value })} placeholder="Full name" className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
          <input value={newFarmer.phone} onChange={(e) => setNewFarmer({ ...newFarmer, phone: e.target.value })} placeholder="10-digit phone (unique)" className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
          <select value={newFarmer.village_id} onChange={(e) => setNewFarmer({ ...newFarmer, village_id: e.target.value })} className="w-full px-3 py-2 border border-stone-300 rounded-lg">
            {meta.villages.map((v) => <option key={v.id} value={v.id}>{v.name} ({v.district})</option>)}
          </select>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setShowAddFarmer(false)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
            <button onClick={createFarmer} className="px-4 py-2 rounded-lg bg-[#14532d] text-white text-xs font-semibold">Save Farmer</button>
          </div>
        </div>
      </Modal>

      <Modal open={showAddField} title="Add Field (Auto-Convert to Acres)" onClose={() => setShowAddField(false)}>
        <div className="space-y-3 text-sm">
          <input value={newField.label} onChange={(e) => setNewField({ ...newField, label: e.target.value })} placeholder="Field label (e.g., Nadi wala khet)" className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
          <div className="grid grid-cols-2 gap-2">
            <input type="number" step="0.1" value={newField.input_value} onChange={(e) => setNewField({ ...newField, input_value: Number(e.target.value) })} className="px-3 py-2 border border-stone-300 rounded-lg" />
            <select value={newField.input_unit} onChange={(e) => setNewField({ ...newField, input_unit: e.target.value })} className="px-3 py-2 border border-stone-300 rounded-lg">
              <option value="BIGHA">Bigha</option>
              <option value="ACRE">Acre</option>
              <option value="HECTARE">Hectare</option>
            </select>
          </div>
          <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
            Stored canonically as: <b>{previewAcres} acres</b> (original {newField.input_value} {newField.input_unit.toLowerCase()} preserved for audit).
          </div>
          <input value={newField.last_crop} onChange={(e) => setNewField({ ...newField, last_crop: e.target.value })} placeholder="Last crop" className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setShowAddField(false)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
            <button onClick={createField} className="px-4 py-2 rounded-lg bg-[#14532d] text-white text-xs font-semibold">Save Field</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
