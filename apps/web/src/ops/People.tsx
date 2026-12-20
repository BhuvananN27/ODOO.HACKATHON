import { useState, useRef, useId, type FormEvent } from "react";
import {
  Action,
  day,
  find,
  plus,
  words,
  useDesk,
  LinkRow,
  Empty,
  Sheet,
  Warning,
  Tabs,
  rupee,
  dataOf,
  Stat,
  type Row,
} from "./elements";
import { LessonRow, isOffice } from "./Schedule";
import { RoadSignSvg } from "./RoadSignSvg";
export function Leads() {
  const { s, open } = useDesk(),
    [search, set] = useState(""),
    [status, filter] = useState("active");
  return (
    <>
      <div className="op-bar">
        <input
          type="search"
          aria-label="Find enquiry"
          placeholder="Search name or phone"
          value={search}
          onChange={(e) => set(e.target.value)}
        />
        <Action click={() => open("lead")}>New enquiry</Action>
      </div>
      <Tabs list={["active", "archive"]} set={filter} value={status} />
      <div className="op-pipeline">
        {(status === "active"
          ? ["New", "Contacted", "Trial"]
          : ["Enrolled", "Closed"]
        ).map((stage) => {
          const list = s.enquiries
            .filter(
              (e: Row) =>
                e.status === stage &&
                (e.name + e.phone).toLowerCase().includes(search.toLowerCase()),
            )
            .sort((a: Row, b: Row) => status==="active"? (a.followUp||"9999").localeCompare(b.followUp||"9999")||b.id-a.id:b.id-a.id);
          return (
            <section key={stage}>
              <h3>
                {stage} · {list.length}
              </h3>
              {!list.length&&<Empty>{search?"No matches":"No enquiries"}</Empty>}
              {list.map((e: Row) => (
                <LinkRow
                  key={e.id}
                  onClick={() => open("lead", e.id)}
                  sub={
                    <>
                      {find(s.courses, e.courseId)?.name} · {e.channel}
                      <br />
                      {e.phone}
                      {e.trial && " · Trial requested"}
                      {e.followUp && status === "active" && (
                        <b className={e.followUp <= s.today ? "op-alert" : ""}>
                          {" "}
                          · Follow up {day(e.followUp)}
                        </b>
                      )}
                    </>
                  }
                >
                  {e.name}
                </LinkRow>
              ))}
            </section>
          );
        })}
      </div>
    </>
  );
}
function Signature({ save }: { save: (s: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null),
    drawing = useRef(false);
  return (
    <div>
      Sign below to confirm enrolment
      <canvas
        className="op-sign"
        width={820}
        height={260}
        ref={ref}
        onPointerDown={(e) => {
          const el = e.currentTarget;
          el.setPointerCapture(e.pointerId);
          drawing.current = true;
          const ctx = el.getContext("2d")!;
          ctx.beginPath();
          ctx.lineWidth = 4;
          ctx.moveTo(
            (e.nativeEvent.offsetX * 820) / el.clientWidth,
            (e.nativeEvent.offsetY * 260) / el.clientHeight,
          );
        }}
        onPointerMove={(e) => {
          if (drawing.current) {
            const el = e.currentTarget,
              ctx = el.getContext("2d")!;
            ctx.lineTo(
              (e.nativeEvent.offsetX * 820) / el.clientWidth,
              (e.nativeEvent.offsetY * 260) / el.clientHeight,
            );
            ctx.stroke();
          }
        }}
        onPointerUp={(e) => {
          drawing.current = false;
          save(e.currentTarget.toDataURL());
        }}
      />
      <button
        type="button"
        onClick={() => {
          save("");
          ref.current!.getContext("2d")!.clearRect(0, 0, 820, 260);
        }}
      >
        Clear signature
      </button>
    </div>
  );
}
export function Intake() {
  const { s, modal, post, close, open } = useDesk(),
    r = find(s.enquiries, modal!.id),
    [signature, save] = useState("");
  const course = find(s.courses, r?.courseId);
  return (
    <Sheet sub="Enquiries" title={r?.name || "New enquiry"}>
      {!r ? (
        <form
          onSubmit={async (e) => {
            const d = dataOf(e);
            if (
              await post(
                "enquiries",
                {
                  ...d,
                  time: d.time || undefined,
                  courseId: +d.courseId,
                  trial: !!d.trial,
                  hasLL: !!d.hasLL,
                },
                "Enquiry saved",
              )
            )
              close();
          }}
        >
          <label>
            Full name
            <input name="name" required />
          </label>
          <label>
            Phone
            <input type="tel" name="phone" required />
          </label>
          <label>
            Course
            <select name="courseId">
              {s.courses.map((c: Row) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Channel
            <select name="channel">
              <option>Call</option>
              <option>Walk-in</option>
              <option>WhatsApp</option>
            </select>
          </label>
          <label>
            Pick-up address
            <input name="address" />
          </label>
          <label>
            Preferred time
            <input name="time" type="time" />
          </label>
          <label>
            <input name="hasLL" type="checkbox" />
            Holds a learner’s licence
          </label>
          <label>
            <input name="trial" type="checkbox" />
            Request trial
          </label>
          <Action>Save enquiry</Action>
        </form>
      ) : (
        <div className="op-stack">
          <h3>
            {course?.name} · {rupee(course?.price)}
          </h3>
          <p>
            {r.phone} · {r.channel} · {day(r.date, true)}
            <br />
            {r.address || "At school"} · {r.time || "Any time"}
            <br />
            {r.hasLL ? "Has LL" : "No LL"}
            {r.trial && " · Trial requested"}
          </p>
          {r.learnerId && (
            <Action click={() => open("person", r.learnerId)}>
              Learner history
            </Action>
          )}
          {!["Closed", "Enrolled"].includes(r.status) && (
            <>
              {r.userId && (
                <Action
                  click={async () => {
                    if (
                      await post(
                        "enquiries/" + r.id + "/approve",
                        {},
                        "Enquiry confirmed & login approved",
                      )
                    )
                      close();
                  }}
                >
                  Confirm & approve login
                </Action>
              )}
              <form
                onSubmit={async (e) => {
                  const d = dataOf(e);
                  if (
                    await post(
                      "enquiries/" + r.id,
                      {
                        status: r.status === "New" ? "Contacted" : undefined,
                        followUp: d.followUp || undefined,
                      },
                      "Follow-up saved",
                    )
                  )
                    close();
                }}
              >
                <label>
                  Follow up on
                  <input
                    type="date"
                    name="followUp"
                    defaultValue={r.followUp}
                    min={s.today}
                    required
                  />
                </label>
                <Action primary={false}>Record contact</Action>
              </form>
              <Action
                click={async () => {
                  const a = r.learnerId
                    ? r
                    : await post("enquiries/" + r.id + "/trial");
                  if (a) open("book", undefined, { learnerId: a.learnerId });
                }}
              >
                Book trial lesson
              </Action>
              <h3>Enrol in {course?.name}</h3>
              <form
                onSubmit={async (e) => {
                  const d = dataOf(e),
                    a = await post("enquiries/" + r.id + "/enrol", {
                      government: +d.government,
                      fullLicence: !!d.fullLicence,
                      signature: signature || undefined,
                      email: d.email || undefined,
                      password: d.password || undefined,
                    });
                  if (a) open("person", a.learnerId);
                }}
              >
                {r.courseId === 4 && (
                  <label>
                    <input type="checkbox" name="fullLicence" required />
                    Valid full licence checked
                  </label>
                )}
                <label>
                  Government fees (₹)
                  <input
                    type="number"
                    min="0"
                    name="government"
                    defaultValue="0"
                  />
                </label>
                <details>
                  <summary>Set up learner login</summary>
                  <label>
                    Email
                    <input type="email" name="email" autoComplete="off" />
                  </label>
                  <label>
                    Password
                    <input
                      type="password"
                      name="password"
                      minLength={8}
                      autoComplete="new-password"
                    />
                  </label>
                </details>
                <Signature save={save} />
                <Action>Confirm enrolment</Action>
              </form>
              <Action
                danger
                click={async () => {
                  if (
                    confirm("Close enquiry?") &&
                    (await post("enquiries/" + r.id, { status: "Closed" }))
                  )
                    close();
                }}
              >
                Close enquiry
              </Action>
            </>
          )}
        </div>
      )}
    </Sheet>
  );
}
export function People({ licences = false }: { licences?: boolean }) {
  const { s, open } = useDesk(),
    [q, set] = useState(""),
    [f, filter] = useState("all");
  const rows = s.learners.filter(
    (p: Row) =>
      [p.name, p.phone, p.ll]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()) &&
      (f === "all" ||
        (f === "ready" && p.ready) ||
        (f === "due soon" && due(p, s)) ||
        (f === "upcoming" && Boolean(p.llTest && p.llTest >= s.today))),
  );
  return (
    <>
      <div className="op-bar">
        <input
          type="search"
          aria-label="Find learner"
          placeholder="Search learners"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
        {licences && (
          <Tabs
            list={["all", "due soon", "upcoming", "ready"]}
            value={f}
            set={filter}
          />
        )}
      </div>
      {rows.map((p: Row) => (
        <LinkRow
          key={p.id}
          onClick={() =>
            open("person", p.id, { tab: licences ? "licence" : "progress" })
          }
          sub={[
            find(s.courses, p.courseId)?.name,
            p.phone,
            p.ready ? "Practice ready" : "",
            licences && p.llTest ? "LL test " + day(p.llTest) : "",
          ]
            .filter(Boolean)
            .join(" · ")}
          extra={
            <span className={due(p, s) ? "op-alert" : ""}>
              {p.stage}
              {licences && p.expires && " · LL ends " + day(p.expires, true)}
            </span>
          }
        >
          {p.name}
        </LinkRow>
      ))}
      {!rows.length && <Empty>No matching learners.</Empty>}
    </>
  );
}
const due = (p: Row, s: Row) =>
  p.stage !== "Passed" && p.expires && p.expires <= plus(s.today, 30);
function Road({ p }: { p: Row }) {
  const { s } = useDesk(),
    id = useId(),
    i = [
      "Trial",
      "Enrolled",
      "Documents",
      "Applied",
      "Waiting",
      "Expired",
      "Eligible",
      "Failed",
      "Booked",
      "Passed",
    ].indexOf(p.stage);
  const x = [22, 50, 105, 160, 206, 229, 264, 304, 328, 382][i] || 22;
  return (
    <div className="op-road">
      <svg
        viewBox="0 0 400 96"
        role="img"
        aria-label={"Licence progress · " + p.stage}
      >
        <defs>
          <linearGradient id={id}>
            <stop stopColor="#F5A524" />
            <stop offset="1" stopColor="#ffc983" />
          </linearGradient>
        </defs>
        <circle cx="342" cy="49" r="34" fill={"url(#" + id + ")"} />
        <path
          d="M0 66L56 20 95 49 153 5 202 46 256 16 332 67 400 27V96H0Z"
          fill="#343941"
        />
        <path
          d="M0 63L73 40 160 66 238 44 288 65 399 51V96H0Z"
          fill="#111317"
        />
        <path d="M0 77H400" stroke="#777" strokeDasharray="8 6" />
        <path d={"M0 77H" + x} stroke="#F5A524" strokeWidth="2" />
        <g transform={"translate(" + x + " 61)"}>
          <path fill="#F5A524" d="M-16 3V-4L-12-5L-7-12H5L11-6L16-3V3Z" />
          <path fill="#343941" d="M-10-5L-6-10H4L9-5Z" />
          <circle cx="-9" cy="3" r="4" />
          <circle cx="10" cy="3" r="4" />
        </g>
      </svg>
      {p.expires && p.issued && p.stage !== "Passed" && (
        <progress
          aria-label="Learner licence days left"
          value={Math.max(0, Date.parse(p.expires) - Date.parse(s.today))}
          max={Date.parse(p.expires) - Date.parse(p.issued)}
        />
      )}
      <div className="op-bar">
        <strong>{p.stage}</strong>
        {p.expires && (
          <span className={due(p, s) ? "op-alert" : ""}>
            LL expires {day(p.expires, true)}
          </span>
        )}
      </div>
      {p.earliest && p.earliest > s.today && (
        <p>
          30-day wait ·{" "}
          {Math.ceil((Date.parse(p.earliest) - Date.parse(s.today)) / 86400000)}{" "}
          days remaining
        </p>
      )}
    </div>
  );
}
export function Home() {
  const { s, me, open, go, post } = useDesk(),
    p = find(s.learners, me.learnerId)!,
    c = find(s.courses, p.courseId)!;
  const next = s.lessons
    .filter(
      (r: Row) =>
        r.status === "scheduled" && r.date + r.time >= s.today + s.now,
    )
    .sort((a: Row, b: Row) =>
      (a.date + a.time).localeCompare(b.date + b.time),
    )[0];
  return (
    <div className="op-columns">
      <section>
        <h2>{p.name}</h2>
        <p>{c.name}</p>
        <Road p={p} />
        <div className="op-stats">
          <Stat label="Lessons left">
            {c.count ? p.remaining + " / " + c.count : "Per hour"}
          </Stat>
          <Stat label="Balance due">{rupee(p.owed)}</Stat>
        </div>
        <h3>Next lesson</h3>
        {next ? <LessonRow l={next} /> : <Empty>No upcoming lessons.</Empty>}
        {me.role === "learner" && (
          <Action click={() => open("book")}>Book lesson</Action>
        )}
      </section>
      <section>
        {(me.role === "parent"
          ? ["progress", "licence"]
          : ["progress", "licence", "documents"]
        ).map((tab) => (
          <LinkRow key={tab} onClick={() => open("person", p.id, { tab })}>
            {words(tab)}
          </LinkRow>
        ))}
        <LinkRow onClick={() => go("billing")}>Invoices & payments</LinkRow>
        <LinkRow
          onClick={me.role === "learner" ? () => go("practice") : undefined}
          sub={p.ready ? "Ready for the LL test" : "Keep practising"}
        >
          Practice tests
        </LinkRow>
        {p.stage === "Passed" && me.role === "learner" && (
          <form
            onSubmit={async (e) => {
              const el = e.currentTarget;
              if (await post("reviews", dataOf(e), "Review saved")) el.reset();
            }}
          >
            <h3>How did we do?</h3>
            <textarea required name="note" aria-label="Your review" />
            <Action>Send review</Action>
            <a href="#home">Explore more courses →</a>
          </form>
        )}
      </section>
    </div>
  );
}

export function Person() {
  const { s, me, modal, open, post } = useDesk(),
    p = find(s.learners, modal!.id)!,
    staff = isOffice(me);
  const tabs =
    me.role === "instructor"
      ? ["progress"]
      : me.role === "officer"
        ? ["progress", "licence", "documents"]
        : me.role === "parent"
          ? ["progress", "licence", "bills"]
          : ["progress", "licence", "documents", "bills"];
  const [tab, set] = useState<string>(modal!.tab || "progress"),
    [sig, save] = useState(""),
    [fileErr, setFileErr] = useState("");
  const linked = (k: string): Row[] =>
    s[k]
      .filter((l: Row) => l.learnerId === p.id)
      .sort((a: Row, b: Row) =>
        (b.date + (b.time || "")).localeCompare(a.date + (a.time || "")),
      );
  const history = linked("lessons"),
    assessed = history.filter((l) => l.note),
    tests = linked("tests"),
    c = find(s.courses, p.courseId)!;
  const upload = async (kind: string, data: string) => {
    if (await post("documents", { learnerId: p.id, kind, data })) save("");
  };
  const status = async (e: FormEvent<HTMLFormElement>) => {
    const d = dataOf(e);
    await post("licences", { learnerId: p.id, ...d });
  };
  return (
    <Sheet title={p.name} sub={c.name + " / " + p.stage}>
      <Tabs list={tabs} value={tab} set={set} />
      {tab === "progress" && (
        <>
          <p>{[p.phone, p.address, p.time].filter(Boolean).join(" · ")}</p>
          {staff && (
            <div className="op-bar">
              <Action
                click={() => open("book", undefined, { learnerId: p.id })}
              >
                Book lesson
              </Action>
              {p.enquiryId && (
                <Action primary={false} click={() => open("lead", p.enquiryId)}>
                  Enquiry
                </Action>
              )}
            </div>
          )}
          <h3>Handover · {p.remaining} lessons left</h3>
          {assessed.length ? (
            assessed.map((l) => (
              <article className="op-log" key={l.id}>
                <small>
                  {day(l.date, true)} ·{" "}
                  {find(s.instructors, l.instructorId)?.name}
                </small>
                <strong>{l.note}</strong>
                <p>
                  {Object.entries(l.scores || {})
                    .map(([k, v]) => k + " " + v + "/5")
                    .join(" · ")}
                </p>
              </article>
            ))
          ) : (
            <Empty>No assessments yet.</Empty>
          )}
          <h3>Practice · {p.ready ? "Ready" : "In progress"}</h3>
          {linked("attempts")
            .slice(0, 3)
            .map((a) => (
              <p key={a.id}>
                {day(a.date)} · {a.score}/15
              </p>
            ))}
          <h3>Lesson history</h3>
          {history.map((l) => (
            <LessonRow l={l} key={l.id} />
          ))}
        </>
      )}
      {tab === "documents" && (
        <>
          <h3>Documents</h3>
          {linked("documents").map((d) => (
            <a
              className="op-item"
              target="_blank"
              rel="noreferrer"
              href={"/api/v1/documents/" + d.id + "?view=1"}
              key={d.id}
            >
              {d.kind} · {day(d.date, true)} ↗
            </a>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const el = e.currentTarget,
                d = dataOf(e),
                reader = new FileReader();
              setFileErr("");
              if (!(d.data instanceof File) || !d.data.size) {
                setFileErr("Please choose a file to upload.");
                return;
              }
              if (d.data.size > 3145728) {
                setFileErr("The file is larger than 3 MB. Choose a smaller scan or photo.");
                return;
              }
              reader.onload = () => {
                void upload(d.kind, String(reader.result));
                el.reset();
              };
              reader.onerror = () => {
                setFileErr("Could not read that file. Please try another.");
              };
              reader.readAsDataURL(d.data);
            }}
          >
            {fileErr && <Warning>{fileErr}</Warning>}
            <label>
              Proof
              <select name="kind">
                <option>ID</option>
                <option>Address</option>
                <option>Photo</option>
              </select>
            </label>
            <label>
              JPEG or PNG · PDF for proofs · max 3 MB
              <input
                type="file"
                accept="image/png,image/jpeg,application/pdf"
                name="data"
                required
              />
            </label>
            <Action>Upload document</Action>
          </form>
          {!p.signature && (
            <>
              <Signature save={save} />
              <Action
                click={() => void upload("Signature", sig)}
                disabled={!sig}
              >
                Save signature
              </Action>
            </>
          )}
        </>
      )}
      {tab === "bills" && (
        <>
          <h3>{rupee(p.owed)} outstanding</h3>
          {linked("invoices").map((r) => (
            <LinkRow
              key={r.id}
              onClick={() => open("bill", r.id)}
              sub={day(r.date, true)}
              extra={rupee(r.total)}
            >
              {r.stream}
            </LinkRow>
          ))}
        </>
      )}
      {tab === "licence" && (
        <>
          <Road p={p} />
          <p>
            {p.llTest && "LL test · " + day(p.llTest, true)}
            <br />
            {p.ll && p.ll + " · Issued " + day(p.issued, true)}
            <br />
            {p.earliest && "Earliest driving test · " + day(p.earliest, true)}
          </p>
          {tests.map((t) => (
            <article className="op-log" key={t.id}>
              <strong>
                Attempt {t.attempt} · {t.result}
              </strong>
              <p>
                {day(t.date, true)} · {t.time} ·{" "}
                {find(s.vehicles, t.vehicleId)?.name}
              </p>
              {staff && t.result === "Booked" && (
                <div className="op-bar">
                  {["Passed", "Failed"].map((result) => (
                    <Action
                      key={result}
                      click={() => {
                        if (confirm("Record result as " + result + "?"))
                          void post("tests/" + t.id, { result });
                      }}
                    >
                      {result}
                    </Action>
                  ))}
                </div>
              )}
            </article>
          ))}
          {staff &&
            p.enrolled &&
            p.stage !== "Passed" &&
            p.stage !== "Booked" && (
              <>
                {!p.issued || p.stage === "Expired" ? (
                  <>
                    <Action
                      primary={false}
                      click={() =>
                        void post("licences", {
                          learnerId: p.id,
                          applied: true,
                        })
                      }
                    >
                      Mark LL applied
                    </Action>
                    <form onSubmit={status}>
                      <label>
                        LL test date
                        <input type="date" name="llTest" required />
                      </label>
                      <Action>Save LL test</Action>
                    </form>
                    <form onSubmit={status}>
                      <label>
                        Learner’s licence number
                        <input name="ll" required />
                      </label>
                      <label>
                        Issued
                        <input
                          type="date"
                          max={s.today}
                          name="issued"
                          required
                        />
                      </label>
                      <Action>Record licence</Action>
                    </form>
                  </>
                ) : (
                  <>
                    {p.stage === "Failed" && (
                      <>
                        <p>Allow {s.config.retest} days before a retest.</p>
                        <Action
                          click={() =>
                            open("book", undefined, {
                              learnerId: p.id,
                              extra: true,
                            })
                          }
                        >
                          Book extra lesson
                        </Action>
                      </>
                    )}
                    <form
                      onSubmit={(e) =>
                        void post("tests", { ...dataOf(e), learnerId: p.id })
                      }
                    >
                      <h3>RTO test · Demo</h3>
                      <p>
                        Reserve the most practised vehicle. Confirmation is
                        recorded locally.
                      </p>
                      <div className="op-pair">
                        <label>
                          Date
                          <input
                            type="date"
                            name="date"
                            required
                            min={p.earliest}
                            max={plus(p.expires, -1)}
                          />
                        </label>
                        <label>
                          Time
                          <input type="time" name="time" step={900} required />
                        </label>
                      </div>
                      {p.owed > 0 && (
                        <label>
                          Override reason for balance of {rupee(p.owed)}
                          <input name="override" required />
                        </label>
                      )}
                      <Action>Book RTO test</Action>
                    </form>
                  </>
                )}
              </>
            )}
        </>
      )}
    </Sheet>
  );
}
export function Quiz() {
  const { s, post } = useDesk(),
    [quiz, start] = useState<Row>(),
    [answers, mark] = useState<number[]>([]),
    [result, end] = useState<Row>();
  const q = quiz?.questions[answers.length];
  return (
    <section className="op-panel">
      <div className="op-kicker">
        Sarathi Parivahan · Indian LL Mock Test
      </div>
      {!q && !result && (
        <>
          <h2>RTO Learner’s Licence Practice</h2>
          <p>
            15 real-life questions from Indian MV Act rules &amp; IRC:67 road
            signs. Pass mark: {s.config.pass}/15 · {s.config.ready}% average
            across last 3 attempts for RTO test readiness.
          </p>
        </>
      )}
      {q ? (
        <>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              marginBottom: 8,
            }}
          >
            <h3 style={{ margin: 0 }}>
              Question {answers.length + 1} / 15
            </h3>
            {q.category && (
              <span className="j-status-pill" data-tone="amber">
                {q.category}
              </span>
            )}
          </div>
          <div
            style={{
              height: 6,
              borderRadius: 999,
              background: "var(--t-bar-track, #262b31)",
              overflow: "hidden",
              marginBottom: 12,
            }}
            aria-hidden="true"
          >
            <div
              style={{
                width: `${Math.round(((answers.length + 1) / 15) * 100)}%`,
                height: "100%",
                background: "var(--t-accent, #f5a623)",
                transition: "width .2s ease",
              }}
            />
          </div>
          <RoadSignSvg sign={q.sign} />
          <h2>{q.text}</h2>
          {q.options.map((o: string, i: number) => (
            <LinkRow key={o} onClick={() => mark([...answers, i])}>
              {o}
            </LinkRow>
          ))}
        </>
      ) : quiz && !result ? (
        <>
          <h3>All 15 questions answered</h3>
          <p>Submit your mock test to view your official score and answer key.</p>
          <Action
            click={async () =>
              end(await post("practice/" + quiz.id, { answers }))
            }
          >
            Submit answers
          </Action>
        </>
      ) : (
        <>
          {result && (
            <>
              <h2>
                {result.score} / 15 ·{" "}
                {result.passed ? "Passed" : "Keep practising"}
              </h2>
              {quiz?.questions.map(
                (r: Row, i: number) =>
                  answers[i] !== result.correct[i] && (
                    <div key={i} style={{ marginBottom: 12 }}>
                      <RoadSignSvg sign={r.sign} />
                      <p style={{ margin: "0 0 4px" }}>{r.text}</p>
                      <small style={{ display: "block", color: "var(--t-danger-ink, #f87171)" }}>
                        Your answer: {r.options[answers[i]] ?? "—"}
                      </small>
                      <small style={{ display: "block", color: "var(--t-ok-ink, #4ade80)" }}>
                        Correct answer: <strong>{r.options[result.correct[i]]}</strong>
                      </small>
                    </div>
                  ),
              )}
            </>
          )}
          <Action
            click={async () => {
              start(await post("practice/start"));
              mark([]);
              end(undefined);
            }}
          >
            Start practice test
          </Action>
        </>
      )}
      {answers.length > 0 && !result && (
        <button type="button" onClick={() => mark(answers.slice(0, -1))}>
          Previous question
        </button>
      )}
    </section>
  );
}
