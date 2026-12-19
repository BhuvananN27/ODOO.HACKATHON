import { Pool, type PoolClient } from "pg";
import { courses, defaults, type School } from "../data";
import { active, windowOf, utc, at } from "../../../packages/shared/rules";

const tables = [
  "users",
  "learners",
  "enquiries",
  "vehicles",
  "instructors",
  "lessons",
  "leave",
  "documents",
  "attempts",
  "tests",
  "usage",
  "services",
  "fuel",
  "fines",
  "invoices",
  "payments",
  "breakdowns",
  "shares",
  "outbox",
  "audit",
  "reviews",
  "quizzes",
] as const;
// Each record keeps the shape expected by the existing school actions.
const select = tables
  .map(
    (t) =>
      "'" +
      t +
      "', (SELECT coalesce(jsonb_agg(" +
      (t === "lessons"
        ? "l.data || jsonb_strip_nulls(jsonb_build_object('scores',g.scores))"
        : "l.data") +
      " order by l.id),'[]') FROM \"" +
      t +
      '" l ' +
      (t === "lessons" ? "LEFT JOIN skill_logs g ON g.lesson_id=l.id" : "") +
      ")",
  )
  .join(",");
export async function postgres(connectionString: string) {
  const pool = new Pool({ connectionString });
  await pool.query(
    tables
      .map(
        (t) =>
          'CREATE TABLE IF NOT EXISTS "' +
          t +
          '" (id integer PRIMARY KEY,data jsonb NOT NULL);',
      )
      .join("") +
      `
 CREATE UNIQUE INDEX IF NOT EXISTS user_email ON users (lower(data->>'email'));
 CREATE TABLE IF NOT EXISTS courses(id integer PRIMARY KEY,data jsonb NOT NULL);
 CREATE TABLE IF NOT EXISTS files(id integer PRIMARY KEY,data text NOT NULL);
 CREATE TABLE IF NOT EXISTS skill_logs(lesson_id integer PRIMARY KEY REFERENCES lessons(id),scores jsonb NOT NULL);
 CREATE TABLE IF NOT EXISTS lesson_slots(lesson_id integer REFERENCES lessons(id), learner_id integer NOT NULL, instructor_id integer NOT NULL,vehicle_id integer NOT NULL,slot_start bigint NOT NULL,
 UNIQUE(learner_id,slot_start), UNIQUE(instructor_id,slot_start), UNIQUE(vehicle_id,slot_start));`,
  );
  // Install only the school's existing course definitions. Never import demo accounts or transactions.
  await pool.query(
    "INSERT INTO courses SELECT (value->>'id')::int,value FROM jsonb_array_elements($1) ON CONFLICT DO NOTHING",
    [
      JSON.stringify(
        courses.map((c) => ({ ...c, minutes: c.type === "car" ? 45 : 30 })),
      ),
    ],
  );
  async function read(client: PoolClient | Pool = pool): Promise<School> {
    const row = (
      await client.query(
        "SELECT jsonb_build_object(" +
          select +
          ",'courses',(SELECT jsonb_agg(data ORDER BY id) FROM courses)) AS school",
      )
    ).rows[0];
    const catalog: typeof courses = row.school.courses ?? [];
    if (
      catalog.length !== courses.length ||
      catalog.some(
        (c, i) =>
          c.id !== i + 1 ||
          c.type !== courses[i].type ||
          !Number.isFinite(c.price) ||
          c.price < 0 ||
          !Number.isInteger(c.count) ||
          c.count < 0 ||
          c.minutes !== (c.type === "car" ? 45 : 30),
      )
    )
      throw Error("Invalid FirstGear course configuration");

    return { ...row.school, config: { ...defaults } };
  }
  async function change<T>(
    fn: (s: School, save?: (id: number, data: string) => void) => T,
  ) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      // Serialize availability checks and writes across all API processes for this single school.
      await client.query("SELECT pg_advisory_xact_lock(917381)");
      const before = await read(client),
        state = structuredClone(before);
      const uploads: [number, string][] = [];
      const result = fn(state, (id, data) => uploads.push([id, data]));
      for (const t of tables) {
        const old = new Map(
          before[t].map((r) => [r.id, JSON.stringify(r)] as const),
        );
        const changed = state[t].filter(
          (r) => old.get(r.id) !== JSON.stringify(r),
        );
        const ids = new Set(state[t].map((r) => r.id));
        const removed = before[t]
          .filter((r) => !ids.has(r.id))
          .map((r) => r.id);
        if (t === "lessons" && (changed.length || removed.length)) {
          const keys = [...removed, ...changed.map((r) => r.id)];
          await client.query(
            "DELETE FROM lesson_slots WHERE lesson_id=ANY($1)",
            [keys],
          );
          await client.query("DELETE FROM skill_logs WHERE lesson_id=ANY($1)", [
            keys,
          ]);
        }
        if (removed.length)
          await client.query('DELETE FROM "' + t + '" WHERE id=ANY($1)', [
            removed,
          ]);
        for (const row of changed) {
          const data = { ...row };
          if ("scores" in data) delete data.scores;
          await client.query(
            'INSERT INTO "' +
              t +
              '" VALUES($1,$2) ON CONFLICT(id) DO UPDATE SET data=excluded.data',
            [row.id, data],
          );
          if (t !== "lessons") continue;
          const l = row as School["lessons"][number];
          if (l.scores)
            await client.query("INSERT INTO skill_logs VALUES($1,$2)", [
              l.id,
              l.scores,
            ]);
          if (active(l)) {
            const [a, b] = windowOf(l, state.config.buffer);
            for (let m = a; m < b; m += 15)
              await client.query(
                "INSERT INTO lesson_slots VALUES($1,$2,$3,$4,$5)",
                [
                  l.id,
                  l.learnerId,
                  l.instructorId,
                  l.vehicleId,
                  utc(l.date, at(m)),
                ],
              );
          }
        }
      }
      for (const pair of uploads)
        await client.query("INSERT INTO files VALUES($1,$2)", pair);
      await client.query("COMMIT");
      return result;
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }
  return {
    read,
    change,
    file: async (id: number) =>
      (await pool.query("SELECT data FROM files WHERE id=$1", [id])).rows[0]
        ?.data as string,
    db: { close: () => pool.end() },
  };
}
