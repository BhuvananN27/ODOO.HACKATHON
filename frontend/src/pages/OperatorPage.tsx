import { useEffect, useState } from 'react';
import { Phone, MapPin, Play, Square, PauseCircle, Fuel, AlertTriangle, CheckCircle2, Camera, Clock } from 'lucide-react';
import { api, uploadFile } from '../api';
import { t, type Lang } from '../i18n';
import { formatINR, formatIST } from '../components/Money';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';

export function OperatorPage() {
  const [lang, setLang] = useState<Lang>('hi');
  const [jobs, setJobs] = useState<any[]>([]);
  const [hours, setHours] = useState<any>(null);
  const [msg, setMsg] = useState('');

  const [active, setActive] = useState<any>(null);
  const [mode, setMode] = useState<'START' | 'END' | 'CONFIRM' | 'EVENT' | 'DIESEL' | 'BREAKDOWN' | null>(null);
  const [meter, setMeter] = useState('215');
  const [area, setArea] = useState('4.0');
  const [photoURL, setPhotoURL] = useState('');
  const [uploading, setUploading] = useState(false);
  const [note, setNote] = useState('');
  const [litres, setLitres] = useState('15');
  const [err, setErr] = useState('');

  async function load() {
    const [j, h] = await Promise.all([api('/api/operators/me/jobs'), api('/api/operators/me/hours')]);
    setJobs(j.jobs || []);
    setHours(h);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setUploading(true);
    try {
      const url = await uploadFile(f);
      setPhotoURL(url);
    } finally {
      setUploading(false);
    }
  }

  async function submit() {
    if (!active || !mode) return;
    setErr('');
    try {
      if (mode === 'START') {
        await api(`/api/jobs/${active.id}/start`, { method: 'POST', body: JSON.stringify({ meter_value: Number(meter), photo_url: photoURL }) });
        setMsg(lang === 'hi' ? 'काम शुरू हो गया!' : 'Job started!');
      } else if (mode === 'END') {
        const res = await api(`/api/jobs/${active.id}/end`, {
          method: 'POST',
          body: JSON.stringify({ end_meter: Number(meter), area_acres: Number(area), photo_url: photoURL }),
        });
        setMsg(res.flagged ? `Flagged for review: ${res.flag_reason}` : lang === 'hi' ? 'काम पूरा — अब किसान पुष्टि करें।' : 'Job ended — ask farmer to confirm.');
      } else if (mode === 'EVENT') {
        await api(`/api/jobs/${active.id}/events`, { method: 'POST', body: JSON.stringify({ event_type: 'STUCK', duration_minutes: 30, billable: false, note: note || 'Stuck in wet soil' }) });
        setMsg(lang === 'hi' ? 'गैर-बिल योग्य घटना दर्ज।' : 'Non-billable pause logged.');
      } else if (mode === 'DIESEL') {
        await api(`/api/machines/${active.machine_id}/diesel`, { method: 'POST', body: JSON.stringify({ job_id: active.id, litres: Number(litres), amount_paise: Math.round(Number(litres) * 9500), note }) });
        setMsg(lang === 'hi' ? 'डीजल दर्ज।' : 'Diesel logged.');
      } else if (mode === 'BREAKDOWN') {
        await api(`/api/machines/${active.machine_id}/breakdown`, { method: 'POST', body: JSON.stringify({ job_id: active.id, description: note || 'Breakdown in field' }) });
        setMsg(lang === 'hi' ? 'मैकेनिक को अलर्ट भेज दिया गया।' : 'Breakdown reported; mechanic alerted.');
      }
      setMode(null);
      setPhotoURL('');
      setNote('');
      load();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  return (
    <div className="max-w-lg mx-auto space-y-4">
      <div className="flex items-center justify-between bg-[#14532d] text-white rounded-2xl p-4 shadow-sm">
        <div>
          <h1 className="text-xl font-extrabold">{t('todayJobs', lang)}</h1>
          <div className="text-xs text-emerald-200 mt-0.5 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            {t('myHours', lang)}: <b>{hours?.hours_worked ?? 0} h</b> ({formatINR(hours?.estimated_pay_paise)})
          </div>
        </div>
        <button
          onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')}
          className="px-3 py-1.5 rounded-lg bg-amber-500 text-stone-950 font-bold text-xs"
        >
          {lang === 'hi' ? 'EN' : 'हिंदी'}
        </button>
      </div>

      {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-sm font-semibold text-emerald-900">{msg}</div>}

      <div className="space-y-3">
        {jobs.map((j) => (
          <div key={j.id} className="bg-white rounded-2xl border-2 border-stone-200 p-4 shadow-sm space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-lg font-extrabold text-stone-900">{j.farmer_name}</div>
                <div className="text-sm text-stone-600">{j.village_name} • {j.field_label} ({j.field_acres} ac)</div>
                <div className="text-xs font-semibold text-[#14532d] mt-1">
                  {lang === 'hi' ? j.product_name_hi : j.product_name} • {j.machine_code} {j.implement_code && `+ ${j.implement_code}`}
                </div>
                <div className="text-[11px] text-stone-500">{formatIST(j.planned_start)}</div>
              </div>
              <StatusBadge status={j.status} />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <a href={`tel:${j.farmer_phone}`} className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-stone-100 text-stone-900 font-bold text-sm">
                <Phone className="w-4 h-4 text-[#14532d]" /> {t('callFarmer', lang)}
              </a>
              <a href={`https://maps.google.com/?q=${j.lat || 22.8},${j.lng || 75.8}`} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-stone-100 text-stone-900 font-bold text-sm">
                <MapPin className="w-4 h-4 text-amber-600" /> {t('navigate', lang)}
              </a>
            </div>

            {['PLANNED', 'DISPATCHED'].includes(j.status) && (
              <button
                onClick={() => { setActive(j); setMode('START'); setMeter(String(j.start_meter || 215)); setErr(''); }}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-[#14532d] text-white font-extrabold text-base"
              >
                <Play className="w-5 h-5" /> {t('startJob', lang)}
              </button>
            )}

            {['STARTED', 'PAUSED'].includes(j.status) && (
              <div className="space-y-2">
                <button
                  onClick={() => { setActive(j); setMode('END'); setMeter(String((j.start_meter || 215) + 2)); setArea(String(j.field_acres || 4)); setErr(''); }}
                  className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-amber-600 text-white font-extrabold text-base"
                >
                  <Square className="w-5 h-5" /> {t('endJob', lang)}
                </button>
                <div className="grid grid-cols-3 gap-2">
                  <button onClick={() => { setActive(j); setMode('EVENT'); setErr(''); }} className="flex flex-col items-center p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
                    <PauseCircle className="w-5 h-5 mb-1" /> {t('stuckPause', lang)}
                  </button>
                  <button onClick={() => { setActive(j); setMode('DIESEL'); setErr(''); }} className="flex flex-col items-center p-2.5 rounded-xl bg-stone-50 border border-stone-200 text-stone-800 text-xs font-bold">
                    <Fuel className="w-5 h-5 mb-1" /> {t('addDiesel', lang)}
                  </button>
                  <button onClick={() => { setActive(j); setMode('BREAKDOWN'); setErr(''); }} className="flex flex-col items-center p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs font-bold">
                    <AlertTriangle className="w-5 h-5 mb-1" /> {t('reportBreakdown', lang)}
                  </button>
                </div>
              </div>
            )}

            {j.status === 'ENDED' && (
              <div className="space-y-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="text-sm font-bold text-emerald-950">
                  {j.area_recorded} acres • Meter {j.start_meter} → {j.end_meter} h
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={async () => {
                      await api(`/api/jobs/${j.id}/confirm`, { method: 'POST', body: JSON.stringify({ method: 'FARMER_TAP' }) });
                      setMsg(lang === 'hi' ? 'किसान पुष्टि दर्ज! अब बिल बन सकता है।' : 'Farmer confirmed! Ready to bill.');
                      load();
                    }}
                    className="flex items-center justify-center gap-1.5 py-3 rounded-xl bg-emerald-700 text-white font-bold text-sm"
                  >
                    <CheckCircle2 className="w-4 h-4" /> {t('confirmWork', lang)}
                  </button>
                  <button
                    onClick={async () => {
                      await api(`/api/jobs/${j.id}/dispute`, { method: 'POST', body: JSON.stringify({ reason: 'Farmer disagreed with recorded area', farmer_claimed_acres: Math.max(1, (j.area_recorded || 4) - 1) }) });
                      setMsg(lang === 'hi' ? 'विवाद दर्ज — प्रबंधक समीक्षा करेंगे।' : 'Dispute raised for manager resolution.');
                      load();
                    }}
                    className="py-3 rounded-xl bg-red-100 border border-red-300 text-red-900 font-bold text-sm"
                  >
                    {t('disputeWork', lang)}
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <Modal open={!!mode && !!active} title={mode ? `${mode} — ${active?.farmer_name}` : ''} onClose={() => setMode(null)}>
        <div className="space-y-3 text-sm">
          {(mode === 'START' || mode === 'END') && (
            <>
              <div>
                <label className="block text-xs font-bold mb-1">{mode === 'START' ? t('startMeter', lang) : t('endMeter', lang)}</label>
                <input type="number" step="0.1" value={meter} onChange={(e) => setMeter(e.target.value)} className="w-full px-3 py-3 text-lg font-mono font-bold border border-stone-300 rounded-xl" />
              </div>
              {mode === 'END' && (
                <div>
                  <label className="block text-xs font-bold mb-1">{t('areaCovered', lang)}</label>
                  <input type="number" step="0.1" value={area} onChange={(e) => setArea(e.target.value)} className="w-full px-3 py-3 text-lg font-mono font-bold border border-stone-300 rounded-xl" />
                </div>
              )}
              <label className="flex items-center justify-center gap-2 p-3 rounded-xl border-2 border-dashed border-stone-300 cursor-pointer hover:bg-stone-50 text-xs font-bold">
                <Camera className="w-4 h-4 text-[#14532d]" />
                {uploading ? 'Uploading...' : photoURL ? 'Photo Attached ✓' : t('fieldPhoto', lang)}
                <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFile} />
              </label>
            </>
          )}
          {mode === 'DIESEL' && (
            <input type="number" value={litres} onChange={(e) => setLitres(e.target.value)} placeholder="Litres" className="w-full px-3 py-3 text-lg font-mono border border-stone-300 rounded-xl" />
          )}
          {(mode === 'EVENT' || mode === 'BREAKDOWN' || mode === 'DIESEL') && (
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Note / reason..." className="w-full px-3 py-2 border border-stone-300 rounded-xl" />
          )}
          {err && <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">{err}</div>}
          <button onClick={submit} className="w-full py-3 rounded-xl bg-[#14532d] text-white font-extrabold text-sm">
            {t('save', lang)}
          </button>
        </div>
      </Modal>
    </div>
  );
}
