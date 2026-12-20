import Database from "better-sqlite3";

const db = new Database("data/judging-school.sqlite", {
  readonly: true,
  fileMustExist: true,
});
try {
  const tables = db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
  console.log("SQLite tables", tables.map(t => t.name).join(", "));
  console.table(db.prepare(`
    SELECT json_array_length(state,'$.enquiries') AS enquiries,
           json_array_length(state,'$.learners') AS learners,
           json_array_length(state,'$.lessons') AS lessons,
           json_array_length(state,'$.invoices') AS invoices,
           json_array_length(state,'$.payments') AS payments,
           (SELECT count(*) FROM lesson_slots) AS reserved_slots
    FROM schools WHERE id=1
  `).all());
} finally {
  db.close();
}
