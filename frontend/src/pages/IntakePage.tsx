import { useEffect, useState } from 'react';
import { PhoneMissed, Mic, MessageSquare, Footprints, PhoneCall, ArrowRight, Ban, ClockAlert, Plus } from 'lucide-react';
import { api } from '../api';
import { formatIST } from '../components/Money';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import type { MetaData } from '../types';

const CH_ICON: Record<string, any> = {
  MISSED_CALL: PhoneMissed,
  WHATSAPP_VOICE: Mic,
  WHATSAPP_TEXT: MessageSquare,
  CALL: PhoneCall,
  WALK_IN: Footprints,
};

export function IntakePage({ meta }: { meta: MetaData }) {
  const [items, setItems] = useState<any[]>([]);
  const [farmers, setFarmers] = useState<any[]>([]);
  const [msg, setMsg] = useState('');
  const [convertItem, setConvertItem] = useState<any>(null);
  const [farmerFields, setFarmerFields] = useState<any[]>([]);
  const [selectedFarmer, setSelectedFarmer] = useState('');
  const [selectedField, setSelectedField] = useState('');
  const [selectedProduct, setSelectedProduct] = useState('');
  const [crop, setCrop] = useState('Soybean');
  const [sowBy, setSowBy] = useState(() => new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10));
  const [closeItem, setCloseItem] = useState<any>(null);
  const [closeStatus, setCloseStatus] = useState('REJECTED');
  const [closeReason, setCloseReason] = useState('');

  async function load() {
    const [ib, fr] = await Promise.all([api('/api/inbox'), api('/api/farmers')]);
    setItems(ib.items || []);
    setFarmers(fr.farmers || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function simulate(channel: string, phone: string, name: string, raw: string) {
    await api('/api/inbox', {
      method: 'POST',
      body: JSON.stringify({ channel, caller_phone: phone, caller_name: name, raw_content: raw }),
    });
    setMsg(`Simulated ${channel.replace(/_/g, ' ')} added to inbox.`);
    load();
  }

  async function openConvert(item: any) {
    setConvertItem(item);
    setSelectedProduct(meta.products.find((p) => p.code === 'SEED_DRILL')?.id || meta.products[0]?.id || '');
    const match = farmers.find((f) => f.phone === item.caller_phone) || farmers[0];
    if (match) {
      await pickFarmer(match.id);
    }
  }

  async function pickFarmer(id: string) {
    setSelectedFarmer(id);
    const res = await api(`/api/farmers/${id}`);
    const fls = res.fields || [];
    setFarmerFields(fls);
    setSelectedField(fls[0]?.id || '');
    if (fls[0]?.last_crop) setCrop(fls[0].last_crop);
  }

  async function submitConvert() {
    if (!convertItem || !selectedFarmer || !selectedField || !selectedProduct) return;
    await api(`/api/inbox/${convertItem.id}/convert`, {
      method: 'POST',
      body: JSON.stringify({
        farmer_id: selectedFarmer,
        field_id: selectedField,
        product_id: selectedProduct,
        crop,
        sow_by: sowBy,
        notes: convertItem.raw_content,
      }),
    });
    setConvertItem(null);
    setMsg('Inbox item converted to Booking Request and placed in Fair Queue.');
    load();
  }

  async function submitClose() {
    if (!closeItem) return;
    await api(`/api/inbox/${closeItem.id}/close`, {
      method: 'POST',
      body: JSON.stringify({ status: closeStatus, reason: closeReason }),
    });
    setCloseItem(null);
    setCloseReason('');
    setMsg(`Item marked ${closeStatus} (soft state — never deleted).`);
    load();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Unified Intake Inbox</h1>
          <p className="text-xs text-stone-600 mt-0.5">Zero lost requests — missed calls, voice notes, WhatsApp & walk-ins. Items cannot be deleted.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => simulate('MISSED_CALL', '9425000001', 'Bhanwar Singh Patidar', 'Missed call — please call back immediately')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> Simulate Missed Call
          </button>
          <button
            onClick={() => simulate('WHATSAPP_VOICE', '9425000002', 'Ramlal Patidar', 'Voice note (0:28): "Kal subah 6 bigha seed drill bhej dena"')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#14532d] hover:bg-[#166534] text-white text-xs font-semibold"
          >
            <Mic className="w-3.5 h-3.5" /> Simulate Voice Note
          </button>
        </div>
      </div>

      {msg && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900">
          {msg}
        </div>
      )}

      <div className="space-y-2.5">
        {items.map((item) => {
          const Icon = CH_ICON[item.channel] || MessageSquare;
          const isOpen = ['NEW', 'CALLED_BACK', 'TRIAGED'].includes(item.status);
          return (
            <div
              key={item.id}
              className={`bg-white rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4 ${
                item.aging_red ? 'border-red-300 bg-red-50/30' : 'border-stone-200'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${item.aging_red ? 'bg-red-100 text-red-700' : 'bg-stone-100 text-[#14532d]'}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-stone-900">{item.caller_name || item.caller_phone || 'Unknown caller'}</span>
                    <span className="text-xs font-mono text-stone-500">{item.caller_phone}</span>
                    <StatusBadge status={item.status} />
                    {item.aging_red && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 border border-red-300 text-red-800 text-[10px] font-bold">
                        <ClockAlert className="w-3 h-3" /> AGING {Math.floor(item.age_hours)}h+
                      </span>
                    )}
                    {item.channel === 'MISSED_CALL' && item.status === 'NEW' && (
                      <span className="text-[11px] font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">Needs callback</span>
                    )}
                    {item.channel === 'WHATSAPP_VOICE' && item.status === 'NEW' && (
                      <span className="text-[11px] font-semibold text-sky-800 bg-sky-100 px-2 py-0.5 rounded-full">Needs listening</span>
                    )}
                  </div>
                  <p className="text-sm text-stone-700 mt-1">{item.raw_content}</p>
                  <div className="text-[11px] text-stone-500 mt-1">
                    {item.channel.replace(/_/g, ' ')} • Received {formatIST(item.received_at)}
                    {item.resolution_reason && ` • Reason: ${item.resolution_reason}`}
                    {item.linked_request_id && ` • Request #${item.linked_request_id.slice(0, 8)}`}
                  </div>
                </div>
              </div>

              {isOpen && (
                <div className="flex items-center gap-2 shrink-0">
                  {item.channel === 'MISSED_CALL' && item.status === 'NEW' && (
                    <button
                      onClick={async () => {
                        await api(`/api/inbox/${item.id}/callback`, { method: 'POST' });
                        load();
                      }}
                      className="px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-semibold hover:bg-stone-100"
                    >
                      Mark Called Back
                    </button>
                  )}
                  <button
                    onClick={() => openConvert(item)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#14532d] hover:bg-[#166534] text-white text-xs font-semibold"
                  >
                    Convert <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setCloseItem(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-300 hover:bg-stone-100 text-stone-700 text-xs font-semibold"
                  >
                    <Ban className="w-3.5 h-3.5" /> Close
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <Modal open={!!convertItem} title="Convert Inbox Item to Booking Request" subtitle="Returning farmer lookup pre-fills fields saved in canonical acres" onClose={() => setConvertItem(null)}>
        <div className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Farmer</label>
            <select value={selectedFarmer} onChange={(e) => pickFarmer(e.target.value)} className="w-full px-3 py-2 border border-stone-300 rounded-lg">
              {farmers.map((f) => (
                <option key={f.id} value={f.id}>{f.name} ({f.phone}) — {f.village_name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Saved Field (Acres Canonical)</label>
            <select value={selectedField} onChange={(e) => setSelectedField(e.target.value)} className="w-full px-3 py-2 border border-stone-300 rounded-lg">
              {farmerFields.map((fl) => (
                <option key={fl.id} value={fl.id}>
                  {fl.label} — {fl.area_acres} ac ({fl.input_value} {fl.input_unit.toLowerCase()})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Product</label>
              <select value={selectedProduct} onChange={(e) => setSelectedProduct(e.target.value)} className="w-full px-3 py-2 border border-stone-300 rounded-lg">
                {meta.products.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Crop</label>
              <input value={crop} onChange={(e) => setCrop(e.target.value)} className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Sow-by Date (Urgency Window)</label>
            <input type="date" value={sowBy} onChange={(e) => setSowBy(e.target.value)} className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button onClick={() => setConvertItem(null)} className="px-4 py-2 rounded-lg border border-stone-300 text-xs font-semibold">Cancel</button>
            <button onClick={submitConvert} className="px-4 py-2 rounded-lg bg-[#14532d] text-white text-xs font-semibold">Create Request & Queue</button>
          </div>
        </div>
      </Modal>

      <Modal open={!!closeItem} title="Close Inbox Item (No Hard Delete)" onClose={() => setCloseItem(null)}>
        <div className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Resolution Status</label>
            <select value={closeStatus} onChange={(e) => setCloseStatus(e.target.value)} className="w-full px-3 py-2 border border-stone-300 rounded-lg">
              <option value="REJECTED">REJECTED (reason required)</option>
              <option value="DUPLICATE">DUPLICATE</option>
              <option value="EXPIRED">EXPIRED</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Reason</label>
            <textarea value={closeReason} onChange={(e) => setCloseReason(e.target.value)} rows={3} className="w-full px-3 py-2 border border-stone-300 rounded-lg" placeholder="Why is this item closed?" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setCloseItem(null)} className="px-4 py-2 rounded-lg border border-stone-300 text-xs font-semibold">Cancel</button>
            <button onClick={submitClose} className="px-4 py-2 rounded-lg bg-stone-900 text-white text-xs font-semibold">Save Resolution</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
