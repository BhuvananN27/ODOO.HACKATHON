import { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { formatINR } from '../components/Money';
import { type Lang } from '../i18n';

export function FarmerConfirmPage({ jobId, token }: { jobId: string; token: string }) {
  const [lang, setLang] = useState<Lang>('hi');
  const [data, setData] = useState<any>(null);
  const [done, setDone] = useState('');
  const [err, setErr] = useState('');
  const [claimed, setClaimed] = useState('');
  const [reason, setReason] = useState('');
  const [disputing, setDisputing] = useState(false);

  useEffect(() => {
    fetch(`/api/public/confirm/${jobId}?token=${encodeURIComponent(token)}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.message || 'Invalid or expired link');
        return j;
      })
      .then(setData)
      .catch((e) => setErr(e.message));
  }, [jobId, token]);

  async function act(action: 'CONFIRM' | 'DISPUTE') {
    setErr('');
    const r = await fetch(`/api/public/confirm/${jobId}?token=${encodeURIComponent(token)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        reason,
        farmer_claimed_acres: claimed ? Number(claimed) : null,
      }),
    });
    const j = await r.json();
    if (!r.ok) {
      setErr(j.message || 'Action failed');
      return;
    }
    setDone(action === 'CONFIRM' ? (lang === 'hi' ? 'धन्यवाद! आपका काम पुष्टि हो गया।' : 'Thank you! Job confirmed.') : (lang === 'hi' ? 'विवाद दर्ज — प्रबंधक जल्द संपर्क करेंगे।' : 'Dispute recorded for review.'));
  }

  if (err && !data) return <div className="max-w-md mx-auto mt-12 p-6 bg-rose-50 border border-rose-200 rounded-2xl text-sm text-rose-800">{err}</div>;
  if (!data) return <div className="max-w-md mx-auto mt-12 text-center text-sm text-neutral-500">Loading...</div>;

  return (
    <div className="min-h-screen blueprint-grid p-4 flex items-center justify-center">
      <div className="max-w-md w-full bg-white rounded-3xl border border-black/10 shadow-xl overflow-hidden">
        <div className="bg-[#141619] text-white p-5 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#F5B700]">DHARTI • Signed Verification</div>
            <div className="font-display font-bold text-xl">{lang === 'hi' ? 'काम पुष्टि करें' : 'Confirm Completed Work'}</div>
          </div>
          <button onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')} className="px-3 py-1 rounded-full bg-[#F5B700] text-[#141619] font-bold text-xs">
            {lang === 'hi' ? 'EN' : 'हिंदी'}
          </button>
        </div>

        <div className="p-6 space-y-4">
          {done ? (
            <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <div className="font-bold text-emerald-900">{done}</div>
            </div>
          ) : (
            <>
              <div>
                <div className="font-display font-bold text-lg text-[#141619]">{data.farmer_name}</div>
                <div className="text-xs text-neutral-500">{data.village_name} • {data.field_label}</div>
                <div className="text-sm font-bold text-[#141619] mt-1">{lang === 'hi' ? data.product_name_hi : data.product_name}</div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="p-3 rounded-2xl bg-[#FFF9E6] border border-[#F5B700]/40">
                  <div className="text-[10px] font-bold uppercase text-neutral-500">{lang === 'hi' ? 'दर्ज क्षेत्र' : 'Recorded Area'}</div>
                  <div className="font-display font-bold text-2xl text-[#141619] tabular-nums">{data.area_recorded ?? 0} ac</div>
                </div>
                <div className="p-3 rounded-2xl bg-[#FAF8F5] border border-black/10">
                  <div className="text-[10px] font-bold uppercase text-neutral-500">{lang === 'hi' ? 'दर' : 'Rate'}</div>
                  <div className="font-display font-bold text-2xl text-[#141619] tabular-nums">{formatINR(data.base_rate_paise)}/{data.billing_unit}</div>
                </div>
              </div>
              {err && <div className="p-2.5 rounded-xl bg-rose-50 text-rose-800 text-xs font-semibold">{err}</div>}
              {!disputing ? (
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button onClick={() => act('CONFIRM')} className="py-3 rounded-full bg-[#141619] text-[#F5B700] font-bold text-sm flex items-center justify-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" /> {lang === 'hi' ? 'पुष्टि करें' : 'Confirm'}
                  </button>
                  <button onClick={() => setDisputing(true)} className="py-3 rounded-full bg-rose-100 border border-rose-300 text-rose-900 font-bold text-sm flex items-center justify-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" /> {lang === 'hi' ? 'आपत्ति' : 'Dispute'}
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5 pt-2">
                  <input type="number" step="0.1" value={claimed} onChange={(e) => setClaimed(e.target.value)} placeholder={lang === 'hi' ? 'आपका क्षेत्र (एकड़)' : 'Your claimed acres'} className="w-full px-3 py-2.5 rounded-xl border border-black/15 text-sm" />
                  <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} placeholder={lang === 'hi' ? 'आपत्ति का कारण' : 'Reason for dispute'} className="w-full px-3 py-2.5 rounded-xl border border-black/15 text-sm" />
                  <button onClick={() => act('DISPUTE')} className="w-full py-3 rounded-full bg-rose-700 text-white font-bold text-sm">
                    {lang === 'hi' ? 'आपत्ति दर्ज करें' : 'Submit Dispute'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
