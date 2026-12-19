import { useState } from "react";
import { useDesk, rupee, day, type Row } from "../../ops/elements";
export function Billing({ course }: { course: Row }) {
  const { s } = useDesk();
  const [error, show] = useState("");
  async function download(id: number) {
    show("");
    try {
      const r = await fetch("/api/v1/user/receipts/" + id);
      if (!r.ok)
        throw Error(
          "Receipt unavailable. Check your session or contact the office.",
        );
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await r.blob());
      a.download = "FirstGear-" + id + ".txt";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) {
      show((e as Error).message);
    }
  }
  return (
    <div className="fg-user op-stack">
      <section className="op-panel op-stack">
        <h2>{course.name}</h2>
        <p>
          Current course rate · {rupee(course.price)}
          {!course.count ? " per lesson" : ""}
        </p>
        <h3>Outstanding · {rupee(s.learners[0].owed)}</h3>
      </section>
      {!s.invoices.length && <p>No invoices issued.</p>}
      {[...s.invoices].reverse().map((i: Row) => (
        <section key={i.id} className="op-panel op-stack">
          <div className="fg-line">
            <h3>
              #{i.id} · {i.stream}
            </h3>
            <strong>
              {i.paid >= i.total ? "Paid" : i.paid ? "Part paid" : "Pending"}
            </strong>
          </div>
          <small>{day(i.date, true)}</small>
          {[
            ["Fee", i.fee],
            ["GST", i.gst],
            ["Government RTO fee", i.government],
            ["Total", i.total],
            ["Paid", i.paid],
            ["Pending", i.total - i.paid],
          ].map(([k, v]) => (
            <div className="fg-line" key={k}>
              {k}
              <strong>{rupee(v)}</strong>
            </div>
          ))}
        </section>
      ))}
      <section className="op-panel op-stack">
        <h2>Payment history</h2>
        {error && <p role="alert">{error}</p>}
        {s.payments.length ? (
          [...s.payments].reverse().map((p: Row) => (
            <div className="fg-line" key={p.id}>
              <div>
                {day(p.date, true)} · Invoice #{p.invoiceId}
                <p>
                  {rupee(p.amount)} · {p.method}
                </p>
              </div>
              <button onClick={() => download(p.id)}>Download receipt</button>
            </div>
          ))
        ) : (
          <p>No payments recorded.</p>
        )}
      </section>
    </div>
  );
}
