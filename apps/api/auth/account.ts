import { z } from "zod";
import { add, hash } from "../data";
import { postgres } from "../user/postgres";
process.loadEnvFile(".env.firstgear.local");
// Local operator provisioning only. Learner sign-up remains part of school enrolment.
const input = z
  .object({
    name: z.string().trim().min(1),
    email: z.email().toLowerCase(),
    password: z.string().min(12).max(128),
  })
  .and(
    z.discriminatedUnion("role", [
      z.object({ role: z.literal("admin") }),
      z.object({
        role: z.literal("parent"),
        learnerId: z.number().int().positive(),
      }),
    ]),
  );
let raw = "";
for await (const chunk of process.stdin) raw += chunk;
const { password, ...account } = input.parse(JSON.parse(raw));
const db = await postgres(z.string().min(1).parse(process.env.DATABASE_URL));
try {
  await db.change((s) => {
    if (account.role === "admin" && s.users.some((u) => u.role === "admin"))
      throw Error("School already has an administrator");
    if (
      account.role === "parent" &&
      !s.learners.some((l) => l.id === account.learnerId)
    )
      throw Error("Unknown learner");
    add(s.users, { ...account, hash: hash(password) });
  });
} finally {
  await db.db.close();
}
