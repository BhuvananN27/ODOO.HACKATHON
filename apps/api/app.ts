import Fastify from "fastify";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import { timingSafeEqual, randomBytes, createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve, sep } from "node:path";
import { z } from "zod";
import { store } from "./store";
import { courses, hash, add, type User, type RegistrationRequest } from "./data";
import { report, view, office, staff, reminders, lessonReminders, notificationsFor } from "./views";
import { calendarDaysBetween, clock, deadlineStatus, pay, utc } from "../../packages/shared/rules";
import { mutate, availability, requireThat, id } from "./actions";
import { handleInstructorGet, handleInstructorPost } from "./instructor";
import { handleOfficerGet, handleOfficerPost } from "./officer";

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

const registrationCommon = {
  name: z.string().trim().min(2).max(80),
  email: z.email().transform((value) => value.toLowerCase()),
  phone: z.string().trim().regex(/^[+\d\s()-]{7,24}$/).refine((value) => value.replace(/\D/g, "").length >= 7),
  password: z.string().min(8).max(128),
};
const registrationDetails: Record<string, z.ZodTypeAny> = {
  admin: z.object({ invitationCode: z.string().trim().min(16).max(160) }),
  owner: z.object({
    institutionName: z.string().trim().min(2).max(120), officeName: z.string().trim().min(2).max(100),
    officeAddress: z.string().trim().min(5).max(300), district: z.string().trim().min(2).max(80),
    state: z.string().trim().min(2).max(80), pinCode: z.string().trim().regex(/^\d{6}$/),
    gstNumber: z.string().trim().max(20).optional(), registrationNumber: z.string().trim().max(80).optional(),
  }),
  parent: z.object({ learnerId: z.coerce.number().int().positive(), address: z.string().trim().max(300).optional() }),
  learner: z.object({
    dateOfBirth: z.iso.date(), gender: z.enum(["female", "male", "other", "prefer_not_to_say"]).optional(),
    address: z.string().trim().min(5).max(300), district: z.string().trim().min(2).max(80), pinCode: z.string().trim().regex(/^\d{6}$/),
    licenceNumber: z.string().trim().max(40).optional(), courseId: z.coerce.number().int().min(1).max(4),
    officeName: z.string().trim().min(2).max(100), guardianName: z.string().trim().max(80).optional(), guardianPhone: z.string().trim().max(24).optional(),
  }),
  instructor: z.object({
    dateOfBirth: z.iso.date().optional(), address: z.string().trim().min(5).max(300), licenceNumber: z.string().trim().min(3).max(40),
    licenceExpiry: z.iso.date(), experienceYears: z.coerce.number().int().min(0).max(60),
    vehicleCategories: z.array(z.enum(["car", "two_wheeler", "other"])).min(1),
    transmission: z.enum(["manual", "automatic", "both"]), officeName: z.string().trim().min(2).max(100),
  }),
  officer: z.object({
    officerId: z.string().trim().min(2).max(40), designation: z.string().trim().min(2).max(100),
    department: z.string().trim().min(2).max(100), officeName: z.string().trim().min(2).max(100),
    address: z.string().trim().min(5).max(300),
  }),
};

export async function createApp(path?: string, now = Date.now) {
  const school = store(path, clock(now()).today);
  const trustProxy =
    process.env.TRUST_PROXY === "1" ||
    Boolean(process.env.RAILWAY_ENVIRONMENT || process.env.RENDER);
  const app = Fastify({ bodyLimit: 4400000, trustProxy });
  await app.register(cookie, {
    secret: process.env.SESSION_SECRET || school.cookieSecret(),
  });
  await app.register(rateLimit, { global: false });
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
    if (["POST", "PUT", "PATCH"].includes(req.method)) {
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
    const demoRoles = demoEnabled ? s.users.filter(u => u.demo && u.role !== "parent" && u.role !== "admin").map(u => u.role) : [];
    return {
      needsSetup,
      demoMode: demoRoles.length > 0,
      demoRoles,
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
  function sessionKey(req: {
    headers: Record<string, unknown>;
    unsignCookie: (v: string) => { valid: boolean; value: string | null };
  }) {
    const raw = String(req.headers.cookie || "");
    if (!raw) return undefined;
    const msNow = now();
    for (const part of raw.split(";")) {
      const idx = part.indexOf("=");
      if (idx === -1) continue;
      const name = part.slice(0, idx).trim();
      if (name !== "fg") continue;
      const rawVal = part.slice(idx + 1).trim();
      let val = rawVal;
      try {
        val = decodeURIComponent(rawVal);
      } catch {
        continue;
      }
      const unsigned = req.unsignCookie(val);
      if (!unsigned.valid || !unsigned.value) continue;
      const found = school.getSession(unsigned.value);
      if (found && found.expiry > msNow) return { key: unsigned.value, session: found };
    }
    return undefined;
  }
  function issueSession(
    req: { protocol: string; headers: Record<string, unknown> },
    res: any,
    user: User,
  ) {
    const key = randomBytes(32).toString("hex");
    school.setSession(key, user.id, now() + 12 * 3600000);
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
    const hasLegacyCookie =
      String(req.headers.cookie || "")
        .split(";")
        .filter((part) => part.trim().startsWith("fg=")).length > 0;
    if (hasLegacyCookie) res.clearCookie("fg", { path: base });
    return res
      .setCookie("fg", key, {
        signed: true,
        httpOnly: true,
        sameSite: "lax",
        secure: isHttps,
        // This session serves both /api/v1 and /api/admin routes.
        path: "/api",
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
        accountStatus: "active" as const,
        createdAt: new Date(now()).toISOString(),
        approved: true,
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
        role: z.enum(["owner", "officer", "instructor", "learner"]),
      })
      .parse(req.body);
    const row = school.read().users.find((u) => u.demo && u.role === role);
    requireThat(row, "No account found for this role", 404);
    requireThat(row.accountStatus !== "suspended", "This account is suspended", 403);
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
          phone: p.phone,
          role: "learner" as const,
          approved: false,
          createdAt: new Date(now()).toISOString(),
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
  app.post(base + "/register/:role", { config: { rateLimit: { max: 12, timeWindow: "1 minute" } } }, async (req, res) => {
    const role = z.enum(["admin", "owner", "parent", "learner", "instructor", "officer"]).parse((req.params as { role: string }).role);
    const common = z.object(registrationCommon).parse(req.body);
    const details = registrationDetails[role].parse(req.body) as Record<string, string | number | string[]>;
    const ms = now();
    const createdAt = new Date(ms).toISOString();
    const tokenHash = role === "admin"
      ? createHash("sha256").update(String((details as { invitationCode: string }).invitationCode)).digest("hex")
      : "";
    if (role === "admin") {
      const account = school.change((state) => {
        requireThat(!state.users.some((user) => user.email === common.email) && !state.registrationRequests.some((request) => request.email === common.email && request.status !== "rejected"), "An account with this email already exists", 409);
        const invite = state.registrationInvites.find((item) => item.tokenHash === tokenHash && !item.usedAt && item.expiresAt > createdAt);
        requireThat(invite, "A valid, unused Admin invitation is required", 403);
        invite.usedAt = createdAt;
        const created = add(state.users, {
          name: common.name, email: common.email, phone: common.phone, role: "admin" as const,
          accountStatus: "active" as const, createdAt, approved: true, hash: hash(common.password),
        });
        add(state.audit, { date: clock(ms).today, time: clock(ms).now, actor: common.name, action: "/register/admin", detail: JSON.stringify({ userId: created.id }) });
        return created;
      });
      const { hash: unused, ...user } = account;
      return issueSession(req, res, user);
    }
    const request = school.change((state) => {
      requireThat(!state.users.some((user) => user.email === common.email) && !state.registrationRequests.some((item) => item.email === common.email && item.status !== "rejected"), "An account with this email already exists", 409);
      const status = role === "instructor" || role === "officer" ? "pending_approval" : "pending_verification";
      const row = add(state.registrationRequests, {
        role, name: common.name, email: common.email, phone: common.phone,
        passwordHash: hash(common.password), createdAt, updatedAt: createdAt, status,
        details,
      });
      add(state.audit, { date: clock(ms).today, time: clock(ms).now, actor: common.name, action: `/register/${role}`, detail: JSON.stringify({ requestId: row.id, role, status }) });
      return { id: row.id, role: row.role, status: row.status, createdAt: row.createdAt };
    });
    return res.code(201).send({ ...request, message: "Registration received. An administrator will review it before account access is enabled." });
  });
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
    requireThat(row.accountStatus !== "suspended", "This account is suspended. Contact the office.", 403);
    const { hash: unused, ...user } = row;
    return issueSession(req, res, user);
  });
  app.post(base + "/logout", async (req, res) => {
    const hit = sessionKey(req);
    if (hit) school.deleteSession(hit.key);
    return res.clearCookie("fg", { path: "/api" }).clearCookie("fg", { path: base }).send({ ok: true });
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
    method: ["GET", "POST", "PUT", "PATCH"],
    url: "/api/admin/*",
    config: { rateLimit: { max: 600, timeWindow: "1 minute" } },
    handler: async (req) => {
      const msNow = now();
      const session = sessionKey(req)?.session;
      const account = session
        ? school.read().users.find((x) => x.id === session.id)
        : undefined;
      requireThat(account, "Please sign in", 401);
      requireThat(account.accountStatus !== "suspended", "This account is suspended", 403);
      requireThat(["admin", "owner"].includes(account.role), "Admin or owner access required", 403);
      const s = school.read();
      const c = clock(msNow);
      const route = req.url.split("?")[0].slice("/api/admin".length);
      const vehicleAssignments = route.match(/^\/vehicles\/(\d+)\/assignments$/);
      const vehicleHistory = route.match(/^\/vehicles\/(\d+)\/history$/);
      const instructorIncidentStatus = route.match(/^\/instructor\/incidents\/(\d+)\/status$/);
      const endAssignment = route.match(/^\/vehicle-assignments\/(\d+)$/);
      if (req.method === "GET" && route === "/registrations")
        return s.registrationRequests.slice().reverse().map(({ passwordHash: unused, ...request }) => request);
      if (req.method === "GET" && route === "/instructors")
        return s.instructors.map((i) => ({ ...i, status: i.active === false ? "inactive" : "active" }));
      if (req.method === "GET" && vehicleAssignments) {
        const vehicleId = Number(vehicleAssignments[1]);
        requireThat(s.vehicles.some((v) => v.id === vehicleId), "Vehicle not found", 404);
        return s.vehicleAssignments.filter((a) => a.vehicleId === vehicleId).map((a) => ({ ...a, instructor: s.instructors.find((i) => i.id === a.instructorId) }));
      }
      if (req.method === "GET" && vehicleHistory) {
        const vehicleId = Number(vehicleHistory[1]);
        requireThat(s.vehicles.some((v) => v.id === vehicleId), "Vehicle not found", 404);
        return s.vehicleHistory.filter((h) => h.vehicleId === vehicleId).slice().reverse();
      }
      if (req.method === "GET" && route === "/vehicles")
        return s.vehicles.map((v) => ({ ...v, assignedInstructors: s.vehicleAssignments.filter((a) => a.vehicleId === v.id && !a.endDate).map((a) => ({ ...a, instructor: s.instructors.find((i) => i.id === a.instructorId) })) }));
      const detailedVehicle = route.match(/^\/vehicles\/(\d+)$/);
      if (req.method === "GET" && detailedVehicle) {
        const vehicleId = Number(detailedVehicle[1]);
        const vehicle = s.vehicles.find((v) => v.id === vehicleId);
        requireThat(vehicle, "Vehicle not found", 404);
        return { ...vehicle, assignedInstructors: s.vehicleAssignments.filter((a) => a.vehicleId === vehicleId && !a.endDate).map((a) => ({ ...a, instructor: s.instructors.find((i) => i.id === a.instructorId) })), assignments: s.vehicleAssignments.filter((a) => a.vehicleId === vehicleId).map((a) => ({ ...a, instructor: s.instructors.find((i) => i.id === a.instructorId) })), history: s.vehicleHistory.filter((h) => h.vehicleId === vehicleId).slice().reverse(), lessons: s.lessons.filter((l) => l.vehicleId === vehicleId), services: s.services.filter((x) => x.vehicleId === vehicleId), breakdowns: s.breakdowns.filter((x) => x.vehicleId === vehicleId) };
      }
      const query = z.object({
        period: z.enum(["today", "week", "month"]).optional(),
        from: z.iso.date().optional(),
        to: z.iso.date().optional(),
        range: z.enum(["day", "week", "month"]).optional(),
      }).parse(req.query);
      if (req.method !== "GET") {
        const actor = (({ hash: _hash, ...user }) => user)(account);
        const body = (req.body ?? {}) as Record<string, unknown>;
        if (route === "/learner/location") {
          requireThat(
            user.role === "learner" || user.role === "parent" || staff(user),
            "Learner access required",
            403,
          );
          const p = z
            .object({
              sharing: z.boolean().default(true),
              lat: z.number().finite().min(-90).max(90).optional(),
              lng: z.number().finite().min(-180).max(180).optional(),
              learnerId: id.optional(),
            })
            .parse(req.body);
          const targetId =
            staff(user) && p.learnerId ? p.learnerId : user.learnerId;
          requireThat(
            targetId && s.learners.some((l) => l.id === targetId),
            "Learner profile required",
            400,
          );
          if (p.sharing) {
            requireThat(
              p.lat !== undefined && p.lng !== undefined,
              "Valid latitude and longitude are required when sharing location",
              400,
            );
          }
          return school.change((state) => {
            state.learnerLocations ??= [];
            const updatedAt = new Date(ms).toISOString();
            const record = p.sharing
              ? {
                  learnerId: targetId,
                  lat: p.lat!,
                  lng: p.lng!,
                  updatedAt,
                  sharing: true,
                }
              : {
                  learnerId: targetId,
                  lat: null,
                  lng: null,
                  updatedAt,
                  sharing: false,
                };
            const idx = state.learnerLocations.findIndex(
              (x) => x.learnerId === targetId,
            );
            if (idx >= 0) state.learnerLocations[idx] = record;
            else state.learnerLocations.push(record);
            return record;
          });
        }
        return school.change((state) => {
          let result: unknown;
          if (route === "/registration-invitations" && req.method === "POST") {
            const token = randomBytes(32).toString("base64url");
            const createdAt = new Date(msNow).toISOString();
            const expiresAt = new Date(msNow + 7 * 86400000).toISOString();
            const invite = add(state.registrationInvites, {
              tokenHash: createHash("sha256").update(token).digest("hex"), role: "admin" as const,
              createdBy: actor.id, createdAt, expiresAt,
            });
            add(state.audit, { date: c.today, time: c.now, actor: actor.name, action: "/registration-invitations", detail: JSON.stringify({ id: invite.id, role: "admin", expiresAt }) });
            return { id: invite.id, role: invite.role, token, expiresAt };
          }
          const reviewRegistration = route.match(/^\/registrations\/(\d+)$/);
          if (reviewRegistration && req.method === "PATCH") {
            const requestId = Number(reviewRegistration[1]);
            const decision = z.object({ decision: z.enum(["approve", "reject"]), note: z.string().trim().max(300).optional() }).parse(body);
            const registration = state.registrationRequests.find((item) => item.id === requestId);
            requireThat(registration, "Registration not found", 404);
            requireThat(registration.status === "pending_approval" || registration.status === "pending_verification", "Registration has already been reviewed", 409);
            registration.updatedAt = new Date(msNow).toISOString();
            registration.reviewedAt = registration.updatedAt;
            registration.reviewedBy = actor.id;
            if (decision.decision === "reject") {
              registration.status = "rejected";
              registration.reviewNote = decision.note || "Registration rejected by administration";
              registration.passwordHash = "";
              add(state.audit, { date: c.today, time: c.now, actor: actor.name, action: "/registrations/reject", detail: JSON.stringify({ requestId, role: registration.role }) });
              return { id: registration.id, status: registration.status };
            }
            requireThat(!state.users.some((user) => user.email === registration.email), "An account with this email already exists", 409);
            const details = registration.details;
            const learnerId = registration.role === "parent" ? Number(details.learnerId) : undefined;
            if (registration.role === "parent") requireThat(learnerId && state.learners.some((learner) => learner.id === learnerId), "Select an existing learner before approving this parent", 400);
            let instructorId: number | undefined;
            if (registration.role === "instructor") {
              const instructor = add(state.instructors, {
                name: registration.name, woman: false, start: "06:00", end: "20:00", rate: 0, phone: registration.phone, active: true,
              });
              instructorId = instructor.id;
            }
            const officeName = typeof details.officeName === "string" ? details.officeName : undefined;
            const created = add(state.users, {
              name: registration.name, email: registration.email, phone: registration.phone,
              role: registration.role, accountStatus: "active" as const, createdAt: registration.createdAt,
              approved: true, learnerId, instructorId, officeName, hash: registration.passwordHash,
            });
            if (registration.role === "learner") {
              const courseId = Number(details.courseId);
              const enquiry = add(state.enquiries, {
                name: registration.name, phone: registration.phone, courseId,
                channel: "Self registration", time: c.now,
                address: String(details.address || ""), hasLL: Boolean(details.licenceNumber), trial: false,
                status: "New", date: c.today, userId: created.id,
              });
              const learner = add(state.learners, {
                name: registration.name, phone: registration.phone, address: String(details.address || ""),
                time: c.now, courseId, enquiryId: enquiry.id, fullLicence: Boolean(details.licenceNumber),
                date: c.today, enrolled: false,
              });
              enquiry.learnerId = learner.id;
              created.learnerId = learner.id;
            }
            if (registration.role === "owner") {
              state.institutionProfile = {
                name: String(details.institutionName), officeName: String(details.officeName),
                address: String(details.officeAddress), district: String(details.district), state: String(details.state),
                pinCode: String(details.pinCode), gstNumber: details.gstNumber ? String(details.gstNumber) : undefined,
                registrationNumber: details.registrationNumber ? String(details.registrationNumber) : undefined,
              };
            }
            registration.status = "active";
            registration.reviewNote = decision.note;
            registration.passwordHash = "";
            add(state.audit, { date: c.today, time: c.now, actor: actor.name, action: "/registrations/approve", detail: JSON.stringify({ requestId, role: registration.role, userId: created.id }) });
            return { id: registration.id, userId: created.id, role: registration.role, status: registration.status };
          }
          const userStatusChange = route.match(/^\/users\/(\d+)\/status$/);
          if (userStatusChange && req.method === "PATCH") {
            const userId = Number(userStatusChange[1]);
            const update = z.object({ status: z.enum(["active", "suspended"]) }).parse(body);
            const target = state.users.find((user) => user.id === userId);
            requireThat(target, "Account not found", 404);
            requireThat(target.id !== actor.id || update.status === "active", "You cannot suspend your own account", 409);
            if (target.role === "admin" && update.status === "suspended") {
              const activeAdmins = state.users.filter((user) => user.role === "admin" && user.accountStatus !== "suspended");
              requireThat(activeAdmins.length > 1, "The last active Admin cannot be suspended", 409);
            }
            target.accountStatus = update.status;
            add(state.audit, { date: c.today, time: c.now, actor: actor.name, action: "/users/status", detail: JSON.stringify({ userId, status: update.status }) });
            return { id: target.id, status: target.accountStatus };
          }
          const vehicleUpdate = route.match(/^\/vehicles\/(\d+)$/);
          const deactivateVehicle = route.match(/^\/vehicles\/(\d+)\/deactivate$/);
          const vehicleStatus = route.match(/^\/vehicles\/(\d+)\/status$/);
          const vehicleExpense = route.match(/^\/vehicles\/(\d+)\/expenses$/);
          const rescue = route.match(/^\/incidents\/(\d+)\/rescue$/);
          const invoicePayment = route.match(/^\/invoices\/(\d+)\/payments$/);
          const assignmentCreate = route.match(/^\/vehicles\/(\d+)\/assignments$/);
          if (instructorIncidentStatus && req.method === "PATCH") {
            const p = z.object({ status: z.enum(["open", "acknowledged", "recovery_assigned", "under_repair", "resolved"]) }).parse(body);
            const incident = (state.incidents ??= []).find((item) => item.id === Number(instructorIncidentStatus[1]));
            requireThat(incident, "Incident not found", 404);
            incident.status = p.status;
            result = incident;
          } else if (deactivateVehicle && req.method === "PATCH") {
            const vehicleId = Number(deactivateVehicle[1]);
            const vehicle = state.vehicles.find((item) => item.id === vehicleId);
            requireThat(vehicle, "Vehicle not found", 404);
            requireThat(vehicle.status !== "retired" && vehicle.active !== false, "Vehicle is already inactive", 409);
            const activeLessons = state.lessons.filter((lesson) =>
              lesson.vehicleId === vehicleId && lesson.status === "scheduled" &&
              utc(lesson.date, lesson.time) + lesson.minutes * 60000 > msNow,
            );
            const activeUsage = state.usage.filter((usage) =>
              usage.vehicleId === vehicleId && utc(usage.date, usage.end) > msNow,
            );
            const unresolvedBreakdowns = state.breakdowns.filter((fault) => fault.vehicleId === vehicleId && !fault.applied);
            requireThat(!activeLessons.length, "Resolve or cancel " + activeLessons.length + " upcoming or ongoing lesson(s) before removing this vehicle", 409);
            requireThat(!activeUsage.length, "Resolve " + activeUsage.length + " active or upcoming vehicle allocation(s) before removing this vehicle", 409);
            requireThat(!unresolvedBreakdowns.length, "Resolve " + unresolvedBreakdowns.length + " unresolved breakdown incident(s) before removing this vehicle", 409);
            let endedAssignments = 0;
            for (const assignment of state.vehicleAssignments.filter((item) => item.vehicleId === vehicleId && !item.endDate)) {
              assignment.endDate = c.today;
              assignment.updatedAt = new Date(msNow).toISOString();
              endedAssignments++;
              const instructor = state.instructors.find((item) => item.id === assignment.instructorId);
              state.vehicleHistory.push({ id: state.vehicleHistory.reduce((n, row) => Math.max(n, row.id), 0) + 1, vehicleId, date: c.today, time: c.now, actorId: actor.id, action: "instructor_assignment_ended", detail: (instructor?.name ?? "Instructor") + " assignment ended because vehicle was deactivated" });
            }
            vehicle.status = "retired";
            vehicle.active = false;
            vehicle.updatedAt = new Date(msNow).toISOString();
            state.vehicleHistory.push({ id: state.vehicleHistory.reduce((n, row) => Math.max(n, row.id), 0) + 1, vehicleId, date: c.today, time: c.now, actorId: actor.id, action: "vehicle_deactivated", detail: "Vehicle " + vehicle.plate + " deactivated; " + endedAssignments + " instructor assignment(s) ended" });
            result = { vehicleId, status: "inactive", endedAssignments };
          } else if (route === "/vehicles" && req.method === "POST") {
            const p = z.object({ registration: z.string().trim().min(3).max(20), make: z.string().trim().min(1).max(60), model: z.string().trim().min(1).max(60), display_name: z.string().trim().max(60).optional(), type: z.enum(["car", "scooter", "other"]), transmission: z.enum(["Manual", "Automatic"]).default("Manual"), fuel_type: z.enum(["Petrol", "Diesel", "Electric", "Hybrid"]).default("Petrol"), colour: z.string().trim().max(40).optional(), model_year: z.coerce.number().int().min(1950).max(new Date().getFullYear() + 1).optional(), odometer: z.coerce.number().nonnegative().optional(), status: z.enum(["available", "maintenance", "breakdown", "inactive"]).default("available"), notes: z.string().trim().max(1000).optional(), rc_expiry: z.iso.date().optional(), insurance_expiry: z.iso.date().optional(), pucc_expiry: z.iso.date().optional() }).parse(body);
            const plate = p.registration.toUpperCase().replace(/\s+/g, " ").trim();
            requireThat(!state.vehicles.some((x) => x.plate.toUpperCase().replace(/\s+/g, " ").trim() === plate), "Registration number already exists", 409);
            const vehicle = add(state.vehicles, { name: p.display_name || `${p.make} ${p.model}`, plate, make: p.make, model: p.model, type: p.type, gearbox: p.transmission, fuelType: p.fuel_type, colour: p.colour, modelYear: p.model_year, odometer: p.odometer, status: p.status === "maintenance" ? "in_garage" : p.status === "breakdown" ? "broken_down" : p.status === "inactive" ? "retired" : "operational", active: p.status !== "inactive", notes: p.notes, rc: p.rc_expiry || "", insurance: p.insurance_expiry || "", puc: p.pucc_expiry || "", createdAt: new Date(msNow).toISOString(), updatedAt: new Date(msNow).toISOString() });
            state.vehicleHistory.push({ id: state.vehicleHistory.reduce((n, h) => Math.max(n, h.id), 0) + 1, vehicleId: vehicle.id, date: c.today, time: c.now, actorId: actor.id, action: "registered", detail: `Vehicle ${plate} added to fleet` });
            result = vehicle;
          } else if (assignmentCreate && req.method === "POST") {
            const vehicleId = Number(assignmentCreate[1]);
            const vehicle = state.vehicles.find((v) => v.id === vehicleId);
            requireThat(vehicle, "Vehicle not found", 404);
            requireThat(vehicle.status === "operational", "Only available vehicles can be assigned", 409);
            const p = z.object({ instructor_id: id, assignment_type: z.enum(["primary", "additional"]).default("primary") }).parse(body);
            const instructor = state.instructors.find((i) => i.id === p.instructor_id);
            requireThat(instructor && instructor.active !== false, "Select an active instructor", 400);
            const openPrimary = state.vehicleAssignments.find((a) => a.vehicleId === vehicleId && a.assignmentType === "primary" && !a.endDate);
            if (p.assignment_type === "primary" && openPrimary) { openPrimary.endDate = c.today; openPrimary.updatedAt = new Date(msNow).toISOString(); }
            result = state.vehicleAssignments.push ? (() => { const row = { id: state.vehicleAssignments.reduce((n,a)=>Math.max(n,a.id),0)+1, vehicleId, instructorId: instructor.id, assignmentType: p.assignment_type, startDate: c.today, assignedBy: actor.id, createdAt: new Date(msNow).toISOString(), updatedAt: new Date(msNow).toISOString() }; state.vehicleAssignments.push(row); state.vehicleHistory.push({ id: state.vehicleHistory.reduce((n,h)=>Math.max(n,h.id),0)+1, vehicleId, date:c.today,time:c.now,actorId:actor.id,action:"instructor_assigned",detail:`${instructor.name} assigned as ${p.assignment_type}` }); return row; })() : null;
          } else if (endAssignment && ["PATCH", "POST"].includes(req.method)) {
            const assignment = state.vehicleAssignments.find((a) => a.id === Number(endAssignment[1]) && !a.endDate);
            requireThat(assignment, "Active assignment not found", 404);
            assignment.endDate = c.today; assignment.updatedAt = new Date(msNow).toISOString();
            const instructor = state.instructors.find((i) => i.id === assignment.instructorId);
            state.vehicleHistory.push({ id: state.vehicleHistory.reduce((n,h)=>Math.max(n,h.id),0)+1, vehicleId: assignment.vehicleId, date:c.today,time:c.now,actorId:actor.id,action:"instructor_removed",detail:`${instructor?.name ?? "Instructor"} assignment ended` });
            result = assignment;
          } else if (vehicleStatus && req.method === "PATCH") {
            const status = z.enum(["active", "garage", "breakdown"]).parse(body.status);
            result = mutate(state, actor, c, msNow, `/vehicles/${vehicleStatus[1]}`, { status: status === "active" ? "operational" : status === "garage" ? "in_garage" : "broken_down" }, school);
          } else if (vehicleUpdate && ["PUT", "PATCH", "POST"].includes(req.method)) {
            const requestedStatus = body.status;
            requireThat(requestedStatus !== "inactive" && requestedStatus !== "retired", "Use the Remove Vehicle confirmation to safely deactivate this vehicle", 409);
            const mapped: Record<string, unknown> = { ...body, insurance: body.insurance_expiry ?? body.insurance, puc: body.pucc_expiry ?? body.puc, lastService: body.last_service ?? body.lastService, service: body.service_due ?? body.service };
            if (requestedStatus === "inactive") mapped.active = false;
            if (requestedStatus === "available") mapped.active = true;
            if (mapped.status === "available") mapped.status = "operational";
            if (mapped.status === "maintenance") mapped.status = "in_garage";
            if (mapped.status === "inactive") mapped.status = "retired";
            if (typeof mapped.registration === "string") {
              const plate = mapped.registration.trim().toUpperCase().replace(/\s+/g, " ");
              requireThat(!state.vehicles.some((x) => x.id !== Number(vehicleUpdate[1]) && x.plate.toUpperCase().replace(/\s+/g, " ") === plate), "Registration number already exists", 409);
              mapped.plate = plate;
              delete mapped.registration;
            }
            if (mapped.status === "active") mapped.status = "operational";
            if (mapped.status === "garage") mapped.status = "in_garage";
            if (mapped.status === "breakdown") mapped.status = "broken_down";
            result = mutate(state, actor, c, msNow, route, mapped, school);
            const updated = state.vehicles.find((v) => v.id === Number(vehicleUpdate[1]));
            if (updated) { updated.updatedAt = new Date(msNow).toISOString(); state.vehicleHistory.push({ id: state.vehicleHistory.reduce((n,h)=>Math.max(n,h.id),0)+1, vehicleId: updated.id, date:c.today,time:c.now,actorId:actor.id,action:"vehicle_updated",detail:`Vehicle information updated; status: ${updated.status}` }); }
          } else if (route === "/incidents" && req.method === "POST") {
            const p = z.object({ vehicle_id: id, reason: z.string().trim().min(1).max(500) }).parse(body);
            result = mutate(state, actor, c, msNow, `/vehicles/${p.vehicle_id}/breakdown`, { reason: p.reason }, school);
          } else if (rescue && req.method === "POST") {
            result = mutate(state, actor, c, msNow, `/reassignments/${rescue[1]}/apply`, {}, school);
          } else if (route === "/fines/attribute" && req.method === "POST") {
            const p = z.object({ vehicle_id: id, violation_date: z.iso.date(), violation_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), amount: z.number().positive().max(10000000), reference: z.string().max(100).optional() }).parse(body);
            const fine = mutate(state, actor, c, msNow, "/fines", { vehicleId: p.vehicle_id, date: p.violation_date, time: p.violation_time, cost: p.amount }, school);
            result = fine;
          } else if (route === "/invoices" && req.method === "POST") {
            const mapped = { ...body, learnerId: body.learnerId ?? body.learner_id, fee: body.fee ?? body.school_fee, government: body.government ?? body.government_rto_fee, stream: body.stream ?? "Licence services" };
            result = mutate(state, actor, c, msNow, "/invoices", mapped, school);
          } else if (invoicePayment && req.method === "POST") {
            const rawMode = String(body.method ?? body.payment_mode ?? body.mode ?? "").toLowerCase();
            const method = ({ cash: "Cash", card: "Card", upi: "UPI" } as Record<string, string>)[rawMode] ?? body.method ?? body.payment_mode ?? body.mode;
            const mapped = { ...body, invoiceId: Number(invoicePayment[1]), method };
            result = mutate(state, actor, c, msNow, "/payments", mapped, school);
          } else if (vehicleExpense && req.method === "POST") {
            const p = z.object({ expense_type: z.enum(["fuel", "maintenance"]), expense_date: z.iso.date(), amount: z.number().positive().max(10000000), description: z.string().max(500).optional(), litres: z.number().positive().optional(), service_due: z.iso.date().optional() }).parse(body);
            if (p.expense_type === "fuel") {
              requireThat(p.litres, "Fuel litres are required for the existing fuel log");
              result = mutate(state, actor, c, msNow, "/fuel", { vehicleId: Number(vehicleExpense[1]), date: p.expense_date, cost: p.amount, litres: p.litres }, school);
            } else {
              result = mutate(state, actor, c, msNow, "/services", { vehicleId: Number(vehicleExpense[1]), date: p.expense_date, cost: p.amount, note: p.description || "Maintenance", service: p.service_due }, school);
            }
          } else {
            throw Object.assign(new Error("Not found"), { statusCode: 404 });
          }
          add(state.audit, { date: c.today, time: c.now, actor: actor.name, action: "/api/admin" + route, detail: JSON.stringify(result ?? { ok: true }).slice(0, 1000) });
          return result ?? { ok: true };
        });
      }
      const period = query.period === "today" ? "day" : query.period ?? query.range ?? "month";
      const summary = report(s, period, c.today);
      const from = query.from ?? summary.from;
      const to = query.to ?? c.today;
      requireThat(from <= to, "Start date must be on or before end date");
      const within = (row: { date: string }) => row.date >= from && row.date <= to;
      const amount = (values: number[]) => Math.round(values.reduce((a, b) => a + b, 0) * 100) / 100;
      const periodEnquiries = s.enquiries.filter(within);
      const periodEnrollments = periodEnquiries.filter((x) => x.status === "Enrolled");
      const periodAttempts = s.tests.filter((x) => within(x) && x.attempt === 1 && x.result !== "Booked");
      const periodPassed = periodAttempts.filter((x) => x.result === "Passed");
      if (route === "/dashboard") return {
        period: query.period ?? period,
        from,
        to,
        revenue_collected: amount(s.payments.filter(within).map((x) => x.amount)),
        outstanding_amount: amount(s.invoices.filter((x) => !x.void).map((x) => x.total - x.paid)),
        new_enrollments: s.learners.filter((x) => x.enrolled && within(x)).length,
        enquiry_conversion_percent: periodEnquiries.length ? Math.round(periodEnrollments.length * 1000 / periodEnquiries.length) / 10 : null,
        first_attempt_pass_percent: periodAttempts.length ? Math.round(periodPassed.length * 1000 / periodAttempts.length) / 10 : null,
        fleet_running_cost: amount([...s.fuel, ...s.services].filter(within).map((x) => x.cost)),
      };
      if (route === "/dashboard/revenue") {
        const payments = s.payments.filter(within);
        const byCourse: Record<string, number> = {};
        const byDate: Record<string, number> = {};
        for (const payment of payments) {
          const learner = s.learners.find((x) => x.id === payment.learnerId);
          const course = learner && courses[learner.courseId - 1];
          const invoice = s.invoices.find((x) => x.id === payment.invoiceId);
          const label = course?.name ?? invoice?.stream ?? "Other";
          byCourse[label] = (byCourse[label] ?? 0) + payment.amount;
          byDate[payment.date] = (byDate[payment.date] ?? 0) + payment.amount;
        }
        return { from, to, by_course: byCourse, trend: Object.entries(byDate).sort(([a], [b]) => a.localeCompare(b)).map(([date, value]) => ({ date, amount: value })) };
      }
      if (route === "/dashboard/fleet-costs") return {
        from, to,
        vehicles: s.vehicles.map((v) => ({ vehicle_id: v.id, name: v.name, registration: v.plate, fuel: amount(s.fuel.filter((x) => x.vehicleId === v.id && within(x)).map((x) => x.cost)), maintenance: amount(s.services.filter((x) => x.vehicleId === v.id && within(x)).map((x) => x.cost)) })),
      };
      if (route === "/dashboard/conversion") return {
        from, to, enquiries: periodEnquiries.length, enrollments: periodEnrollments.length,
        conversion_percent: periodEnquiries.length ? Math.round(periodEnrollments.length * 1000 / periodEnquiries.length) / 10 : null,
        rto: { first_attempts: periodAttempts.length, passed: periodPassed.length, later_passes: s.tests.filter((x) => within(x) && x.result === "Passed" && x.attempt > 1).length, failed: s.tests.filter((x) => within(x) && x.result === "Failed").length },
      };
      if (route === "/vehicles") return s.vehicles.map((v) => ({ id: v.id, registration: v.plate, type: v.type, status: v.status, insurance_expiry: v.insurance, pucc_expiry: v.puc, last_service: v.lastService ?? s.services.filter((x) => x.vehicleId === v.id).sort((a, b) => b.date.localeCompare(a.date))[0]?.date, service_due: v.service }));
      const vehicleDetail = route.match(/^\/vehicles\/(\d+)$/);
      if (vehicleDetail) {
        const vehicleId = Number(vehicleDetail[1]);
        const v = s.vehicles.find((x) => x.id === vehicleId);
        requireThat(v, "Vehicle not found", 404);
        return { ...v, last_service: v.lastService ?? s.services.filter((x) => x.vehicleId === vehicleId).sort((a, b) => b.date.localeCompare(a.date))[0]?.date, service_due: v.service, expenses: [...s.fuel.filter((x) => x.vehicleId === vehicleId).map((x) => ({ ...x, expense_type: "fuel" })), ...s.services.filter((x) => x.vehicleId === vehicleId).map((x) => ({ ...x, expense_type: "maintenance" }))].sort((a, b) => b.date.localeCompare(a.date)), lessons: s.lessons.filter((x) => x.vehicleId === vehicleId), fines: s.fines.filter((x) => x.vehicleId === vehicleId), breakdowns: s.breakdowns.filter((x) => x.vehicleId === vehicleId) };
      }
      const expenses = route.match(/^\/vehicles\/(\d+)\/expenses$/);
      if (expenses) {
        const vehicleId = Number(expenses[1]);
        requireThat(s.vehicles.some((x) => x.id === vehicleId), "Vehicle not found", 404);
        return [...s.fuel.filter((x) => x.vehicleId === vehicleId).map((x) => ({ ...x, expense_type: "fuel" })), ...s.services.filter((x) => x.vehicleId === vehicleId).map((x) => ({ ...x, expense_type: "maintenance" }))].sort((a, b) => b.date.localeCompare(a.date));
      }
      if (route === "/fleet/alerts") return s.vehicles.flatMap((v) => (["insurance", "puc", "service"] as const).flatMap((field) => {
        const dueDate = v[field];
        if (!dueDate) return [];
        const daysRemaining = calendarDaysBetween(c.today, dueDate);
        const status = deadlineStatus(dueDate, c.today);
        return status === "valid" ? [] : [{ vehicle_id: v.id, registration: v.plate, type: field, due_date: dueDate, days_remaining: daysRemaining, status }];
      })).sort((a, b) => a.days_remaining - b.days_remaining);
      if (route === "/incidents") return [
        ...s.breakdowns.map((x) => ({ id: x.id, kind: "breakdown", vehicle_id: x.vehicleId, date: x.date, reported_at: x.reportedAt, status: x.applied ? "reassigned" : "pending", reason: x.reason, affected_lessons: x.items.length })),
        ...s.fines.map((x) => ({ id: x.id, kind: "fine", vehicle_id: x.vehicleId, date: x.date, violation_at: x.violationAt, status: x.driver === "Unresolved" ? "manual_review" : "matched", amount: x.cost, attribution: x.driver })),
      ];
      const rescueOptions = route.match(/^\/incidents\/(\d+)\/rescue-options$/);
      if (rescueOptions) {
        const incident = s.breakdowns.find((x) => x.id === Number(rescueOptions[1]));
        requireThat(incident, "Incident not found", 404);
        return { id: incident.id, vehicle_id: incident.vehicleId, status: incident.applied ? "reassigned" : "pending", affected_lessons: incident.items };
      }
      if (route === "/finance/summary") return {
        from, to,
        revenue_collected: amount(s.payments.filter(within).map((x) => x.amount)),
        total_invoiced: amount(s.invoices.filter((x) => !x.void && within(x)).map((x) => x.total)),
        outstanding: amount(s.invoices.filter((x) => !x.void).map((x) => x.total - x.paid)),
        payments_by_mode: s.payments.filter(within).reduce((out, p) => { out[p.method] = (out[p.method] ?? 0) + p.amount; return out; }, {} as Record<string, number>),
      };
      if (route === "/invoices") return s.invoices.filter((x) => !x.void).map((x) => ({ ...x, learner: s.learners.find((l) => l.id === x.learnerId)?.name ?? "Learner", course: courses[s.learners.find((l) => l.id === x.learnerId)!.courseId - 1]?.name }));
      const invoiceDetail = route.match(/^\/invoices\/(\d+)$/);
      if (invoiceDetail) {
        const invoice = s.invoices.find((x) => x.id === Number(invoiceDetail[1]) && !x.void);
        requireThat(invoice, "Invoice not found", 404);
        return { ...invoice, learner: s.learners.find((x) => x.id === invoice.learnerId)?.name ?? "Learner", payments: s.payments.filter((x) => x.invoiceId === invoice.id) };
      }
      if (route === "/payments") return s.payments.map((x) => ({ ...x, learner: s.learners.find((l) => l.id === x.learnerId)?.name ?? "Learner" }));
      if (route === "/payroll") {
        const start = query.from ?? c.today.slice(0, 7) + "-01";
        const end = query.to ?? c.today;
        return s.instructors.map((i) => {
          const lessons = s.lessons.filter((l) => l.instructorId === i.id && l.date >= start && l.date <= end && l.status === "completed");
          const minutes = lessons.reduce((total, l) => total + l.minutes, 0);
          return { instructor_id: i.id, instructor: i.name, completed_lessons: lessons.length, lesson_ids: lessons.map((l) => l.id), taught_minutes: minutes, taught_hours: Math.round(minutes / 60 * 100) / 100, rate: i.rate, calculated_payout: Math.round(minutes * i.rate / 60 * 100) / 100, status: "pending" };
        });
      }
      throw Object.assign(new Error("Not found"), { statusCode: 404 });
    },
  });
  app.route({
    method: ["GET", "POST"],
    url: base + "/*",
    config: { rateLimit: { max: 600, timeWindow: "1 minute" } },
    handler: async (req, res) => {
      const route = req.url.split("?")[0].slice(base.length);
      const ms = now(),
        c = clock(ms);
      const session = sessionKey(req)?.session;
      const s = school.read();
      const account = session
        ? s.users.find((x) => x.id === session.id)
        : undefined;
      const user: User | undefined = account
        ? (({ hash, ...u }) => u)(account)
        : undefined;
      if (route === "/session" && req.method === "GET") {
        if (!user) return res.send(null);
        if (user.accountStatus === "suspended") return res.send(null);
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
      requireThat(user, "Please sign in", 401);
      requireThat(user.accountStatus !== "suspended", "This account is suspended", 403);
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
          if (route === "/learner/location") {
          requireThat(
            user.role === "learner" || user.role === "parent" || staff(user),
            "Learner access required",
            403,
          );
          const p = z
            .object({
              sharing: z.boolean().default(true),
              lat: z.number().finite().min(-90).max(90).optional(),
              lng: z.number().finite().min(-180).max(180).optional(),
              learnerId: id.optional(),
            })
            .parse(req.body);
          const targetId =
            staff(user) && p.learnerId ? p.learnerId : user.learnerId;
          requireThat(
            targetId && s.learners.some((l) => l.id === targetId),
            "Learner profile required",
            400,
          );
          if (p.sharing) {
            requireThat(
              p.lat !== undefined && p.lng !== undefined,
              "Valid latitude and longitude are required when sharing location",
              400,
            );
          }
          return school.change((state) => {
            state.learnerLocations ??= [];
            const updatedAt = new Date(ms).toISOString();
            const record = p.sharing
              ? {
                  learnerId: targetId,
                  lat: p.lat!,
                  lng: p.lng!,
                  updatedAt,
                  sharing: true,
                }
              : {
                  learnerId: targetId,
                  lat: null,
                  lng: null,
                  updatedAt,
                  sharing: false,
                };
            const idx = state.learnerLocations.findIndex(
              (x) => x.learnerId === targetId,
            );
            if (idx >= 0) state.learnerLocations[idx] = record;
            else state.learnerLocations.push(record);
            return record;
          });
        }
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
          if (route === "/learner/location") {
          requireThat(
            user.role === "learner" || user.role === "parent" || staff(user),
            "Learner access required",
            403,
          );
          const p = z
            .object({
              sharing: z.boolean().default(true),
              lat: z.number().finite().min(-90).max(90).optional(),
              lng: z.number().finite().min(-180).max(180).optional(),
              learnerId: id.optional(),
            })
            .parse(req.body);
          const targetId =
            staff(user) && p.learnerId ? p.learnerId : user.learnerId;
          requireThat(
            targetId && s.learners.some((l) => l.id === targetId),
            "Learner profile required",
            400,
          );
          if (p.sharing) {
            requireThat(
              p.lat !== undefined && p.lng !== undefined,
              "Valid latitude and longitude are required when sharing location",
              400,
            );
          }
          return school.change((state) => {
            state.learnerLocations ??= [];
            const updatedAt = new Date(ms).toISOString();
            const record = p.sharing
              ? {
                  learnerId: targetId,
                  lat: p.lat!,
                  lng: p.lng!,
                  updatedAt,
                  sharing: true,
                }
              : {
                  learnerId: targetId,
                  lat: null,
                  lng: null,
                  updatedAt,
                  sharing: false,
                };
            const idx = state.learnerLocations.findIndex(
              (x) => x.learnerId === targetId,
            );
            if (idx >= 0) state.learnerLocations[idx] = record;
            else state.learnerLocations.push(record);
            return record;
          });
        }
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
                "officer",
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
          if (route === "/learner/location") {
          requireThat(
            user.role === "learner" || user.role === "parent" || staff(user),
            "Learner access required",
            403,
          );
          const p = z
            .object({
              sharing: z.boolean().default(true),
              lat: z.number().finite().min(-90).max(90).optional(),
              lng: z.number().finite().min(-180).max(180).optional(),
              learnerId: id.optional(),
            })
            .parse(req.body);
          const targetId =
            staff(user) && p.learnerId ? p.learnerId : user.learnerId;
          requireThat(
            targetId && s.learners.some((l) => l.id === targetId),
            "Learner profile required",
            400,
          );
          if (p.sharing) {
            requireThat(
              p.lat !== undefined && p.lng !== undefined,
              "Valid latitude and longitude are required when sharing location",
              400,
            );
          }
          return school.change((state) => {
            state.learnerLocations ??= [];
            const updatedAt = new Date(ms).toISOString();
            const record = p.sharing
              ? {
                  learnerId: targetId,
                  lat: p.lat!,
                  lng: p.lng!,
                  updatedAt,
                  sharing: true,
                }
              : {
                  learnerId: targetId,
                  lat: null,
                  lng: null,
                  updatedAt,
                  sharing: false,
                };
            const idx = state.learnerLocations.findIndex(
              (x) => x.learnerId === targetId,
            );
            if (idx >= 0) state.learnerLocations[idx] = record;
            else state.learnerLocations.push(record);
            return record;
          });
        }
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
              accountStatus: "active" as const,
              createdAt: new Date(ms).toISOString(),
              approved: true,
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
          if (route === "/learner/location") {
          requireThat(
            user.role === "learner" || user.role === "parent" || staff(user),
            "Learner access required",
            403,
          );
          const p = z
            .object({
              sharing: z.boolean().default(true),
              lat: z.number().finite().min(-90).max(90).optional(),
              lng: z.number().finite().min(-180).max(180).optional(),
              learnerId: id.optional(),
            })
            .parse(req.body);
          const targetId =
            staff(user) && p.learnerId ? p.learnerId : user.learnerId;
          requireThat(
            targetId && s.learners.some((l) => l.id === targetId),
            "Learner profile required",
            400,
          );
          if (p.sharing) {
            requireThat(
              p.lat !== undefined && p.lng !== undefined,
              "Valid latitude and longitude are required when sharing location",
              400,
            );
          }
          return school.change((state) => {
            state.learnerLocations ??= [];
            const updatedAt = new Date(ms).toISOString();
            const record = p.sharing
              ? {
                  learnerId: targetId,
                  lat: p.lat!,
                  lng: p.lng!,
                  updatedAt,
                  sharing: true,
                }
              : {
                  learnerId: targetId,
                  lat: null,
                  lng: null,
                  updatedAt,
                  sharing: false,
                };
            const idx = state.learnerLocations.findIndex(
              (x) => x.learnerId === targetId,
            );
            if (idx >= 0) state.learnerLocations[idx] = record;
            else state.learnerLocations.push(record);
            return record;
          });
        }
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
        if (route === "/learner/location") {
          requireThat(
            user.role === "learner" || user.role === "parent" || staff(user),
            "Learner access required",
            403,
          );
          const p = z
            .object({
              sharing: z.boolean().default(true),
              lat: z.number().finite().min(-90).max(90).optional(),
              lng: z.number().finite().min(-180).max(180).optional(),
              learnerId: id.optional(),
            })
            .parse(req.body);
          const targetId =
            staff(user) && p.learnerId ? p.learnerId : user.learnerId;
          requireThat(
            targetId && s.learners.some((l) => l.id === targetId),
            "Learner profile required",
            400,
          );
          if (p.sharing) {
            requireThat(
              p.lat !== undefined && p.lng !== undefined,
              "Valid latitude and longitude are required when sharing location",
              400,
            );
          }
          return school.change((state) => {
            state.learnerLocations ??= [];
            const updatedAt = new Date(ms).toISOString();
            const record = p.sharing
              ? {
                  learnerId: targetId,
                  lat: p.lat!,
                  lng: p.lng!,
                  updatedAt,
                  sharing: true,
                }
              : {
                  learnerId: targetId,
                  lat: null,
                  lng: null,
                  updatedAt,
                  sharing: false,
                };
            const idx = state.learnerLocations.findIndex(
              (x) => x.learnerId === targetId,
            );
            if (idx >= 0) state.learnerLocations[idx] = record;
            else state.learnerLocations.push(record);
            return record;
          });
        }
        return school.change((state) => {
          const inst = handleInstructorPost(state, actor, c, ms, route, req.body);
          const off = inst
            ? null
            : handleOfficerPost(state, actor, c, ms, route, req.body);
          const result = inst
            ? inst.result
            : off
              ? off.result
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
      if (route === "/notifications") {
        const hasDueSoon = s.lessons.some((l) => {
          if (l.status !== "scheduled" || l.date !== c.today) return false;
          const diffMin = (utc(l.date, l.time) - ms) / 60000;
          return diffMin >= 0 && diffMin <= 15;
        });
        let latest = s;
        if (hasDueSoon) {
          school.change((state) => lessonReminders(state, c, ms));
          latest = school.read();
        }
        const inboxOnly =
          String((req.query as Record<string, unknown>)?.inbox ?? "") === "1";
        return {
          notifications: notificationsFor(latest, user, c, {
            excludeSelf: inboxOnly,
          }),
          today: c.today,
          now: c.now,
        };
      }
      const instGet = handleInstructorGet(s, user, c, route, req.query);
      if (instGet !== null) return instGet;
      const offGet = handleOfficerGet(s, user, c, route, req.query);
      if (offGet !== null) return offGet;
      if (route === "/learner/instructor-location") {
        requireThat(
          user.role === "learner" || user.role === "parent" || staff(user),
          "Learner access required",
          403,
        );
        const q = z
          .object({ lessonId: id.optional() })
          .parse(req.query ?? {});
        const lesson = q.lessonId
          ? s.lessons.find((l) => l.id === q.lessonId)
          : s.lessons
              .filter(
                (l) =>
                  l.learnerId === user.learnerId &&
                  l.status === "scheduled" &&
                  l.date === c.today,
              )
              .sort((a, b) => a.time.localeCompare(b.time))[0];
        if (!lesson && !q.lessonId) {
          return {
            lessonId: null,
            trackingAllowed: false,
            live: null,
          };
        }
        requireThat(lesson, "Lesson not found", 404);
        requireThat(
          staff(user) || lesson.learnerId === user.learnerId,
          "You cannot track another learner's session",
          403,
        );
        const trackingAllowed =
          lesson.date === c.today && lesson.status === "scheduled";
        const instructor = s.instructors.find(
          (i) => i.id === lesson.instructorId,
        );
        const vehicle = s.vehicles.find((v) => v.id === lesson.vehicleId);
        const learner = s.learners.find((l) => l.id === lesson.learnerId);
        const loc = trackingAllowed
          ? (s.instructorLocations ?? []).find(
              (x) =>
                x.instructorId === lesson.instructorId &&
                x.sharing &&
                x.lat !== null &&
                x.lng !== null,
            )
          : undefined;
        return {
          lessonId: lesson.id,
          date: lesson.date,
          time: lesson.time,
          minutes: lesson.minutes,
          status: lesson.status,
          pickup: lesson.pickup,
          instructorId: lesson.instructorId,
          instructorName: instructor?.name ?? "Instructor",
          vehicleName: vehicle?.name ?? "Training vehicle",
          destinationAddress:
            lesson.kind === "test"
              ? "RTO Pune"
              : lesson.pickup
                ? learner?.address ?? ""
                : "Kothrud, Pune",
          trackingAllowed,
          live: loc
            ? {
                lat: loc.lat,
                lng: loc.lng,
                updatedAt: loc.updatedAt,
              }
            : null,
        };
      }
      if (route.startsWith("/documents/")) {
        const d = s.documents.find(
          (x) => x.id === id.parse(route.split("/")[2]),
        );
        requireThat(
          d &&
            (office(user) ||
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
              (x) => x.instructorId === i.id && x.date.startsWith(month) && x.status === "completed",
            ),
            i.rate,
            false,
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
    school.pruneSessions(now());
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
