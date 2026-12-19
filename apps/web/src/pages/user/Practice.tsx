import { useState, useEffect, useRef } from "react";
import { useDesk, day, type Row } from "../../ops/elements";

export function Practice() {
  const { s, post, busy } = useDesk();
  const [test, start] = useState<Row | null>(null),
    [result, finish] = useState<Row | null>(null);
  const [index, move] = useState(0),
    [answers, select] = useState<number[]>([]);
  const [left, tick] = useState(0);
  const sent = useRef(false);
  async function submit() {
    if (!test || result || busy || sent.current) return;
    sent.current = true;
    const r = await post("practice/" + test.id, { answers }, "Test saved");
    if (r) finish(r);
  }
  useEffect(() => {
    if (!test || result) return;
    const timer = setInterval(
      () => tick(Math.max(0, Math.ceil((test.until - Date.now()) / 1000))),
      500,
    );
    return () => clearInterval(timer);
  }, [test, result]);
  useEffect(() => {
    if (test && !left && !busy && !result && !sent.current) void submit();
  }, [left, test, result, busy]);
  const q = test?.questions[index];
  const missed = test?.questions.filter(
    (_: Row, i: number) => result && answers[i] !== result.correct[i],
  );
  return (
    <div className="op-stack fg-user">
      <section className="op-panel op-stack">
        <div className="fg-line">
          <h2>RTO practice</h2>
          <strong>Pass mark {s.config.pass} / 15</strong>
        </div>
        {test && !result ? (
          <>
            <div className="fg-line">
              <p>
                Question {index + 1} of {answers.length}
              </p>
              <strong>
                {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}{" "}
                remaining
              </strong>
            </div>
            <fieldset className="op-stack" disabled={busy || !left}>
              <legend>{q.text}</legend>
              {q.options.map((o: string, i: number) => (
                <button
                  key={i}
                  aria-pressed={answers[index] === i}
                  onClick={() => {
                    const a = answers.slice();
                    a[index] = i;
                    select(a);
                  }}
                >
                  {o}
                </button>
              ))}
            </fieldset>
            <div className="fg-line">
              <button disabled={!index} onClick={() => move(index - 1)}>
                Previous
              </button>
              {index < answers.length - 1 && left > 0 ? (
                <button onClick={() => move(index + 1)}>Next</button>
              ) : (
                <button
                  className="op-hot"
                  disabled={busy}
                  onClick={() => {
                    sent.current = false;
                    void submit();
                  }}
                >
                  Submit answers
                </button>
              )}
            </div>
            <small>
              {answers.filter((a) => a < 0).length} unanswered · Unanswered
              questions count as incorrect.
            </small>
          </>
        ) : (
          <>
            {result && test ? (
              <>
                <h3>
                  {result.score} / {answers.length} ·{" "}
                  {result.passed ? "Passed" : "Keep practising"}
                </h3>
                {missed.length > 0 && (
                  <p>
                    Review these cues ·{" "}
                    {missed.map((m: Row) => m.text).join(" · ")}
                  </p>
                )}
                {test.questions.map((item: Row, i: number) => (
                  <details key={i}>
                    <summary>
                      {answers[i] === result.correct[i]
                        ? "Correct"
                        : "Incorrect"}{" "}
                      · {item.text}
                    </summary>
                    <p>
                      Your answer · {item.options[answers[i]] ?? "Unanswered"}
                    </p>
                    <p>Correct answer · {item.options[result.correct[i]]}</p>
                  </details>
                ))}
              </>
            ) : (
              <p>
                15 questions · 10 minutes. Stay on this page until your result
                is saved.
              </p>
            )}
            <button
              className="op-hot"
              disabled={busy}
              onClick={async () => {
                const r = await post("practice/start");
                if (!r) return;
                sent.current = false;
                start({ ...r, until: Date.now() + 600000 });
                tick(600);
                move(0);
                select(r.questions.map(() => -1));
                finish(null);
              }}
            >
              Start practice test
            </button>
          </>
        )}
      </section>
      <section className="op-panel op-stack">
        <h2>Previous results</h2>
        {s.learners[0]?.ready && <strong>RTO Ready</strong>}
        <small>
          Readiness requires an average of {s.config.ready}% across the last
          three tests.
        </small>
        {s.attempts.length ? (
          [...s.attempts].reverse().map((a: Row) => (
            <div className="fg-line" key={a.id}>
              {day(a.date, true)}
              <strong>
                {a.score}/15 · {a.passed ? "Pass" : "Retry"}
              </strong>
            </div>
          ))
        ) : (
          <p>No completed tests yet.</p>
        )}
      </section>
    </div>
  );
}
