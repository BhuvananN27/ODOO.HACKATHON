import { store } from "./store";
const school = store();
school.reset();
school.db.close();
console.log(
  "Demo school reset. Restart the API to invalidate active sessions.",
);
