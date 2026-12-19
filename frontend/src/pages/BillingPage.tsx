import { useEffect, useState } from 'react';
import { ReceiptIndianRupee, ExternalLink, BellRing, Scale, FileDiff } from 'lucide-react';
import { api } from '../api';
import { formatINR, formatIST } from '../components/Money';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';

export function BillingPage() {
  const [jobs, setJobs] = useState<any[]>([]);
  const [bills, setBills] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [promises, setPromises] = useState<any[]>([]);
  const [farmers, setFarmers] = useState<any[]>([]);
  const [msg, setMsg] = useState('');

  const [billDetail, setBillDetail] = useState<any>(null);
  const [resolveJob, setResolveJob] = useState<any>(null);
  const [resArea, setResArea] = useState('');
  const [resNote, setResNote] = useState('');

  const [payModal, setPayModal] = useState<any>(null);
  const [payMode, setPayMode] = useState('UPI');
  const [payAmount, setPayAmount] = useState('');
  const [payRef, setPayRef] = useState('');

  const [adjModal, setAdjModal] = useState<any>(null);
  const [adjAmount, setAdjAmount] = useState('-500');
  const [adjReason, setAdjReason] = useState('');

  const [promiseModal, setPromiseModal] = useState(false);
  const [promFarmer, setPromFarmer] = useState('');
  const [promAmount, setPromAmount] = useState('');
  const [promDate, setPromDate] = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [promNote, setPromNote] = useState('Will pay after mandi sale');

  async function load() {
    const [j, b, p, pr, fr] = await Promise.all([
      api('/api/jobs'),
      api('/api/bills'),
      api('/api/payments'),
      api('/api/promises'),
      api('/api/farmers'),
    ]);
    setJobs(j.jobs || []);
    setBills(b.bills || []);
    setPayments(p.payments || []);
    setPromises(pr.promises || []);
    setFarmers(fr.farmers || []);
    if (!promFarmer && fr.farmers?.length) setPromFarmer(fr.farmers[0].id);
  }

  useEffect(() => {
    load();
  }, []);

  async function openBill(id: string) {
    const [detail, link] = await Promise.all([api(`/api/bills/${id}`), api(`/api/bills/${id}/link`)]);
    setBillDetail({ ...detail, sharePath: link.path });
  }

  async function generateBill(jobId: string) {
    const b = await api(`/api/jobs/${jobId}/bill`, { method: 'POST' });
    setMsg(`Bill ${b.bill_number} generated (${b.rate_source} rate, 0% GST).`);
    load();
    openBill(b.id);
  }

  async function submitResolve() {
    if (!resolveJob) return;
    await api(`/api/jobs/${resolveJob.id}/resolve`, {
      method: 'POST',
      body: JSON.stringify({
        resolved_area_acres: resArea ? Number(resArea) : null,
        note: resNote,
      }),
    });
    setResolveJob(null);
    setMsg('Dispute resolved with recorded decision. Ready to generate bill.');
    load();
  }

  async function submitPayment() {
    if (!payModal) return;
    await api('/api/payments', {
      method: 'POST',
      body: JSON.stringify({
        farmer_id: payModal.farmer_id,
        bill_id: payModal.id || null,
        mode: payMode,
        amount_paise: Math.round(Number(payAmount) * 100),
        reference: payRef,
      }),
    });
    setPayModal(null);
    setPayAmount('');
    setPayRef('');
    setMsg('Payment recorded in append-only ledger.');
    load();
  }

  async function submitAdjust() {
    if (!adjModal) return;
    await api(`/api/bills/${adjModal.id}/adjust`, {
      method: 'POST',
      body: JSON.stringify({
        adjustment_paise: Math.round(Number(adjAmount) * 100),
        reason: adjReason,
      }),
    });
    setAdjModal(null);
    setAdjReason('');
    setMsg('Credit note / adjustment issued (original posted bill remains immutable).');
    load();
  }

  async function submitPromise() {
    await api('/api/promises', {
      method: 'POST',
      body: JSON.stringify({
        farmer_id: promFarmer,
        amount_paise: Math.round(Number(promAmount) * 100),
        promised_date: promDate,
        note: promNote,
      }),
    });
    setPromiseModal(false);
    setMsg('Promise-to-pay saved; reminders paused until promised date.');
    load();
  }

  async function sendReminders() {
    const res = await api('/api/reminders/send', { method: 'POST' });
    setMsg(`Sent ${res.reminders_sent} SMS payment reminder(s) (farmers with active promise-to-pay skipped).`);
  }

  const actionableJobs = jobs.filter((j) => ['DISPUTED', 'CONFIRMED', 'RESOLVED'].includes(j.status) && !j.bill_id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Billing, Disputes & Ledger</h1>
          <p className="text-xs text-stone-600 mt-0.5">
            Posted bills are immutable (DB trigger enforced). Agricultural machinery hire carries <b>0% GST</b>.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setPromiseModal(true)} className="px-3 py-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-xs font-semibold">
            + Promise-to-Pay
          </button>
          <button onClick={sendReminders} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold">
            <BellRing className="w-3.5 h-3.5" /> Send Dues Reminders
          </button>
        </div>
      </div>

      {msg && <div className="px-4 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900">{msg}</div>}

      {/* Disputed & Ready-to-Bill Jobs */}
      {actionableJobs.length > 0 && (
        <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-4 space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wide text-amber-900 flex items-center gap-2">
            <Scale className="w-4 h-4" /> Disputed & Ready-to-Bill Jobs ({actionableJobs.length})
          </div>
          {actionableJobs.map((j) => (
            <div key={j.id} className="bg-white rounded-lg border border-amber-200 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-stone-900">{j.farmer_name}</span>
                  <StatusBadge status={j.status} />
                  <span className="text-stone-500">{j.product_name} • {j.field_label}</span>
                </div>
                {j.status === 'DISPUTED' && (
                  <div className="text-red-800 mt-1">
                    Operator recorded: <b>{j.area_recorded} ac</b> | Farmer claimed: <b>{j.farmer_claimed_acres} ac</b> — "{j.dispute_reason}"
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                {j.status === 'DISPUTED' ? (
                  <button
                    onClick={() => {
                      setResolveJob(j);
                      setResArea(String(j.area_recorded || j.field_acres || ''));
                      setResNote('Verified against saved canonical field area (12 bigha × 0.625 = 7.5 ac)');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-orange-600 text-white font-semibold"
                  >
                    Resolve Dispute
                  </button>
                ) : (
                  <button
                    onClick={() => generateBill(j.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#14532d] text-white font-semibold"
                  >
                    <ReceiptIndianRupee className="w-3.5 h-3.5" /> Generate Bill
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Bills Table */}
      <div className="bg-white rounded-xl border border-stone-200 overflow-hidden">
        <div className="px-5 py-3 bg-[#f3efe6] border-b border-stone-200 text-xs font-bold uppercase tracking-wider text-stone-700">
          Bills & Credit Notes ({bills.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-500">
              <tr>
                <th className="px-4 py-2.5 text-left">Bill #</th>
                <th className="px-4 py-2.5 text-left">Farmer / Village</th>
                <th className="px-4 py-2.5 text-left">Kind / Rate</th>
                <th className="px-4 py-2.5 text-right">Total</th>
                <th className="px-4 py-2.5 text-right">Paid</th>
                <th className="px-4 py-2.5 text-right">Balance</th>
                <th className="px-4 py-2.5 text-left">Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {bills.map((b) => (
                <tr key={b.id} className="hover:bg-stone-50">
                  <td className="px-4 py-2.5 font-mono font-bold text-[#14532d]">
                    <button onClick={() => openBill(b.id)} className="hover:underline">{b.bill_number}</button>
                  </td>
                  <td className="px-4 py-2.5"><b>{b.farmer_name}</b> • {b.village_name}</td>
                  <td className="px-4 py-2.5">{b.kind} <span className="text-[10px] text-stone-500">({b.rate_source})</span></td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold">{formatINR(b.total_paise)}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-emerald-700">{formatINR(b.paid_paise)}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-bold text-amber-800">{formatINR(b.balance_paise)}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={b.status} /></td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1.5">
                    {b.balance_paise > 0 && (
                      <button
                        onClick={() => {
                          setPayModal(b);
                          setPayAmount(String((b.balance_paise / 100).toFixed(0)));
                        }}
                        className="px-2 py-1 rounded bg-[#14532d] text-white font-semibold text-[11px]"
                      >
                        Record Pay
                      </button>
                    )}
                    {b.kind === 'JOB' && (
                      <button
                        onClick={() => setAdjModal(b)}
                        className="inline-flex items-center gap-0.5 px-2 py-1 rounded border border-stone-300 text-[11px] font-semibold hover:bg-stone-100"
                      >
                        <FileDiff className="w-3 h-3" /> Adjust
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payments & Promises */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-stone-200 p-4">
          <h2 className="font-bold text-xs uppercase tracking-wider text-stone-700 mb-3">Recent Payments (Append-Only)</h2>
          <div className="space-y-1.5 max-h-60 overflow-y-auto text-xs">
            {payments.map((p) => (
              <div key={p.id} className="flex items-center justify-between p-2 rounded border border-stone-100">
                <div>
                  <span className="font-semibold">{p.farmer_name}</span> • {p.mode} {p.reference && <span className="font-mono text-[10px] text-stone-500">{p.reference}</span>}
                  <div className="text-[10px] text-stone-500">{formatIST(p.paid_at)} {p.bill_number && `• ${p.bill_number}`}</div>
                </div>
                <span className={`font-mono font-bold ${p.entry_type === 'REVERSAL' ? 'text-red-700' : 'text-emerald-700'}`}>
                  {p.entry_type === 'REVERSAL' ? 'REV −' : '+'}{formatINR(p.amount_paise)}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-stone-200 p-4">
          <h2 className="font-bold text-xs uppercase tracking-wider text-stone-700 mb-3">Promise-to-Pay (Reminders Paused)</h2>
          {promises.length === 0 ? (
            <div className="text-xs text-stone-500 py-4">No active promises-to-pay recorded.</div>
          ) : (
            <div className="space-y-1.5 text-xs">
              {promises.map((pr) => (
                <div key={pr.id} className="flex items-center justify-between p-2 rounded bg-stone-50 border border-stone-200">
                  <div>
                    <div className="font-semibold">{pr.farmer_name} — due {pr.promised_date}</div>
                    <div className="text-[11px] text-stone-500">{pr.note}</div>
                  </div>
                  <span className="font-mono font-bold">{formatINR(pr.amount_paise)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bill Detail Modal */}
      <Modal open={!!billDetail} title={billDetail ? `Bill ${billDetail.bill_number}` : ''} subtitle="Evidence-backed agricultural machinery hire statement" onClose={() => setBillDetail(null)} wide>
        {billDetail && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap justify-between gap-2 pb-3 border-b border-stone-200">
              <div>
                <div className="font-bold text-stone-900">{billDetail.farmer_name}</div>
                <div className="text-xs text-stone-500">{billDetail.village_name} • Issued {formatIST(billDetail.issued_at)}</div>
              </div>
              <div className="text-right">
                <StatusBadge status={billDetail.status} />
                {billDetail.sharePath && (
                  <a href={billDetail.sharePath} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#14532d] hover:underline block">
                    Open Farmer Signed Link <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
            <table className="w-full text-xs border border-stone-200 rounded-lg overflow-hidden">
              <thead className="bg-stone-50">
                <tr>
                  <th className="px-3 py-2 text-left">Description</th>
                  <th className="px-3 py-2 text-right">Qty</th>
                  <th className="px-3 py-2 text-right">Rate</th>
                  <th className="px-3 py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {(billDetail.lines || []).map((l: any, i: number) => (
                  <tr key={i} className="border-t border-stone-100">
                    <td className="px-3 py-2">{l.description}</td>
                    <td className="px-3 py-2 text-right font-mono">{l.quantity} {l.unit}</td>
                    <td className="px-3 py-2 text-right font-mono">{formatINR(l.rate_paise)}</td>
                    <td className="px-3 py-2 text-right font-mono font-bold">{formatINR(l.amount_paise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
              <span className="font-semibold text-emerald-900">{billDetail.tax_note}</span>
              <span className="font-mono font-extrabold text-base text-emerald-950">Total: {formatINR(billDetail.total_paise)}</span>
            </div>
            {billDetail.evidence && Object.keys(billDetail.evidence).length > 0 && (
              <div className="p-3 rounded-lg bg-stone-50 border border-stone-200 text-xs space-y-1">
                <div className="font-bold text-stone-700 mb-1">Attached Evidence</div>
                <div>Field: <b>{billDetail.evidence.field}</b> • Machine: <b>{billDetail.evidence.machine}</b> • Operator: <b>{billDetail.evidence.operator}</b></div>
                <div>Meter: {billDetail.evidence.start_meter} → {billDetail.evidence.end_meter} h • Non-billable: {billDetail.evidence.non_billable_hours} h</div>
                <div>Confirmation: <b>{billDetail.evidence.confirmation_status}</b> {billDetail.evidence.resolution_note && `• Resolution: ${billDetail.evidence.resolution_note}`}</div>
                {billDetail.evidence.photo_url && (
                  <img src={billDetail.evidence.photo_url} alt="Field proof" className="mt-2 max-h-40 rounded-lg border border-stone-300" />
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal open={!!resolveJob} title="Resolve Area / Hour Dispute" onClose={() => setResolveJob(null)}>
        <div className="space-y-3 text-sm">
          <p className="text-xs text-stone-600">Record the final billable figure and evidence-based decision. Permanently audited.</p>
          <div>
            <label className="block text-xs font-semibold mb-1">Final Billable Acres</label>
            <input type="number" step="0.1" value={resArea} onChange={(e) => setResArea(e.target.value)} className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Resolution Note (mandatory)</label>
            <textarea value={resNote} onChange={(e) => setResNote(e.target.value)} rows={3} className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setResolveJob(null)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
            <button onClick={submitResolve} className="px-4 py-2 rounded-lg bg-[#14532d] text-white text-xs font-semibold">Save Resolution</button>
          </div>
        </div>
      </Modal>

      <Modal open={!!payModal} title="Record Payment" subtitle={payModal ? `${payModal.bill_number} — ${payModal.farmer_name}` : ''} onClose={() => setPayModal(null)}>
        <div className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-2">
            <select value={payMode} onChange={(e) => setPayMode(e.target.value)} className="px-3 py-2 border border-stone-300 rounded-lg">
              <option value="UPI">UPI</option>
              <option value="CASH">Cash</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
            </select>
            <input type="number" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} placeholder="Amount (₹)" className="px-3 py-2 border border-stone-300 rounded-lg" />
          </div>
          <input value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="UTR / Receipt Ref" className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
          <div className="flex justify-end gap-2">
            <button onClick={() => setPayModal(null)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
            <button onClick={submitPayment} className="px-4 py-2 rounded-lg bg-[#14532d] text-white text-xs font-semibold">Post Payment</button>
          </div>
        </div>
      </Modal>

      <Modal open={!!adjModal} title="Issue Credit Note / Adjustment" subtitle="Original posted bill is immutable — adjustments append a linked entry" onClose={() => setAdjModal(null)}>
        <div className="space-y-3 text-sm">
          <input type="number" value={adjAmount} onChange={(e) => setAdjAmount(e.target.value)} placeholder="Amount ₹ (negative = credit note)" className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
          <textarea value={adjReason} onChange={(e) => setAdjReason(e.target.value)} rows={2} placeholder="Mandatory reason" className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
          <div className="flex justify-end gap-2">
            <button onClick={() => setAdjModal(null)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
            <button onClick={submitAdjust} className="px-4 py-2 rounded-lg bg-purple-700 text-white text-xs font-semibold">Post Adjustment</button>
          </div>
        </div>
      </Modal>

      <Modal open={promiseModal} title="Record Promise-to-Pay" onClose={() => setPromiseModal(false)}>
        <div className="space-y-3 text-sm">
          <select value={promFarmer} onChange={(e) => setPromFarmer(e.target.value)} className="w-full px-3 py-2 border border-stone-300 rounded-lg">
            {farmers.map((f) => <option key={f.id} value={f.id}>{f.name} ({formatINR(f.dues_paise)})</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" value={promAmount} onChange={(e) => setPromAmount(e.target.value)} placeholder="Amount ₹" className="px-3 py-2 border border-stone-300 rounded-lg" />
            <input type="date" value={promDate} onChange={(e) => setPromDate(e.target.value)} className="px-3 py-2 border border-stone-300 rounded-lg" />
          </div>
          <input value={promNote} onChange={(e) => setPromNote(e.target.value)} className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
          <div className="flex justify-end gap-2">
            <button onClick={() => setPromiseModal(false)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
            <button onClick={submitPromise} className="px-4 py-2 rounded-lg bg-[#14532d] text-white text-xs font-semibold">Save Promise</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
