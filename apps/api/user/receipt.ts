import type { School, User } from "../data";
import { requireThat } from "../actions";
export function receipt(s: School, u: User, id: number) {
  const p = s.payments.find((p) => p.id === id && p.learnerId === u.learnerId);
  const invoice = s.invoices.find(
    (i) => i.id === p?.invoiceId && i.learnerId === u.learnerId && !i.void,
  );
  const learner = s.learners.find((l) => l.id === u.learnerId);
  requireThat(
    (u.role === "learner" || u.role === "parent") && learner && p && invoice,
    "Receipt unavailable",
    404,
  );
  return [
    "FirstGear • Payment receipt #" + p.id,
    learner.name,
    p.date,
    "Invoice #" + invoice.id + " • " + invoice.stream,
    "Fee INR " + invoice.fee,
    "GST INR " + invoice.gst,
    "Government RTO fee INR " + invoice.government,
    "Invoice total INR " + invoice.total,
    "Payment received INR " + p.amount.toFixed(2),
    "Method " + p.method,
  ].join("\n");
}
