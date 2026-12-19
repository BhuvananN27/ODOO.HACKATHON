import Fastify from "fastify";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import { timingSafeEqual, randomBytes } from "node:crypto";
import { z } from "zod";
import { register } from "./auth/register";
import { catalog } from "./user/catalog";
import { postgres } from "./user/postgres";
import { receipt } from "./user/receipt";
import { store } from "./store";
import { hash, add, type User } from "./data";
import { report, view, staff, reminders } from "./views";
import { clock, pay } from "../../packages/shared/rules";
import { mutate, availability, requireThat, id } from "./actions";

export async function createApp(path?: string, now = Date.now) {
  const live = !path && !!process.env.DATABASE_URL;
  const school = live
    ? await postgres(process.env.DATABASE_URL!)
    : store(path, clock(now()).today);
  const app = Fastify({ bodyLimit: 4400000 });
  await app.register(cookie, { secret: randomBytes(48).toString("hex") });
  await app.register(rateLimit, { global: false });
  const sessions = new Map<string, { id: number; expiry: number }>();
  const base = "/api/v1";
  app.setErrorHandler((err: any, req, reply) => {
    const status =
      err instanceof z.ZodError
        ? 400
        : ["SQLITE_CONSTRAINT_UNIQUE", "23505"].includes(err.code)
          ? 409
          : err.statusCode || 500;
    if (status === 500) console.error(err);
    reply.code(status).send({
      error:
        status === 500
          ? "Could not save. Please retry."
          : err instanceof z.ZodError
            ? err.issues
                .map((i) => i.path.join(".") + " " + i.message)
                .slice(0, 3)
                .join(", ")
            : ["SQLITE_CONSTRAINT_UNIQUE", "23505"].includes(err.code)
              ? "Time slot taken"
              : err.message,
    });
  });
  app.addHook("onRequest", async (req, reply) => {
    reply.header("cache-control", "no-store");
    if (req.method === "POST") {
      requireThat(
        req.headers["sec-fetch-site"] !== "cross-site",
        "Cross-site action refused",
        403,
      );
      requireThat(
        req.headers["content-type"]?.split(";")[0] === "application/json",
        "JSON body required",
        415,
      );
    }
  });
  const limits = { config: { rateLimit: { max: 40, timeWindow: "1 minute" } } };
  if (live) {
    app.get(base + "/auth/courses", async () => catalog(await school.read()));
    app.post(base + "/auth/register", limits, async (req, res) => {
      const result = await school.change((s) => register(s, req.body, clock(now()).today));
      return res.code(201).send(result);
    });
  }
  app.post(base + "/login", limits, async (req, res) => {
    const { email, password } = z
      .object({ email: z.email(), password: z.string().max(128) })
      .parse(req.body);
    const row = (await school.read()).users.find(
      (u) => u.email === email.toLowerCase(),
    );
    const check = hash(password, row?.hash.split(":")[0]);
    requireThat(
      row && timingSafeEqual(Buffer.from(check), Buffer.from(row.hash)),
      "Check your email and password",
      401,
    );
    const { hash: unused, ...user } = row;
    const key = randomBytes(32).toString("hex");
    sessions.set(key, { id: user.id, expiry: now() + 12 * 3600000 });
    return res
      .setCookie("fg", key, {
        signed: true,
        httpOnly: true,
        sameSite: "strict",
        path: base,
        maxAge: 43200,
      })
      .send(user);
  });
  app.post(base + "/logout", async (req, res) => {
    const key = req.unsignCookie(req.cookies.fg || "").value;
    if (key) sessions.delete(key);
    return res.clearCookie("fg", { path: base }).send({ ok: true });
  });
  app.get(base + "/share/:token", async (req) => {
    const { token } = z.object({ token: z.string() }).parse(req.params);
    const link = (await school.read()).shares.find(
      (x) => x.token === token && !x.revoked && x.expires > clock(now()).today,
    );
    requireThat(link, "Report expired or revoked", 404);
    return link.report;
  });
  app.route({
    method: ["GET", "POST"],
    url: base + "/*",
    config: { rateLimit: { max: 600, timeWindow: "1 minute" } },
    handler: async (req, res) => {
      const route = req.url.split("?")[0].slice(base.length);
      const ms = now(),
        c = clock(ms);
      const key = req.unsignCookie(req.cookies.fg || "").value;
      const session = key ? sessions.get(key) : undefined;
      if (route === "/auth/mode" && req.method === "GET") return { live };
      const s = await school.read();
      const account =
        session && session.expiry > ms
          ? s.users.find((x) => x.id === session.id)
          : undefined;
      const user: User | undefined = account
        ? (({ hash, ...u }) => u)(account)
        : undefined;
      if (route === "/session" && req.method === "GET")
        return res.send(user ?? null);
      const publicForm = route === "/enquiries" && req.method === "POST";
      requireThat(user || publicForm, "Please sign in", 401);
      if (req.method === "POST") {
        const actor = user || {
          id: 0,
          name: "Public",
          email: "",
          role: "learner" as const,
        };
        requireThat(actor.role !== "parent" || publicForm, "Read only", 403);
        return school.change(
          (state, save?: (id: number, data: string) => void) => {
            const files = save
              ? { save }
              : "save" in school
                ? school
                : undefined;
            if (!files) throw Error("Missing file store");
            const result = mutate(state, actor, c, ms, route, req.body, files);
            add(state.audit, {
              date: c.today,
              time: c.now,
              actor: actor.name,
              action: route,
              detail: JSON.stringify(result ?? { ok: true }, (k, v) =>
                ["token", "correct", "questions"].includes(k) ? undefined : v,
              ).slice(0, 1000),
            });
            reminders(state, c);
            return result ?? { ok: true };
          },
        );
      }
      requireThat(user, "Please sign in", 401);
      if (route.startsWith("/user/receipts/")) {
        const key = id.parse(route.split("/")[3]);
        return res
          .type("text/plain; charset=utf-8")
          .header(
            "Content-Disposition",
            "attachment; filename=FirstGear-" + key + ".txt",
          )
          .send(receipt(s, user, key));
      }
      if (route === "/me") return user;
      if (route === "/state") return view(s, user, c);
      if (route === "/availability")
        return availability(s, user, ms, req.query);
      if (route.startsWith("/documents/")) {
        const d = s.documents.find(
          (x) => x.id === id.parse(route.split("/")[2]),
        );
        requireThat(
          d &&
            (staff(user) ||
              (user.role === "learner" && user.learnerId === d.learnerId)),
          "Unavailable",
          403,
        );
        const [media, data] = (await school.file(d.id)).split(",");
        return res
          .header("x-content-type-options", "nosniff")
          .header(
            "content-disposition",
            'attachment; filename="record.' +
              media.split("/")[1].split(";")[0] +
              '"',
          )
          .type(media.split(";")[0].slice(5))
          .send(Buffer.from(data, "base64"));
      }
      requireThat(staff(user), "Office access required", 403);
      if (route === "/analytics/summary")
        return report(
          s,
          z.object({ range: z.enum(["day", "week", "month"]) }).parse(req.query)
            .range,
          c.today,
        );
      if (route === "/payroll") {
        const { month } = z
          .object({ month: z.string().regex(/^\d{4}-\d{2}$/) })
          .parse(req.query);
        return s.instructors.map((i) => ({
          instructorId: i.id,
          name: i.name,
          rate: i.rate,
          ...pay(
            s.lessons.filter(
              (x) => x.instructorId === i.id && x.date.startsWith(month),
            ),
            i.rate,
            s.config.payLate,
          ),
        }));
      }
      throw Object.assign(new Error("Not found"), { statusCode: 404 });
    },
  });
  async function tick() {
    const c = clock(now());
    await school.change((s) => reminders(s, c));
    for (const [key, session] of sessions)
      if (session.expiry < now()) sessions.delete(key);
  }
  await tick();
  const timer = setInterval(() => void tick().catch(console.error), 30 * 60000);
  timer.unref();
  app.addHook("onClose", async () => {
    clearInterval(timer);
    await school.db.close();
  });
  return app;
}
