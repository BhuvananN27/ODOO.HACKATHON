import { store } from "./store";

const fresh = process.argv.includes("--fresh") || process.env.FRESH_DB === "1";
const dataPath = process.env.DATA_PATH || undefined;
const school = store(dataPath);

if (fresh) {
  school.resetEmpty();
  school.db.close();
  console.log(
    "Fresh empty database initialized (0 users, 0 instructors, 0 learners, 0 vehicles). Restart the API to complete first-time owner setup.",
  );
} else {
  school.reset();
  school.db.close();
  console.log(
    "Demo school reset. Restart the API to invalidate active sessions.",
  );
}
