import Fastify from "fastify";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import { timingSafeEqual, randomBytes } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve, sep } from "node:path";
import { z } from "zod";
import { store } from "./store";
import { courses, hash, add, type User } from "./data";
import { report, view, staff, reminders } from "./views";
import { clock, pay } from "../../packages/shared/rules";
import { mutate, availability, requireThat, id } from "./actions";
import { handleInstructorGet, handleInstructorPost } from "./instructor";

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".hdr": "application/octet-stream",
};

export async function createApp(path?: string, now = Date.now) {
  const school = store(path, clock(now()).today);
  const trustProxy =
    process.env.TRUST_PROXY === "1" ||
    Boolean(process.env.RAILWAY_ENVIRONMENT || process.env.RENDER);
  const app = Fastify({ bodyLimit: 4400000, trustProxy });
  await app.register(cookie, {
    secret: process.env.SESSION_SECRET || randomBytes(48).toString("hex"),
  });
  await app.register(rateLimit, { global: false });
  const sessions = new Map<string, { id: number; expiry: number }>();
  const base = "/api/v1";
  const demoEnabled = process.env.DISABLE_DEMO_BUTTONS !== "1";
  const distDir = resolve(process.env.WEB_DIST || "apps/web/dist");
  const serveWeb =
    process.env.SERVE_WEB !== "0" && existsSync(join(distDir, "index.html"));
  app.setErrorHandler((err: any, req, reply) => {
    const status =
      err instanceof z.ZodError
        ? 400
        : err.code === "SQLITE_CONSTRAINT_UNIQUE"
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
            : err.code === "SQLITE_CONSTRAINT_UNIQUE"
              ? "Time slot taken"
              : err.message,
    });
  });
  app.addHook("onRequest", async (req, reply) => {
    reply.header("cache-control", "no-store");
    reply.header("x-content-type-options", "nosniff");
    reply.header("x-frame-options", "DENY");
    reply.header("referrer-policy", "same-origin");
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
  app.get(base + "/health", async () => ({ ok: true, time: clock(now()) }));
  app.get(base + "/public/courses", async () => {
    const s = school.read();
    const needsSetup = s.users.length === 0;
    return {
      needsSetup,
      demoMode: demoEnabled && !needsSetup,
      school: {
        name: "FirstGear",
        city: "Pune, India",
        hours: "06:00 – 20:00",
        cars: s.vehicles.filter((v) => v.type === "car" && v.status !== "retired").length,
        scooters: s.vehicles.filter((v) => v.type === "scooter" && v.status !== "retired").length,
        instructors: s.instructors.length,
      },
      courses: courses.map((c) => ({
        id: c.id,
        name: c.name,
        price: c.price,
        minutes: c.minutes,
        count: c.count,
        type: c.type,
        info:
          c.id === 1
            ? "Scooter handling, balance and a road signs class."
            : c.id === 2
              ? "Dual-control car, home pick-up, theory and four simulator sessions."
              : c.id === 3
                ? "Everything in Car Learner plus licence forms, RTO booking and your test-day car."
                : "One hour of focused practice for full licence holders.",
      })),
    };
  });
  const limits = { config: { rateLimit: { max: 40, timeWindow: "1 minute" } } };
  function issueSession(
    req: { protocol: string; headers: Record<string, unknown> },
    res: any,
    user: User,
  ) {
    const key = randomBytes(32).toString("hex");
    sessions.set(key, { id: user.id, expiry: now() + 12 * 3600000 });
    const latestEnquiry = [...school.read().enquiries]
      .reverse()
      .find(
        (e) =>
          e.userId === user.id ||
          (user.learnerId && e.learnerId === user.learnerId),
      );
    const isHttps =
      req.protocol === "https" ||
      String(req.headers["x-forwarded-proto"] || "")
        .split(",")[0]
        .trim() === "https";
    return res
      .setCookie("fg", key, {
        signed: true,
        httpOnly: true,
        sameSite: "lax",
        secure: isHttps,
        path: base,
        maxAge: 43200,
      })
      .send({
        ...user,
        approved: user.approved !== false,
        enquiryStatus: latestEnquiry?.status ?? null,
        enquiryId: latestEnquiry?.id ?? null,
      });
  }
  app.post(base + "/setup", limits, async (req, res) => {
    const p = z
      .object({
        name: z.string().trim().min(2).max(80),
        email: z.email().transform((x) => x.toLowerCase()),
        password: z.string().min(8).max(128),
      })
      .parse(req.body);
    const today = clock(now()).today;
    const owner = school.change((state) => {
      requireThat(
        state.users.length === 0,
        "School is already set up. Please sign in.",
        409,
      );
      const created = add(state.users, {
        name: p.name,
        email: p.email,
        role: "owner" as const,
        hash: hash(p.password),
      });
      add(state.audit, {
        date: today,
        time: clock(now()).now,
        actor: p.name,
        action: "/setup",
        detail: JSON.stringify({ id: created.id, role: "owner" }),
      });
      const { hash: unused, ...user } = created;
      return user;
    });
    return issueSession(req, res, owner);
  });
  app.post(base + "/demo-login", limits, async (req, res) => {
    requireThat(demoEnabled, "Demo login is disabled", 404);
    const { role } = z
      .object({
        role: z.enum(["admin", "owner", "instructor", "learner", "parent"]),
      })
      .parse(req.body);
    const row = school.read().users.find((u) => u.role === role);
    requireThat(row, "No account found for this role", 404);
    const { hash: unused, ...user } = row;
    return issueSession(req, res, user);
  });
  app.post(
    base + "/register",
    { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } },
    async (req, res) => {
      const p = z
        .object({
          name: z.string().trim().min(2).max(80),
          email: z.email().transform((x) => x.toLowerCase()),
          phone: z
            .string()
            .trim()
            .regex(/^[+\d\s()-]{7,24}$/)
            .refine((x) => x.replace(/\D/g, "").length >= 7),
          password: z.string().min(8).max(128),
          courseId: id.max(4).default(2),
          address: z.string().trim().max(300).default(""),
        })
        .parse(req.body);
      const today = clock(now()).today;
      const created = school.change((state) => {
        requireThat(
          !state.users.some((u) => u.email === p.email),
          "An account with this email already exists",
          409,
        );
        const account = add(state.users, {
          name: p.name,
          email: p.email,
          role: "learner" as const,
          approved: false,
          hash: hash(p.password),
        });
        add(state.audit, {
          date: today,
          time: clock(now()).now,
          actor: p.name,
          action: "/register",
          detail: JSON.stringify({ userId: account.id, phone: p.phone, courseId: p.courseId, address: p.address }),
        });
        const { hash: unused, ...user } = account;
        return user;
      });
      return issueSession(req, res, created);
    },
  );
  app.post(base + "/login", limits, async (req, res) => {
    const { email, password } = z
      .object({ email: z.email(), password: z.string().max(128) })
      .parse(req.body);
    const row = school
      .read()
      .users.find((u) => u.email === email.toLowerCase());
    const check = hash(password, row?.hash.split(":")[0]);
    requireThat(
      row && timingSafeEqual(Buffer.from(check), Buffer.from(row.hash)),
      "Check your email and password",
      401,
    );
    const { hash: unused, ...user } = row;
    return issueSession(req, res, user);
  });
  app.post(base + "/logout", async (req, res) => {
    const key = req.unsignCookie(req.cookies.fg || "").value;
    if (key) sessions.delete(key);
    return res.clearCookie("fg", { path: base }).send({ ok: true });
  });
  app.get(base + "/share/:token", async (req) => {
    const { token } = z.object({ token: z.string() }).parse(req.params);
    const link = school
      .read()
      .shares.find(
        (x) =>
          x.token === token && !x.revoked && x.expires > clock(now()).today,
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
      const s = school.read();
      const account =
        session && session.expiry > ms
          ? s.users.find((x) => x.id === session.id)
          : undefined;
      const user: User | undefined = account
        ? (({ hash, ...u }) => u)(account)
        : undefined;
      if (route === "/session" && req.method === "GET") {
        if (!user) return res.send(null);
        const latestEnquiry = [...s.enquiries]
          .reverse()
          .find(
            (e) =>
              e.userId === user.id ||
              (user.learnerId && e.learnerId === user.learnerId),
          );
        return res.send({
          ...user,
          approved: user.approved !== false,
          enquiryStatus: latestEnquiry?.status ?? null,
          enquiryId: latestEnquiry?.id ?? null,
        });
      }
      requireThat(user, "Please sign in to continue", 401);
      if (req.method === "POST") {
        const actor = user;
        const isPendingUser = actor.role === "learner" && actor.approved === false;
        const allowedWhilePending = route === "/enquiries";
        requireThat(
          !isPendingUser || allowedWhilePending,
          "Waiting for owner confirmation before accessing this feature",
          403,
        );
        requireThat(actor.role !== "parent", "Read only", 403);
        if (route === "/instructors") {
          requireThat(staff(actor), "Office access required", 403);
          const p = z
            .object({
              name: z.string().trim().min(2).max(80),
              woman: z.boolean().default(false),
              start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
              end: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
              rate: z.number().min(0).max(100000),
            })
            .parse(req.body);
          requireThat(
            p.start >= "06:00" && p.end <= "20:00" && p.start < p.end,
            "Shift must fall between 06:00 and 20:00",
            400,
          );
          return school.change((state) => {
            const row = add(state.instructors, p);
            add(state.audit, {
              date: c.today,
              time: c.now,
              actor: actor.name,
              action: "/instructors",
              detail: JSON.stringify({ id: row.id, name: row.name }),
            });
            return row;
          });
        }
        if (route === "/vehicles") {
          requireThat(staff(actor), "Office access required", 403);
          const iso = z.iso.date();
          const p = z
            .object({
              name: z.string().trim().min(2).max(60),
              plate: z.string().trim().min(4).max(24),
              type: z.enum(["car", "scooter"]),
              gearbox: z.string().trim().min(2).max(24),
              rc: iso,
              insurance: iso,
              puc: iso,
              service: iso,
            })
            .parse(req.body);
          return school.change((state) => {
            const row = add(state.vehicles, {
              ...p,
              status: "operational" as const,
            });
            add(state.audit, {
              date: c.today,
              time: c.now,
              actor: actor.name,
              action: "/vehicles",
              detail: JSON.stringify({ id: row.id, name: row.name }),
            });
            return row;
          });
        }
        if (route === "/users") {
          requireThat(staff(actor), "Office access required", 403);
          const p = z
            .object({
              name: z.string().trim().min(2).max(80),
              email: z.email().transform((x) => x.toLowerCase()),
              password: z.string().min(8).max(128),
              role: z.enum([
                "admin",
                "owner",
                "instructor",
                "learner",
                "parent",
              ]),
              instructorId: id.optional(),
              learnerId: id.optional(),
            })
            .parse(req.body);
          requireThat(
            p.role !== "owner" || actor.role === "owner",
            "Only an owner can create another owner account",
            403,
          );
          return school.change((state) => {
            requireThat(
              !state.users.some((u) => u.email === p.email),
              "An account with this email already exists",
              409,
            );
            if (p.role === "instructor") {
              requireThat(
                p.instructorId &&
                  state.instructors.some((i) => i.id === p.instructorId),
                "Select a valid instructor profile",
                400,
              );
            }
            if (p.role === "learner" || p.role === "parent") {
              requireThat(
                p.learnerId &&
                  state.learners.some((l) => l.id === p.learnerId),
                "Select a valid learner profile",
                400,
              );
            }
            const created = add(state.users, {
              name: p.name,
              email: p.email,
              role: p.role,
              instructorId: p.role === "instructor" ? p.instructorId : undefined,
              learnerId:
                p.role === "learner" || p.role === "parent"
                  ? p.learnerId
                  : undefined,
              hash: hash(p.password),
            });
            add(state.audit, {
              date: c.today,
              time: c.now,
              actor: actor.name,
              action: "/users",
              detail: JSON.stringify({ id: created.id, role: created.role }),
            });
            const { hash: unused, ...safeUser } = created;
            return safeUser;
          });
        }
        if (route.startsWith("/users/") && route.endsWith("/password")) {
          requireThat(staff(actor), "Office access required", 403);
          const targetId = id.parse(route.split("/")[2]);
          const { password } = z
            .object({ password: z.string().min(8).max(128) })
            .parse(req.body);
          return school.change((state) => {
            const target = state.users.find((u) => u.id === targetId);
            requireThat(target, "Account not found", 404);
            requireThat(
              target.role !== "owner" || actor.role === "owner",
              "Only an owner can reset an owner password",
              403,
            );
            target.hash = hash(password);
            add(state.audit, {
              date: c.today,
              time: c.now,
              actor: actor.name,
              action: route,
              detail: JSON.stringify({ id: target.id }),
            });
            return { ok: true, id: target.id };
          });
        }
        return school.change((state) => {
          const inst = handleInstructorPost(state, actor, c, ms, route, req.body);
          const result = inst
            ? inst.result
            : mutate(state, actor, c, ms, route, req.body, school);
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
        });
      }
      requireThat(user, "Please sign in", 401);
      if (route === "/me") return user;
      if (route === "/state") {
        requireThat(
          user.approved !== false,
          "Your enquiry is awaiting owner confirmation.",
          403,
        );
        return view(s, user, c);
      }
      if (route === "/availability")
        return availability(s, user, ms, req.query);
      const instGet = handleInstructorGet(s, user, c, route, req.query);
      if (instGet !== null) return instGet;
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
        const [media, data] = school.file(d.id).split(",");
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
      if (route === "/users") {
        return s.users.map(({ hash: unused, ...u }) => u);
      }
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
  if (serveWeb) {
    const indexHtml = readFileSync(join(distDir, "index.html"));
    app.setNotFoundHandler(async (req, reply) => {
      const rawPath = req.url.split("?")[0];
      if (rawPath.startsWith("/api/") || req.method !== "GET") {
        return reply.code(404).send({ error: "Not found" });
      }
      let safePath = "";
      try {
        safePath = decodeURIComponent(rawPath).replace(/^\/+/, "");
      } catch {
        return reply.code(400).send({ error: "Bad path" });
      }
      const candidate = resolve(distDir, safePath);
      if (
        safePath &&
        candidate.startsWith(distDir + sep) &&
        existsSync(candidate) &&
        statSync(candidate).isFile()
      ) {
        const ext = extname(candidate).toLowerCase();
        const isHashedAsset = safePath.startsWith("assets/");
        reply.header(
          "cache-control",
          isHashedAsset
            ? "public, max-age=31536000, immutable"
            : "public, max-age=3600",
        );
        return reply
          .type(MIME_TYPES[ext] || "application/octet-stream")
          .send(readFileSync(candidate));
      }
      reply.header("cache-control", "no-cache");
      return reply.type("text/html; charset=utf-8").send(indexHtml);
    });
  }
  function tick() {
    const c = clock(now());
    school.change((s) => reminders(s, c));
    for (const [key, session] of sessions)
      if (session.expiry < now()) sessions.delete(key);
  }
  tick();
  const timer = setInterval(tick, 30 * 60000);
  timer.unref();
  app.addHook("onClose", async () => {
    clearInterval(timer);
    school.db.close();
  });
  return app;
}
