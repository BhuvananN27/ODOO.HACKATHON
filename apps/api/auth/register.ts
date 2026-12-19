import { z } from "zod";
import { add, hash, type School } from "../data";
import { requireThat } from "../actions";
import { catalog } from "../user/catalog";
import { days } from "../../../packages/shared/rules";

const form = z.strictObject({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().toLowerCase().pipe(z.email()),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d ()-]{7,24}$/)
    .refine(
      (x) => /^\d{7,15}$/.test(x.replace(/\D/g, "")),
      "Enter 7 to 15 digits",
    ),
  courseId: z.number().int().positive(),
  password: z.string().min(8).max(128),
});
export function register(s: School, body: unknown, date: string) {
  const { name, email, phone, courseId, password } = form.parse(body);
  requireThat(
    catalog(s).some((c) => c.id === courseId),
    "Choose an available course",
    400,
  );
  requireThat(
    !s.users.some((u) => u.email.toLowerCase() === email),
    "This email is already registered. Sign in instead.",
    409,
  );
  const details = { name, phone, courseId, date, time: "", address: "" };
  const enquiry = add(s.enquiries, {
    ...details,
    status: "New",
    channel: "Web",
    hasLL: false,
    trial: false,
    followUp: days(date, 1),
  });
  const learner = add(s.learners, {
    ...details,
    enquiryId: enquiry.id,
    enrolled: false,
    fullLicence: false,
  });
  enquiry.learnerId = learner.id;
  add(s.users, {
    name,
    email,
    role: "learner",
    learnerId: learner.id,
    hash: hash(password),
  });
  return { ok: true };
}
