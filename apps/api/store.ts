import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { type School, emptySchool, seed } from "./data";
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
 CREATE TABLE IF NOT EXISTS lesson_slots(lesson_id INTEGER NOT NULL,learner_id INTEGER NOT NULL,vehicle_id INTEGER NOT NULL,instructor_id INTEGER NOT NULL,slot_start INTEGER NOT NULL,
 UNIQUE(learner_id,slot_start), UNIQUE(vehicle_id,slot_start), UNIQUE(instructor_id,slot_start));
 `);
  const insert = db.prepare("INSERT INTO lesson_slots VALUES (?,?,?,?,?)");
  const read = () => {
    const state = orm.select().from(schools).get()?.state;
    if (state) {
      state.vehicleAssignments ??= [];
      state.vehicleHistory ??= [];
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
    if (previous) for (const l of changed) remove.run(l.id);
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
  const reset = () =>
    db
      .transaction(() => {
        db.exec("DELETE FROM files");
        commit(seed(today));
      })
      .immediate();
  const resetEmpty = () =>
    db
      .transaction(() => {
        db.exec("DELETE FROM files");
        commit(emptySchool());
      })
      .immediate();
  if (!read()) {
    if (process.env.FRESH_DB === "1") resetEmpty();
    else reset();
  }
  const save = db.prepare("INSERT INTO files VALUES (?,?)");
  const load = db.prepare("SELECT data FROM files WHERE id=?");
  return {
    db,
    reset,
    resetEmpty,
    read: () => read()!,
    save: (id: number, data: string) => save.run(id, data),
    file: (id: number) => (load.get(id) as { data: string }).data,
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
