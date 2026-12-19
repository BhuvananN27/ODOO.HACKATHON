import { z } from "zod";
import { type School, type User, add, courses } from "./data";
import { account, notify, staff } from "./views";
import { requireThat, id } from "./actions";
import {
  type Clock,
  days,
  practised,
  utc,
  windowOf,
  minute,
} from "../../packages/shared/rules";

export const office = (u: User) =>
  ["admin", "owner", "officer"].includes(u.role);

const shortText = z.string().trim().min(2).max(400);
const isoDate = z
  .iso.date()
  .refine((x) => x >= "1900-01-01" && x < "2200-01-01");

/**
 * Conflict-free read handler for `/api/v1/officer/*`.
 * Returns `null` if the route is not owned by the officer module.
 */
export function handleOfficerGet(
  s: School,
  user: User,
  c: Clock,
  route: string,
  query: unknown,
) {
  if (!route.startsWith("/officer/")) return null;
  requireThat(office(user), "Officer access required", 403);

  if (route === "/officer/dashboard") {
    const learners = s.learners.map((l) => account(s, l, c.today));
    const activeEnquiries = s.enquiries.filter(
      (e) => !["Closed", "Enrolled"].includes(e.status),
    );
    const pendingApprovals = activeEnquiries.filter((e) => {
      if (!e.userId) return false;
      const u = s.users.find((x) => x.id === e.userId);
      return !!u && u.approved === false;
    });
    const followUpsDue = activeEnquiries.filter(
      (e) => e.followUp && e.followUp <= c.today,
    );

    const kycDocs = s.documents.filter((d) => d.kind !== "Signature");
    const docStatus = (d: School["documents"][number]) => d.status ?? "pending";
    const pendingVerificationCount = kycDocs.filter(
      (d) => docStatus(d) === "pending",
    ).length;
    const verifiedCount = kycDocs.filter(
      (d) => docStatus(d) === "verified",
    ).length;
    const rejectedCount = kycDocs.filter(
      (d) => docStatus(d) === "rejected",
    ).length;
    const missingDocsCount = learners.filter(
      (l) =>
        l.enrolled &&
        !["Passed"].includes(l.stage) &&
        !["ID", "Address", "Photo"].every((k) =>
          kycDocs.some((d) => d.learnerId === l.id && d.kind === k),
        ),
    ).length;

    const soonCutoff = days(c.today, 30);
    const llExpiringSoon = learners.filter(
      (l) =>
        l.stage !== "Passed" &&
        l.expires &&
        l.expires >= c.today &&
        l.expires <= soonCutoff,
    );
    const llExpired = learners.filter((l) => l.stage === "Expired");
    const eligibleForTest = learners.filter((l) => l.stage === "Eligible");
    const waitingCount = learners.filter((l) => l.stage === "Waiting").length;
    const upcomingLlTests = learners
      .filter((l) => l.llTest && l.llTest >= c.today && !l.issued)
      .sort((a, b) => (a.llTest || "").localeCompare(b.llTest || ""));
    const upcomingDrivingTests = s.tests
      .filter((t) => t.result === "Booked" && t.date >= c.today)
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
      .map((t) => ({
        ...t,
        learnerName: s.learners.find((l) => l.id === t.learnerId)?.name ?? "Learner",
        vehicleName:
          s.vehicles.find((v) => v.id === t.vehicleId)?.name ?? "Vehicle",
      }));

    const incidents = (s.incidents ?? [])
      .filter((x) => x.status === "open")
      .sort((a, b) => b.id - a.id)
      .map((x) => ({
        ...x,
        vehicleName:
          s.vehicles.find((v) => v.id === x.vehicleId)?.name ??
          `Vehicle #${x.vehicleId}`,
        instructorName:
          s.instructors.find((i) => i.id === x.instructorId)?.name ??
          "Instructor",
      }));

    const leaveRequests = (s.leaveRequests ?? [])
      .filter((x) => x.status === "pending")
      .sort((a, b) => b.id - a.id)
      .map((x) => ({
        ...x,
        instructorName:
          s.instructors.find((i) => i.id === x.instructorId)?.name ??
          "Instructor",
      }));

    const lessonsToday = s.lessons.filter((l) => l.date === c.today).length;

    return {
      today: c.today,
      enquiries: {
        newCount: s.enquiries.filter((e) => e.status === "New").length,
        contactedCount: s.enquiries.filter((e) => e.status === "Contacted")
          .length,
        trialCount: s.enquiries.filter((e) => e.status === "Trial").length,
        followUpsDueCount: followUpsDue.length,
        pendingApprovalCount: pendingApprovals.length,
        pendingApprovals: pendingApprovals.map((e) => ({
          id: e.id,
          name: e.name,
          phone: e.phone,
          courseId: e.courseId,
          channel: e.channel,
          date: e.date,
          status: e.status,
        })),
        followUpsDue: followUpsDue.slice(0, 8).map((e) => ({
          id: e.id,
          name: e.name,
          phone: e.phone,
          followUp: e.followUp,
          status: e.status,
        })),
      },
      kyc: {
        pendingVerificationCount,
        verifiedCount,
        rejectedCount,
        missingDocsCount,
      },
      rto: {
        llExpiringSoonCount: llExpiringSoon.length,
        llExpiredCount: llExpired.length,
        eligibleCount: eligibleForTest.length,
        waitingCount,
        passedCount: learners.filter((l) => l.stage === "Passed").length,
        failedCount: learners.filter((l) => l.stage === "Failed").length,
        upcomingLlTestsCount: upcomingLlTests.length,
        upcomingDrivingTests,
        llExpiringSoon: llExpiringSoon.slice(0, 8).map((l) => ({
          id: l.id,
          name: l.name,
          ll: l.ll,
          expires: l.expires,
          stage: l.stage,
        })),
      },
      operations: {
        lessonsToday,
        openIncidents: incidents,
        pendingLeaveRequests: leaveRequests,
      },
    };
  }

  if (route === "/officer/rto-batch") {
    const q = z
      .object({
        from: isoDate.optional(),
        to: isoDate.optional(),
      })
      .parse(query ?? {});

    const from = q.from ?? c.today;
    const to = q.to ?? days(c.today, 30);

    const booked = s.tests
      .filter((t) => t.result === "Booked" && t.date >= from && t.date <= to)
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
      .map((t) => {
        const l = s.learners.find((x) => x.id === t.learnerId);
        const acc = l ? account(s, l, c.today) : null;
        const v = s.vehicles.find((x) => x.id === t.vehicleId);
        const course = l
          ? courses.find((cr) => cr.id === l.courseId)
          : undefined;
        return {
          testId: t.id,
          date: t.date,
          time: t.time,
          attempt: t.attempt,
          learnerId: t.learnerId,
          learnerName: l?.name ?? "Learner",
          phone: l?.phone ?? "",
          courseName: course?.name ?? "Unknown",
          ll: l?.ll ?? "",
          issued: l?.issued ?? "",
          expires: acc?.expires ?? "",
          vehicleName: v?.name ?? "",
          plate: v?.plate ?? "",
          ready: acc?.ready ?? false,
          owed: acc?.owed ?? 0,
        };
      });

    const eligible = s.learners
      .map((l) => account(s, l, c.today))
      .filter((a) => a.stage === "Eligible")
      .map((a) => {
        const favId = practised(s.lessons, a.id)[0];
        const v = favId ? s.vehicles.find((x) => x.id === favId) : undefined;
        const course = courses.find((cr) => cr.id === a.courseId);
        return {
          learnerId: a.id,
          learnerName: a.name,
          phone: a.phone,
          courseName: course?.name ?? "Unknown",
          ll: a.ll ?? "",
          issued: a.issued ?? "",
          expires: a.expires ?? "",
          practisedVehicle: v?.name ?? "Not assigned",
          plate: v?.plate ?? "",
          ready: a.ready,
          owed: a.owed,
        };
      });

    return { from, to, booked, eligible };
  }

  throw Object.assign(new Error("Not found"), { statusCode: 404 });
}

/**
 * Conflict-free write handler for `/api/v1/officer/*`.
 * Returns `null` if the route is not owned by the officer module.
 */
export function handleOfficerPost(
  s: School,
  user: User,
  c: Clock,
  ms: number,
  route: string,
  body: unknown,
): { handled: true; result: unknown } | null {
  if (!route.startsWith("/officer/")) return null;
  requireThat(office(user), "Officer access required", 403);

  const parts = route.split("/");
  // ["", "officer", resource, key?, verb?]
  const resource = parts[2];
  const key = parts[3];
  const verb = parts[4];

  // 1. KYC Document verification (pending / verified / rejected)
  if (resource === "documents" && key && verb === "review") {
    const docId = id.parse(key);
    const doc = s.documents.find((d) => d.id === docId);
    requireThat(doc, "Document not found", 404);
    const p = z
      .object({
        status: z.enum(["pending", "verified", "rejected"]),
        note: z.string().trim().max(300).default(""),
      })
      .parse(body);

    if (p.status === "rejected") {
      requireThat(
        p.note.length >= 2,
        "Please supply a short reason when rejecting a document",
        400,
      );
    }

    doc.status = p.status;
    doc.reviewNote = p.note || undefined;
    doc.reviewedBy = user.name;
    doc.reviewedAt = c.today;

    const learner = s.learners.find((l) => l.id === doc.learnerId);
    if (learner && p.status === "rejected") {
      notify(
        s,
        c,
        learner.name,
        `${doc.kind} document rejected (${p.note}). Please upload a clearer copy.`,
      );
    } else if (learner && p.status === "verified") {
      notify(s, c, learner.name, `${doc.kind} document verified by front desk.`);
    }

    return { handled: true, result: doc };
  }

  // 2. Quick contact/CRM note on an enquiry
  if (resource === "enquiries" && key && verb === "note") {
    const enqId = id.parse(key);
    const enq = s.enquiries.find((e) => e.id === enqId);
    requireThat(enq, "Enquiry not found", 404);
    const p = z
      .object({
        note: shortText,
        followUp: isoDate.optional(),
        status: z.enum(["Contacted", "Closed"]).optional(),
      })
      .parse(body);

    enq.notes ??= [];
    enq.notes.push({
      date: c.today,
      time: c.now,
      actor: user.name,
      note: p.note,
    });
    if (p.followUp) enq.followUp = p.followUp;
    if (p.status && !["Enrolled", "Closed"].includes(enq.status)) {
      enq.status = p.status;
    } else if (enq.status === "New") {
      enq.status = "Contacted";
    }
    return { handled: true, result: { id: enq.id, status: enq.status, notes: enq.notes } };
  }

  // 3. Approve or decline an instructor's leave request
  if (resource === "leave-requests" && key && verb === "resolve") {
    const reqId = id.parse(key);
    s.leaveRequests ??= [];
    const reqRow = s.leaveRequests.find((r) => r.id === reqId);
    requireThat(reqRow, "Leave request not found", 404);
    requireThat(reqRow.status === "pending", "Leave request already resolved");

    const p = z
      .object({
        status: z.enum(["approved", "declined"]),
        note: z.string().trim().max(300).default(""),
      })
      .parse(body);

    const instructor = s.instructors.find((i) => i.id === reqRow.instructorId);
    requireThat(instructor, "Instructor not found", 404);

    if (p.status === "approved") {
      const conflicts = s.lessons.filter(
        (l) =>
          l.instructorId === reqRow.instructorId &&
          l.status === "scheduled" &&
          utc(l.date, l.time) >= ms &&
          l.date >= reqRow.from &&
          l.date <= reqRow.to,
      );
      requireThat(
        conflicts.length === 0,
        `Move ${conflicts.length} scheduled lesson(s) first (e.g. #${conflicts[0]?.id} on ${conflicts[0]?.date} ${conflicts[0]?.time})`,
      );
      // Guard shift consistency as well
      const alreadyExists = s.leave.some(
        (lv) =>
          lv.instructorId === reqRow.instructorId &&
          lv.from === reqRow.from &&
          lv.to === reqRow.to,
      );
      if (!alreadyExists) {
        add(s.leave, {
          instructorId: reqRow.instructorId,
          from: reqRow.from,
          to: reqRow.to,
          reason: reqRow.reason,
        });
      }
      // Sanity check unused window helper stays valid for any future checks
      void windowOf;
      void minute;
    }

    reqRow.status = p.status;
    notify(
      s,
      c,
      instructor.name,
      `Leave request (${reqRow.from} to ${reqRow.to}) ${p.status} by ${user.name}${p.note ? ` · ${p.note}` : ""}`,
    );

    return { handled: true, result: reqRow };
  }

  // Keep staff import used intentionally for role documentation
  void staff;

  throw Object.assign(new Error("Not found"), { statusCode: 404 });
}
