import { useEffect, useState } from 'react';
import { Wheat, ShieldCheck } from 'lucide-react';
import { formatINR, formatIST } from '../components/Money';
import { t, type Lang } from '../i18n';

export function FarmerLinkPage({ billId, token }: { billId: string; token: string }) {
  const [lang, setLang] = useState<Lang>('hi');
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    fetch(`/api/public/bill/${billId}${token ? `?token=${encodeURIComponent(token)}` : ''}`)
      .then(async (r) => {
        if (!r.ok) throw new Error('Invalid or expired link');
        return r.json();
      })
      .then(setData)
      .catch((e) => setErr(e.message));
  }, [billId, token]);

  if (err) return <div className="max-w-md mx-auto mt-12 p-6 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">{err}</div>;
  if (!data) return <div className="max-w-md mx-auto mt-12 text-center text-sm text-stone-500">Loading...</div>;
  const b = data.bill;

  return (
    <div className="min-h-screen bg-[#faf8f4] p-4">
      <div className="max-w-md mx-auto bg-white rounded-3xl border border-black/10 shadow-xl overflow-hidden">
        <div className="bg-[#141619] text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Wheat className="w-6 h-6 text-[#F5B700]" />
            <div>
              <div className="font-display font-bold">DHARTI Agri Rentals</div>
              <div className="text-xs text-[#F5B700]">{t('billTitle', lang)} • {b.bill_number}</div>
            </div>
          </div>
          <button onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')} className="px-3 py-1 rounded-full bg-[#F5B700] text-[#141619] font-bold text-xs">
            {lang === 'hi' ? 'EN' : 'हिंदी'}
          </button>
        </div>
        <div className="p-5 space-y-4 text-sm">
          <div>
            <div className="font-bold text-lg text-stone-900">{b.farmer_name}</div>
            <div className="text-xs text-stone-500">{b.village_name} • {formatIST(b.issued_at)}</div>
          </div>
          <div className="border border-stone-200 rounded-xl divide-y divide-stone-100">
            {(b.lines || []).map((l: any, i: number) => (
              <div key={i} className="p-3 flex justify-between gap-2 text-xs">
                <div>
                  <div className="font-semibold text-stone-900">{l.description}</div>
                  <div className="text-stone-500">{l.quantity} {l.unit} × {formatINR(l.rate_paise)}</div>
                </div>
                <div className="font-mono font-bold">{formatINR(l.amount_paise)}</div>
              </div>
            ))}
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{t('noGstNote', lang)}</span>
          </div>
          <div className="space-y-1 text-sm font-mono">
            <div className="flex justify-between"><span className="font-sans text-stone-600">{t('total', lang)}</span><b>{formatINR(b.total_paise)}</b></div>
            <div className="flex justify-between"><span className="font-sans text-stone-600">{t('paid', lang)}</span><b className="text-emerald-700">{formatINR(b.paid_paise)}</b></div>
            <div className="flex justify-between text-base pt-2 border-t border-stone-200"><span className="font-sans font-bold">{t('amountDue', lang)}</span><b className="text-amber-800">{formatINR(b.balance_paise)}</b></div>
          </div>
          {b.balance_paise > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-center text-xs">
              <div className="font-bold text-amber-950">{t('payUpi', lang)}</div>
              <div className="font-mono font-extrabold text-base mt-1">{data.upi_id}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
