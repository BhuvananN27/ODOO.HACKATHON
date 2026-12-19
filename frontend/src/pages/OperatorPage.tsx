import { useEffect, useState } from 'react';
import { Phone, MapPin, Play, Square, PauseCircle, Fuel, AlertTriangle, CheckCircle2, Camera, Clock, KeyRound, ExternalLink } from 'lucide-react';
import { api, uploadFile } from '../api';
import { t, type Lang } from '../i18n';
import { formatINR, formatIST } from '../components/Money';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { AgriSVG, pickAgriSVG } from '../components/AgriSVGs';
import { useToast } from '../components/Toast';

export function OperatorPage() {
  const toast = useToast();
  const [lang, setLang] = useState<Lang>('hi');
  const [jobs, setJobs] = useState<any[]>([]);
  const [hours, setHours] = useState<any>(null);

  const [active, setActive] = useState<any>(null);
  const [mode, setMode] = useState<'START' | 'END' | 'CONFIRM' | 'DISPUTE' | 'EVENT' | 'DIESEL' | 'BREAKDOWN' | null>(null);
  const [meter, setMeter] = useState('215');
  const [area, setArea] = useState('4.0');
  const [claimedArea, setClaimedArea] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [pauseMins, setPauseMins] = useState('20');
  const [dieselLitres, setDieselLitres] = useState('');
  const [dieselAmount, setDieselAmount] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [uploading, setUploading] = useState(false);
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');

  async function load() {
    try {
      const [j, h] = await Promise.all([api('/api/operators/me/jobs?all=true'), api('/api/operators/me/hours')]);
      setJobs(j.jobs || []);
      setHours(h);
    } catch (e: any) {
      toast(e.message || 'Failed to load jobs', 'error');
    }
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
      toast(lang === 'hi' ? 'फोटो अपलोड हो गई।' : 'Photo uploaded.', 'success');
    } catch (er: any) {
      toast(er.message || 'Photo upload failed', 'error');
    } finally {
      setUploading(false);
    }
  }

  async function openFarmerLink(jobId: string) {
    try {
      const res = await api<{ path: string }>(`/api/jobs/${jobId}/confirm-link`);
      window.open(res.path, '_blank', 'noopener,noreferrer');
      toast('Opened signed farmer confirmation link.', 'info');
    } catch (e: any) {
      toast(e.message, 'error');
    }
  }

  async function submit() {
    if (!active || !mode) return;
    setErr('');
    try {
      if (mode === 'START') {
        await api(`/api/jobs/${active.id}/start`, { method: 'POST', body: JSON.stringify({ meter_value: Number(meter), photo_url: photoURL }) });
        toast(lang === 'hi' ? 'काम शुरू हो गया!' : 'Job started!', 'success');
      } else if (mode === 'END') {
        const res = await api(`/api/jobs/${active.id}/end`, {
          method: 'POST',
          body: JSON.stringify({ end_meter: Number(meter), area_acres: Number(area), photo_url: photoURL }),
        });
        toast(
          res.flagged
            ? `Flagged for review: ${res.flag_reason}`
            : lang === 'hi'
            ? `काम पूरा! OTP किसान (${res.confirm_sent_to}) को भेजा गया।`
            : `Job ended! 4-digit OTP sent to farmer (${res.confirm_sent_to}).`,
          'success'
        );
      } else if (mode === 'CONFIRM') {
        await api(`/api/jobs/${active.id}/confirm`, {
          method: 'POST',
          body: JSON.stringify({ method: 'OTP', otp: otpInput.trim() }),
        });
        toast(lang === 'hi' ? 'किसान OTP से पुष्टि दर्ज!' : 'Confirmed with farmer OTP!', 'success');
      } else if (mode === 'DISPUTE') {
        if (!note.trim()) {
          setErr('Please enter the actual dispute reason.');
          return;
        }
        await api(`/api/jobs/${active.id}/dispute`, {
          method: 'POST',
          body: JSON.stringify({
            reason: note.trim(),
            farmer_claimed_acres: claimedArea ? Number(claimedArea) : null,
          }),
        });
        toast(lang === 'hi' ? 'विवाद दर्ज — प्रबंधक समीक्षा करेंगे।' : 'Dispute raised for manager review.', 'info');
      } else if (mode === 'EVENT') {
        const mins = Number(pauseMins);
        if (!mins || mins <= 0) {
          setErr('Enter actual pause duration in minutes.');
          return;
        }
        await api(`/api/jobs/${active.id}/events`, {
          method: 'POST',
          body: JSON.stringify({ event_type: 'STUCK', duration_minutes: mins, billable: false, note: note.trim() || 'Machine paused in field' }),
        });
        toast(lang === 'hi' ? `${mins} मिनट की रुकावट दर्ज।` : `Logged ${mins} min pause event.`, 'info');
      } else if (mode === 'DIESEL') {
        if (!dieselLitres || !dieselAmount || Number(dieselLitres) <= 0 || Number(dieselAmount) <= 0) {
          setErr('Enter both actual litres and actual amount paid (₹).');
          return;
        }
        await api(`/api/machines/${active.machine_id}/diesel`, {
          method: 'POST',
          body: JSON.stringify({
            job_id: active.id,
            litres: Number(dieselLitres),
            amount_paise: Math.round(Number(dieselAmount) * 100),
            note: note.trim(),
          }),
        });
        toast(lang === 'hi' ? 'डीजल बिल दर्ज!' : 'Actual diesel log saved!', 'success');
      } else if (mode === 'BREAKDOWN') {
        if (!note.trim()) {
          setErr('Describe the breakdown so mechanic brings right parts.');
          return;
        }
        await api(`/api/machines/${active.machine_id}/breakdown`, {
          method: 'POST',
          body: JSON.stringify({ job_id: active.id, description: note.trim() }),
        });
        toast(lang === 'hi' ? 'मैकेनिक को अलर्ट भेजा गया — काम PAUSED है।' : 'Breakdown reported; job paused for partial billing or reassign.', 'info');
      }
      setMode(null);
      setPhotoURL('');
      setNote('');
      setOtpInput('');
      setClaimedArea('');
      setDieselLitres('');
      setDieselAmount('');
      load();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  return (
    <div className="max-w-xl mx-auto space-y-4">
      {/* Dark Charcoal Header Card matching EQUIRT Wallet/Operator vibe */}
      <div className="flex items-center justify-between bg-[#141619] text-white rounded-3xl p-5 shadow-lg relative overflow-hidden">
        <div className="absolute -right-8 -top-8 w-28 h-28 rounded-full bg-[#F5B700]/20" />
        <div className="relative z-10">
          <div className="text-[10px] font-bold uppercase tracking-widest text-[#F5B700]">Field Operator App</div>
          <h1 className="font-display text-2xl font-bold mt-0.5">{t('todayJobs', lang)}</h1>
          <div className="text-xs text-neutral-300 mt-1 flex items-center gap-1.5 tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[#F5B700]" />
            {t('myHours', lang)}: <b className="text-white">{hours?.hours_worked ?? 0} h</b> · <span className="text-[#F5B700] font-bold">{formatINR(hours?.estimated_pay_paise)}</span>
          </div>
        </div>
        <button
          onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')}
          className="relative z-10 px-3.5 py-2 rounded-full bg-[#F5B700] text-[#141619] font-bold text-xs shadow-sm"
        >
          {lang === 'hi' ? 'EN' : 'हिंदी'}
        </button>
      </div>

      {jobs.length === 0 ? (
        <div className="bg-white rounded-3xl border border-black/10 p-10 text-center text-sm text-neutral-500">
          {lang === 'hi' ? 'आज कोई काम असाइन नहीं है।' : 'No active jobs assigned right now.'}
        </div>
      ) : (
        <div className="space-y-3.5">
          {jobs.map((j) => (
            <div key={j.id} className="bg-white rounded-3xl border border-black/10 p-4 shadow-sm space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <StatusBadge status={j.status} />
                    <span className="text-[11px] font-mono font-semibold text-neutral-400">{j.machine_code} {j.implement_code && `+ ${j.implement_code}`}</span>
                  </div>
                  <div className="font-display text-lg font-bold text-[#141619] truncate">{j.farmer_name}</div>
                  <div className="text-xs text-neutral-600">{j.village_name} • {j.field_label} (<b>{j.field_acres}</b> ac)</div>
                  <div className="text-xs font-bold text-[#141619] mt-1">{lang === 'hi' ? j.product_name_hi : j.product_name}</div>
                  <div className="text-[11px] text-neutral-400">{formatIST(j.planned_start)}</div>
                </div>
                <div className="w-20 h-14 rounded-2xl bg-[#FFF9E6] border border-[#F5B700]/30 p-1.5 shrink-0">
                  <AgriSVG kind={pickAgriSVG(j.product_code)} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <a href={`tel:${j.farmer_phone}`} className="flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#FAF8F5] border border-black/10 text-[#141619] font-bold text-xs">
                  <Phone className="w-3.5 h-3.5" /> {t('callFarmer', lang)}
                </a>
                <a href={`https://maps.google.com/?q=${j.lat || 22.8},${j.lng || 75.8}`} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#FAF8F5] border border-black/10 text-[#141619] font-bold text-xs">
                  <MapPin className="w-3.5 h-3.5 text-[#F5B700]" /> {t('navigate', lang)}
                </a>
              </div>

              {['PLANNED', 'DISPATCHED'].includes(j.status) && (
                <button
                  onClick={() => { setActive(j); setMode('START'); setMeter(String(j.start_meter || 215)); setErr(''); }}
                  className="w-full flex items-center justify-center gap-2 py-3.5 rounded-full bg-[#141619] text-[#F5B700] font-bold text-sm hover:bg-neutral-800 transition-colors"
                >
                  <Play className="w-4 h-4 fill-[#F5B700]" /> {t('startJob', lang)}
                </button>
              )}

              {['STARTED', 'PAUSED'].includes(j.status) && (
                <div className="space-y-2">
                  <button
                    onClick={() => { setActive(j); setMode('END'); setMeter(String((j.start_meter || 215) + 2)); setArea(String(j.field_acres || '')); setErr(''); }}
                    className="w-full flex items-center justify-center gap-2 py-3.5 rounded-full bg-[#F5B700] hover:bg-[#FFC107] text-[#141619] font-bold text-sm"
                  >
                    <Square className="w-4 h-4 fill-[#141619]" /> {t('endJob', lang)}
                  </button>
                  <div className="grid grid-cols-3 gap-2">
                    <button onClick={() => { setActive(j); setMode('EVENT'); setErr(''); }} className="flex flex-col items-center p-2.5 rounded-2xl bg-[#FFF9E6] border border-[#F5B700]/40 text-[#141619] text-[11px] font-bold">
                      <PauseCircle className="w-4 h-4 mb-1" /> {t('stuckPause', lang)}
                    </button>
                    <button onClick={() => { setActive(j); setMode('DIESEL'); setErr(''); }} className="flex flex-col items-center p-2.5 rounded-2xl bg-[#FAF8F5] border border-black/10 text-[#141619] text-[11px] font-bold">
                      <Fuel className="w-4 h-4 mb-1" /> {t('addDiesel', lang)}
                    </button>
                    <button onClick={() => { setActive(j); setMode('BREAKDOWN'); setErr(''); }} className="flex flex-col items-center p-2.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-[11px] font-bold">
                      <AlertTriangle className="w-4 h-4 mb-1" /> {t('reportBreakdown', lang)}
                    </button>
                  </div>
                </div>
              )}

              {j.status === 'ENDED' && (
                <div className="space-y-2.5 p-3.5 rounded-2xl bg-[#FFF9E6] border border-[#F5B700]/50">
                  <div className="flex items-center justify-between text-xs font-bold text-[#141619]">
                    <span>{j.area_recorded} acres · Meter {j.start_meter} → {j.end_meter} h</span>
                    <button onClick={() => openFarmerLink(j.id)} className="inline-flex items-center gap-1 underline text-[11px]">
                      Farmer Link <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => { setActive(j); setMode('CONFIRM'); setOtpInput(''); setErr(''); }}
                      className="flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-[#141619] text-[#F5B700] font-bold text-xs"
                    >
                      <KeyRound className="w-3.5 h-3.5" /> Enter Farmer OTP
                    </button>
                    <button
                      onClick={() => { setActive(j); setMode('DISPUTE'); setClaimedArea(''); setNote(''); setErr(''); }}
                      className="py-2.5 rounded-full bg-rose-100 border border-rose-300 text-rose-900 font-bold text-xs"
                    >
                      {t('disputeWork', lang)}
                    </button>
                  </div>
                  <div className="text-[10px] text-neutral-600 text-center">
                    Mock SMS OTP sent to farmer ({j.farmer_phone}) — view inside Admin → Notifications for demo testing.
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={!!mode && !!active} title={mode ? `${mode} — ${active?.farmer_name}` : ''} onClose={() => setMode(null)}>
        <div className="space-y-3 text-sm">
          {(mode === 'START' || mode === 'END') && (
            <>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  {mode === 'START' ? t('startMeter', lang) : t('endMeter', lang)}
                </label>
                <input type="number" step="0.1" value={meter} onChange={(e) => setMeter(e.target.value)} className="w-full px-4 py-3 text-lg font-display font-bold bg-[#FAF8F5] border border-black/15 rounded-xl tabular-nums" />
              </div>
              {mode === 'END' && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">{t('areaCovered', lang)}</label>
                  <input type="number" step="0.1" value={area} onChange={(e) => setArea(e.target.value)} className="w-full px-4 py-3 text-lg font-display font-bold bg-[#FAF8F5] border border-black/15 rounded-xl tabular-nums" />
                </div>
              )}
              <label className="flex items-center justify-center gap-2 p-3 rounded-xl border-2 border-dashed border-black/20 cursor-pointer hover:bg-[#FFF9E6] text-xs font-bold">
                <Camera className="w-4 h-4" />
                {uploading ? 'Uploading...' : photoURL ? 'Photo Attached ✓' : t('fieldPhoto', lang)}
                <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFile} />
              </label>
            </>
          )}

          {mode === 'CONFIRM' && (
            <>
              <div className="p-3 rounded-xl bg-[#FFF9E6] border border-[#F5B700]/40 text-xs text-[#141619] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Ask the farmer for the 4-digit OTP sent via SMS to confirm <b>{active?.area_recorded} acres</b>. (Operator cannot self-confirm without proof.)</span>
              </div>
              <input
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                maxLength={6}
                placeholder="4-digit OTP"
                className="w-full px-4 py-3 text-center text-2xl font-display font-bold tracking-[0.4em] bg-[#FAF8F5] border border-black/15 rounded-xl tabular-nums"
              />
            </>
          )}

          {mode === 'DISPUTE' && (
            <>
              <input type="number" step="0.1" value={claimedArea} onChange={(e) => setClaimedArea(e.target.value)} placeholder="Farmer's claimed acres (optional)" className="w-full px-3 py-2.5 bg-[#FAF8F5] border border-black/15 rounded-xl" />
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Actual reason farmer disagrees (required)" className="w-full px-3 py-2.5 bg-[#FAF8F5] border border-black/15 rounded-xl" />
            </>
          )}

          {mode === 'EVENT' && (
            <>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500">Actual Pause Duration (minutes)</label>
              <input type="number" min={1} value={pauseMins} onChange={(e) => setPauseMins(e.target.value)} className="w-full px-3 py-2.5 bg-[#FAF8F5] border border-black/15 rounded-xl tabular-nums" />
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Cause (e.g., stuck in wet mud)" className="w-full px-3 py-2.5 bg-[#FAF8F5] border border-black/15 rounded-xl" />
            </>
          )}

          {mode === 'DIESEL' && (
            <>
              <input type="number" step="0.1" value={dieselLitres} onChange={(e) => setDieselLitres(e.target.value)} placeholder="Actual litres filled" className="w-full px-3 py-2.5 bg-[#FAF8F5] border border-black/15 rounded-xl tabular-nums" />
              <input type="number" step="1" value={dieselAmount} onChange={(e) => setDieselAmount(e.target.value)} placeholder="Actual total paid (₹)" className="w-full px-3 py-2.5 bg-[#FAF8F5] border border-black/15 rounded-xl tabular-nums" />
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Pump / receipt note" className="w-full px-3 py-2.5 bg-[#FAF8F5] border border-black/15 rounded-xl" />
            </>
          )}

          {mode === 'BREAKDOWN' && (
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Describe fault (job will PAUSE so partial work can still be billed)" className="w-full px-3 py-2.5 bg-[#FAF8F5] border border-black/15 rounded-xl" />
          )}

          {err && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-semibold">{err}</div>}
          <button onClick={submit} className="w-full py-3.5 rounded-full bg-[#141619] text-[#F5B700] font-bold text-sm hover:bg-neutral-800 transition-colors">
            {t('save', lang)}
          </button>
        </div>
      </Modal>
    </div>
  );
}
