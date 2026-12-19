import { day, find, rupee, useDesk, words, type Row } from "../../ops/elements";
import { Billing } from "./Billing";
import { Practice } from "./Practice";
import "./portal.css";

export function Portal({ page }: { page: string }) {
  const { s, me, open, go } = useDesk();
  const learner = find(s.learners, me.learnerId);
  const course = find(s.courses, learner?.courseId);
  if (!learner || !course)
    return <p role="alert">No linked course. Contact the school office.</p>;
  const parent = me.role === "parent";
  const lessons: Row[] = s.lessons
    .filter((x: Row) => x.learnerId === learner.id)
    .sort((a: Row, b: Row) => (a.date + a.time).localeCompare(b.date + b.time));
  const upcoming = lessons.filter(
    (l) => l.status === "scheduled" && l.date + l.time >= s.today + s.now,
  );
  const history = lessons.filter((l) => !upcoming.includes(l)).reverse();
  const done = history.filter((l) => l.status === "completed");
  const completed = done.filter((l) => l.kind === "course").length;
  const percent = course.count
    ? Math.round((100 * completed) / course.count)
    : 0;
  const schedule = page === "schedule",
    progress = page === "progress";
  const missing = [];
  if (!s.instructors.length) missing.push("an instructor");
  if (!s.vehicles.some((v: Row) => v.type === course.type))
    missing.push(course.type === "scooter" ? "a scooter" : "a car");
  const book = !parent && (
    <button
      className="op-hot"
      disabled={missing.length > 0}
      aria-describedby={missing.length ? "booking-setup" : undefined}
      onClick={() => open("book", undefined, { learnerId: learner.id })}
    >
      Book lesson
    </button>
  );
  function list(rows: Row[]) {
    return rows.length ? (
      rows.map((l) => {
        const detail = (
          <div>
            <strong>
              {day(l.date, true)} · {l.time} · {l.minutes} min
            </strong>
            <p>
              {find(s.instructors, l.instructorId)?.name} ·{" "}
              {find(s.vehicles, l.vehicleId)?.name}{" "}
              {l.pickup ? "· Home pickup" : ""}
            </p>
            <small>
              {words(l.kind)} · {words(l.status)}
            </small>
            {l.note && <p>{l.note}</p>}
            {l.scores && (
              <small>
                {Object.entries(l.scores)
                  .map(([k, v]) => k + " " + v + "/5")
                  .join(" · ")}
              </small>
            )}
          </div>
        );
        return parent ? (
          <div className="op-item" key={l.id}>
            {detail}
          </div>
        ) : (
          <button
            className="op-item"
            key={l.id}
            onClick={() => open("lesson", l.id)}
          >
            {detail}
            <span>View</span>
          </button>
        );
      })
    ) : (
      <p>No lessons to show.</p>
    );
  }
  if (page === "billing") return <Billing course={course} />;
  if (page === "practice" && !parent) return <Practice />;
  return (
    <div className="fg-user op-stack">
      <section className="op-panel op-stack">
        <div className="fg-line">
          <div>
            <div className="op-kicker">
              {course.name} · {course.minutes} min
            </div>
            <h2>{learner.name}</h2>
          </div>
          {!progress && book}
        </div>
        {!parent && !progress && missing.length > 0 && (
          <p id="booking-setup" role="status">
            Booking will open once the school adds {missing.join(" and ")}.
            Please contact the school office.
          </p>
        )}
        {!parent && !schedule && !progress && (
          <p>
            {learner.phone} · {me.email}
            <br />
            {learner.address}
          </p>
        )}
        <div className="fg-grid">
          {[
            [course.count || "Flexible", "Course lessons"],
            [course.count ? completed : done.length, "Completed"],
            [
              !learner.enrolled ? "Trial only" : course.count ? learner.remaining : "Pay per lesson",
              "Available to book",
            ],
            [rupee(learner.owed), "Pending fees"],
          ].map(([v, k]) => (
            <div key={k}>
              <small>{k}</small>
              <h3>{v}</h3>
            </div>
          ))}
        </div>
        {!learner.enrolled && <p role="status">Your account is active. Course enrolment is pending school confirmation.</p>}
        {learner.enrolled && !!course.count && (
          <>
            <progress
              aria-label="Completed course lessons"
              max={course.count}
              value={completed}
            />
            <small>
              {percent}% completed · Scheduled lessons and chargeable absences
              use booking credits.
            </small>
          </>
        )}
      </section>
      {!progress && (
        <section className="op-panel op-stack">
          <h2>{schedule ? "Upcoming lessons" : "Next lesson"}</h2>
          {list(schedule ? upcoming : upcoming.slice(0, 1))}
          {!schedule && (
            <button onClick={() => go("schedule")}>All bookings</button>
          )}
        </section>
      )}
      {!schedule && (
        <>
          <section className="op-panel op-stack">
            <div className="fg-line">
              <h2>Licence milestones</h2>
              <strong>
                {learner.fullLicence ? "Licensed" : learner.stage}
              </strong>
            </div>
            <p>
              {learner.ready ? "RTO Ready" : "RTO readiness pending"} ·{" "}
              {s.attempts.length} practice tests
            </p>
            {[
              ["Enrolled", learner.enrolled && learner.date],
              ["Learner’s licence", learner.issued],
              ["Eligible from", learner.earliest],
              ["Expires", learner.expires],
            ].map(
              ([label, date]) =>
                date && (
                  <p key={label}>
                    {label} · {day(date, true)}
                  </p>
                ),
            )}
            {s.tests.map((t: Row) => (
              <p key={t.id}>
                {day(t.date, true)} · {t.time} · {t.result}
              </p>
            ))}
          </section>
          {parent || progress ? (
            <section className="op-panel op-stack">
              <h2>Skills and attendance</h2>
              <p>
                {done.length} attended ·{" "}
                {history.filter((l) => l.status === "absent").length} absent
              </p>
              <div className="fg-grid">
                {s.skills.map((skill: string) => {
                  const marks = done.filter((l) => l.scores?.[skill]);
                  return (
                    <div key={skill}>
                      <small>{skill}</small>
                      <h3>
                        {marks.length
                          ? marks[0].scores[skill] + " / 5"
                          : "Unrated"}
                      </h3>
                      {marks.length > 1 && (
                        <small>Previously {marks[1].scores[skill]} / 5</small>
                      )}
                    </div>
                  );
                })}
              </div>
              {s.reviews.map((r: Row) => (
                <p key={r.id}>
                  {day(r.date, true)} · {r.note}
                </p>
              ))}
            </section>
          ) : (
            <button onClick={() => go("progress")}>
              View skills and attendance
            </button>
          )}
        </>
      )}
      <section className="op-panel op-stack">
        <h2>Lesson history</h2>
        {list(schedule || progress || parent ? history : history.slice(0, 3))}
      </section>
    </div>
  );
}
