import { courses, type School } from "../data";
// SQLite demo schools do not carry a database catalogue.
export function catalog(s: School & { courses?: typeof courses }) {
  return s.courses ?? courses;
}
