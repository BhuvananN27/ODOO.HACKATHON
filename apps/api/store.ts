import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { dirname } from "node:path";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { type School, demoDocumentDataUrl, emptySchool, seed } from "./data";
import { active, windowOf, utc, at } from "../../packages/shared/rules";

const schools = sqliteTable("schools", {
  id: integer().primaryKey(),
  state: text({ mode: "json" }).$type<School>().notNull(),
});
export function store(path = "data/school.sqlite", today?: string) {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  const orm = drizzle(db);
  db.exec(`
 CREATE TABLE IF NOT EXISTS schools(id INTEGER PRIMARY KEY,state TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS files(id INTEGER PRIMARY KEY,data TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id INTEGER NOT NULL,expiry INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS lesson_slots(lesson_id INTEGER NOT NULL,learner_id INTEGER NOT NULL,vehicle_id INTEGER NOT NULL,instructor_id INTEGER NOT NULL,slot_start INTEGER NOT NULL,
 UNIQUE(learner_id,slot_start), UNIQUE(vehicle_id,slot_start), UNIQUE(instructor_id,slot_start));
 `);
  const insert = db.prepare("INSERT INTO lesson_slots VALUES (?,?,?,?,?)");
  const read = () => {
    const state = orm.select().from(schools).get()?.state;
    if (state) {
      state.vehicleAssignments ??= [];
      state.vehicleHistory ??= [];
      state.registrationRequests ??= [];
      state.registrationInvites ??= [];
    }
    return state;
  };
  function commit(state: School, previous?: School) {
    // Reset the index only for the initial migration. Reindex changed lessons as
    // a batch, retiring all old slots before any inserts so swaps stay atomic.
    if (!previous) db.exec("DELETE FROM lesson_slots");
    const old = new Map(previous?.lessons.map((l) => [l.id, l]));
    const changed = state.lessons.filter(
      (l) => JSON.stringify(l) !== JSON.stringify(old.get(l.id)),
    );
    const remove = db.prepare("DELETE FROM lesson_slots WHERE lesson_id=?");
    if (previous) {
      const kept = new Set(state.lessons.map((l) => l.id));
      for (const id of old.keys()) if (!kept.has(id)) remove.run(id);
      for (const l of changed) remove.run(l.id);
    }
    for (const l of changed)
      if (active(l)) {
        const [start, end] = windowOf(l, state.config.buffer);
        for (let t = start; t < end; t += 15)
          insert.run(
            l.id,
            l.learnerId,
            l.vehicleId,
            l.instructorId,
            utc(l.date, at(t)),
          );
      }
    orm
      .insert(schools)
      .values({ id: 1, state })
      .onConflictDoUpdate({ target: schools.id, set: { state } })
      .run();
  }
  const save = db.prepare("INSERT INTO files VALUES (?,?)");
  const reset = () =>
    db
      .transaction(() => {
        db.exec("DELETE FROM files");
        db.exec("DELETE FROM sessions");
        const seeded = seed(today);
        commit(seeded);
        for (const doc of seeded.documents) {
          const learner = seeded.learners.find((l) => l.id === doc.learnerId);
          save.run(
            doc.id,
            demoDocumentDataUrl(doc.kind, learner?.name ?? "Learner", doc.date),
          );
        }
      })
      .immediate();
  const resetEmpty = () =>
    db
      .transaction(() => {
        db.exec("DELETE FROM files");
        db.exec("DELETE FROM sessions");
        commit(emptySchool());
      })
      .immediate();
  if (!read()) {
    if (
      process.env.FRESH_DB === "1" ||
      (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO !== "1")
    )
      resetEmpty();
    else reset();
  }
  const load = db.prepare("SELECT data FROM files WHERE id=?");
  const putSession = db.prepare(
    "INSERT OR REPLACE INTO sessions(token,user_id,expiry) VALUES (?,?,?)",
  );
  const findSession = db.prepare(
    "SELECT user_id AS id, expiry FROM sessions WHERE token=?",
  );
  const revokeAccount = db.prepare("DELETE FROM sessions WHERE user_id=?");
  const dropSession = db.prepare("DELETE FROM sessions WHERE token=?");
  const clearExpiredSessions = db.prepare(
    "DELETE FROM sessions WHERE expiry < ?",
  );
  const getMeta = db.prepare("SELECT value FROM meta WHERE key=?");
  const setMeta = db.prepare(
    "INSERT OR IGNORE INTO meta(key,value) VALUES (?,?)",
  );
  return {
    db,
    reset,
    resetEmpty,
    read: () => read()!,
    save: (id: number, data: string) => save.run(id, data),
    file: (id: number) => (load.get(id) as { data: string }).data,
    cookieSecret: () => {
      const existing = getMeta.get("cookie_secret") as
        { value: string } | undefined;
      if (existing) return existing.value;
      const generated = randomBytes(48).toString("hex");
      setMeta.run("cookie_secret", generated);
      return (getMeta.get("cookie_secret") as { value: string }).value;
    },
    setSession: (token: string, userId: number, expiry: number) =>
      putSession.run(token, userId, expiry),
    getSession: (token: string) =>
      findSession.get(token) as { id: number; expiry: number } | undefined,
    revokeSessions: (id: number) => revokeAccount.run(id),
    deleteSession: (token: string) => dropSession.run(token),
    pruneSessions: (nowMs: number) => clearExpiredSessions.run(nowMs),
    change: <T>(fn: (s: School) => T) =>
      db
        .transaction(() => {
          const prev = read()!;
          const state = structuredClone(prev);
          const result = fn(state);
          commit(state, prev);
          return result;
        })
        .immediate(),
  };
}
export type Store = ReturnType<typeof store>;
