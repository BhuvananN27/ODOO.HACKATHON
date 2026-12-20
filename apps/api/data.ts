import { randomBytes, scryptSync } from "node:crypto";
import {
  type Instructor,
  type Lesson,
  type Proposal,
  type Vehicle,
  days,
  clock,
  at,
  bill,
  licence,
} from "../../packages/shared/rules";

export type Role =
  | "admin"
  | "owner"
  | "officer"
  | "instructor"
  | "learner"
  | "parent";
export type User = {
  id: number;
  name: string;
  email: string;
  role: Role;
  phone?: string;
  createdAt?: string;
  accountStatus?: "active" | "suspended";
  officeName?: string;
  learnerId?: number;
  instructorId?: number;
  approved?: boolean;
};
export type Account = User & { hash: string; demo?: boolean };
export type RegistrationRequest = {
  id: number;
  role: Exclude<Role, "admin">;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
  status: "pending_verification" | "pending_approval" | "rejected" | "active";
  details: Record<string, string | number | string[]>;
  reviewedBy?: number;
  reviewedAt?: string;
  reviewNote?: string;
};
export type RegistrationInvite = {
  id: number;
  tokenHash: string;
  role: "admin";
  createdBy: number;
  createdAt: string;
  expiresAt: string;
  usedAt?: string;
};
export type Learner = {
  id: number;
  name: string;
  phone: string;
  address: string;
  time: string;
  courseId: number;
  enquiryId: number;
  enrolled: boolean;
  date: string;
  fullLicence: boolean;
  ll?: string;
  issued?: string;
  llTest?: string;
  applied?: boolean;
};
export type Enquiry = {
  id: number;
  name: string;
  phone: string;
  courseId: number;
  channel: string;
  time: string;
  address: string;
  hasLL: boolean;
  trial: boolean;
  status: string;
  date: string;
  learnerId?: number;
  userId?: number;
  followUp?: string;
  notes?: { date: string; time: string; actor: string; note: string }[];
};
export type Invoice = ReturnType<typeof bill> & {
  id: number;
  learnerId: number;
  date: string;
  createdAt?: string;
  stream: string;
  paid: number;
  void?: boolean;
};
export type Fault = {
  id: number;
  vehicleId: number;
  reason: string;
  date: string;
  reportedAt?: string;
  applied: boolean;
  items: Proposal[];
  original: string;
};
export const skills = [
  "Clutch control",
  "Braking",
  "Steering",
  "Gear changes",
  "Reverse parking",
  "Parallel parking",
  "Hill start",
  "Junctions",
  "Roundabouts",
  "Lane discipline",
  "Mirrors and blind spots",
  "Traffic signs",
];
export const courses = [
  {
    id: 1,
    name: "Two-Wheeler",
    price: 3500,
    minutes: 30,
    count: 10,
    type: "scooter",
  },
  {
    id: 2,
    name: "Car Learner",
    price: 7500,
    minutes: 45,
    count: 20,
    type: "car",
  },
  {
    id: 3,
    name: "Car + Licence",
    price: 10500,
    minutes: 45,
    count: 20,
    type: "car",
  },
  { id: 4, name: "Refresher", price: 700, minutes: 60, count: 0, type: "car" },
];
export const defaults = {
  gst: 18,
  extra: 450,
  trial: 30,
  buffer: 15,
  retest: 7,
  pass: 9,
  ready: 80,
  payLate: true,
};
export type Incident = {
  id: number;
  vehicleId: number;
  vehicleName?: string;
  registrationNumber?: string;
  lessonId?: number;
  instructorId: number;
  reportedByUserId?: number;
  type: "breakdown" | "safety" | "delay";
  severity: "urgent" | "normal";
  urgency?: "critical" | "high" | "medium" | "low";
  reason: string;
  description?: string;
  location: string;
  attachment?: string;
  date: string;
  time: string;
  status: "open" | "acknowledged" | "recovery_assigned" | "under_repair" | "resolved";
};
export type LeaveRequest = {
  id: number;
  instructorId: number;
  from: string;
  to: string;
  reason: string;
  date: string;
  status: "pending" | "approved" | "declined" | "cancelled";
  affectedLessonIds: number[];
};
export type InstructorLocation = {
  instructorId: number;
  lat: number | null;
  lng: number | null;
  updatedAt: string;
  sharing: boolean;
};
export type LearnerLocation = {
  learnerId: number;
  lat: number | null;
  lng: number | null;
  updatedAt: string;
  sharing: boolean;
};
export type School = {
  config: typeof defaults;
  users: Account[];
  registrationRequests: RegistrationRequest[];
  registrationInvites: RegistrationInvite[];
  institutionProfile?: {
    name: string;
    officeName: string;
    address: string;
    district: string;
    state: string;
    pinCode: string;
    gstNumber?: string;
    registrationNumber?: string;
  };
  learners: Learner[];
  enquiries: Enquiry[];
  vehicles: Vehicle[];
  vehicleAssignments: { id: number; vehicleId: number; instructorId: number; assignmentType: "primary" | "additional"; startDate: string; endDate?: string; assignedBy: number; createdAt: string; updatedAt: string }[];
  vehicleHistory: { id: number; vehicleId: number; date: string; time: string; actorId: number; action: string; detail: string }[];
  lessons: Lesson[];
  instructors: Instructor[];
  leave: {
    id: number;
    instructorId: number;
    from: string;
    to: string;
    reason: string;
  }[];
  documents: {
    id: number;
    learnerId: number;
    kind: string;
    date: string;
    status?: "pending" | "verified" | "rejected";
    reviewNote?: string;
    reviewedBy?: string;
    reviewedAt?: string;
  }[];
  attempts: {
    id: number;
    learnerId: number;
    date: string;
    score: number;
    passed: boolean;
  }[];
  tests: {
    id: number;
    learnerId: number;
    date: string;
    time: string;
    vehicleId: number;
    result: string;
    attempt: number;
  }[];
  usage: {
    id: number;
    vehicleId: number;
    date: string;
    time: string;
    end: string;
    driver: string;
  }[];
  services: {
    id: number;
    vehicleId: number;
    date: string;
    recordedAt?: string;
    note: string;
    cost: number;
  }[];
  fuel: {
    id: number;
    vehicleId: number;
    date: string;
    recordedAt?: string;
    litres: number;
    cost: number;
  }[];
  fines: {
    id: number;
    vehicleId: number;
    date: string;
    time: string;
    violationAt?: string;
    cost: number;
    driver: string;
  }[];
  invoices: Invoice[];
  payments: {
    id: number;
    invoiceId: number;
    learnerId: number;
    date: string;
    paidAt?: string;
    amount: number;
    method: string;
  }[];
  breakdowns: Fault[];
  shares: {
    id: number;
    range: string;
    expires: string;
    token: string;
    revoked: boolean;
    report: unknown;
  }[];
  outbox: {
    id: number;
    date: string;
    time: string;
    to: string;
    message: string;
    sendOn: string;
    lessonId?: number;
    senderUserId?: number;
  }[];
  audit: {
    id: number;
    date: string;
    time: string;
    actor: string;
    action: string;
    detail: string;
  }[];
  reviews: { id: number; learnerId: number; note: string; date: string }[];
  quizzes: { id: number; learnerId: number; correct: number[] }[];
  incidents?: Incident[];
  leaveRequests?: LeaveRequest[];
  instructorLocations?: InstructorLocation[];
  learnerLocations?: LearnerLocation[];
};
export function add<T extends { id: number }>(a: T[], item: Omit<T, "id">): T {
  const row = { ...item, id: (a.at(-1)?.id ?? 0) + 1 } as T;
  a.push(row);
  return row;
}
export function hash(password: string, salt = randomBytes(16).toString("hex")) {
  return salt + ":" + scryptSync(password, salt, 64).toString("hex");
}
export function emptySchool(): School {
  return {
    config: { ...defaults },
    users: [],
    registrationRequests: [],
    registrationInvites: [],
    learners: [],
    enquiries: [],
    vehicles: [],
    vehicleAssignments: [],
    vehicleHistory: [],
    instructors: [],
    lessons: [],
    leave: [],
    documents: [],
    attempts: [],
    tests: [],
    usage: [],
    services: [],
    fuel: [],
    fines: [],
    invoices: [],
    payments: [],
    breakdowns: [],
    shares: [],
    outbox: [],
    audit: [],
    reviews: [],
    quizzes: [],
    incidents: [],
    leaveRequests: [],
  };
}
export function seed(today = clock().today): School {
  const ago = (n: number) => days(today, -n);
  const s: School = {
    config: { ...defaults },
    users: [],
    registrationRequests: [],
    registrationInvites: [],
    learners: [],
    enquiries: [],
    vehicles: [],
    vehicleAssignments: [],
    vehicleHistory: [],
    instructors: [],
    lessons: [],
    leave: [],
    documents: [],
    attempts: [],
    tests: [],
    usage: [],
    services: [],
    fuel: [],
    fines: [],
    invoices: [],
    payments: [],
    breakdowns: [],
    shares: [],
    outbox: [],
    audit: [],
    reviews: [],
    quizzes: [],
    incidents: [],
    leaveRequests: [],
  };
  const names = [
    "Meera Kulkarni",
    "Sachin Patil",
    "Ravi Nair",
    "Prasad Joshi",
    "Vikram Pawar",
    "Anjali More",
    "Farhan Shaikh",
    "Shalini Desai",
    "Rohit Kale",
    "Nilesh Jadhav",
  ];
  names.forEach((name, i) =>
    add(s.instructors, {
      name,
      woman: [0, 5, 7].includes(i),
      start: i < 5 ? "06:00" : "13:00",
      end: i < 5 ? "13:00" : "20:00",
      rate: 200 + 25 * (i % 4),
    }),
  );
  add(s.leave, {
    instructorId: 10,
    from: today,
    to: days(today, 6),
    reason: "Annual leave",
  });
  for (let id = 1; id <= 18; id++) {
    add(s.vehicles, {
      name: id > 12 ? "Scooter " + (id - 12) : "Car " + id,
      plate: "MH 12 FG " + (4000 + id),
      type: id > 12 ? "scooter" : "car",
      gearbox: id > 12 ? "CVT" : id % 3 === 0 ? "Automatic" : "Manual",
      status: id === 12 ? "in_garage" : "operational",
      rc: ago(-700),
      insurance: ago(id === 14 ? -7 : -210),
      puc: ago(-40 - id * 3),
      service: ago(id === 8 ? 0 : -35 - id),
    });
    add(s.services, {
      vehicleId: id,
      date: ago(id % 17),
      note: "Oil change and brake inspection",
      cost: 750 + id * 35,
    });
    add(s.fuel, {
      vehicleId: id,
      date: ago(id % 7),
      litres: id > 12 ? 5 : 24,
      cost: id > 12 ? 508 : 2440,
    });
  }
  const first = [
    "Asha",
    "Aditya",
    "Sneha",
    "Sahil",
    "Priya",
    "Amey",
    "Riya",
    "Siddharth",
    "Mitali",
    "Harsh",
    "Kabir",
    "Isha",
  ];
  const last = ["Gokhale", "More", "Apte", "Naik", "Patel", "Soni"];
  const areas = [
    "Kothrud",
    "Viman Nagar",
    "Aundh",
    "Kalyani Nagar",
    "Deccan",
    "Baner",
  ];
  for (let k = 0; k < 66; k++) {
    const date = ago(k < 60 ? k % 30 : k - 60),
      course = courses[[2, 1, 1, 2, 0, 3][k % 6]];
    const e = add(s.enquiries, {
      name: first[k % 12] + " " + last[Math.floor(k / 12)],
      courseId: course.id,
      channel: ["Call", "Walk-in", "WhatsApp", "Web"][k % 4],
      phone: "90000000" + String(k).padStart(2, "0"),
      address: k + 1 + " " + areas[k % 6] + ", Pune",
      time: "07:00",
      hasLL: k < 36,
      trial: k % 3 === 1,
      status: k < 60 ? "Enrolled" : k < 63 ? "New" : "Contacted",
      date,
      followUp: k >= 60 ? days(today, k % 2) : undefined,
    });
    if (k >= 60) continue;
    const l = add(s.learners, {
      name: e.name,
      courseId: e.courseId,
      phone: e.phone,
      address: e.address,
      time: e.time,
      enquiryId: e.id,
      enrolled: true,
      date,
      fullLicence: course.id === 4,
    });
    e.learnerId = l.id;
    if (k < 36 && course.id !== 4) {
      // Prefer six days left. Some target dates are skipped by short months.
      l.issued =
        k === 0
          ? (Array.from({ length: 9 }, (_, n) => ago(180 - n)).find(
              (d) => licence(d).expires === days(today, 6),
            ) ?? ago(176))
          : ago(k === 1 ? 29 : k + 15);
      l.ll = "MH12LL" + (6000 + k);
      if (k >= 24)
        add(s.tests, {
          learnerId: l.id,
          date: ago(2),
          time: "10:00",
          vehicleId: course.id === 1 ? 13 : 1,
          result: k % 4 === 0 ? "Failed" : "Passed",
          attempt: 1,
        });
    } else if (k >= 36 && k < 46) {
      l.applied = true;
      l.llTest = days(today, 7);
    }
    const invoice = add(s.invoices, {
      learnerId: l.id,
      date,
      stream: course.id === 4 ? "Refresher" : "Course fees",
      paid: 0,
      ...bill(course.price, course.id === 3 ? 500 : 0, s.config.gst),
    });
    invoice.paid = k % 3 === 0 && k < 24 ? invoice.first : invoice.total;
    add(s.payments, {
      learnerId: l.id,
      date,
      invoiceId: invoice.id,
      method: ["UPI", "Card", "Cash"][k % 3],
      amount: invoice.paid,
    });
    if (k % 2 === 0)
      for (const score of [12, 13, 14])
        add(s.attempts, { learnerId: l.id, date, score, passed: true });
  }
  function book(
    id: number,
    vehicleId: number,
    instructorId: number,
    date: string,
    time: string,
    done: boolean,
    pickup = false,
  ) {
    const course = courses[s.learners[id - 1].courseId - 1];
    const lesson = add(s.lessons, {
      learnerId: id,
      vehicleId,
      instructorId,
      date,
      time,
      minutes: course.minutes,
      kind: course.id === 4 ? "refresher" : "course",
      pickup,
      woman: id === 1 ? "required" : "any",
      status: done ? "completed" : "scheduled",
    });
    if (done) {
      lesson.scores = {
        Steering: 4,
        Braking: 5,
        "Hill start": 2,
        "Mirrors and blind spots": 3,
      };
      lesson.note =
        "Steady steering. Practise hill starts and check mirrors before turning.";
    }
  }
  for (let d = 29; d >= 1; d--)
    for (let i = 0; i < 8; i++) {
      const id = ((d * 8 + i) % 60) + 1,
        c = s.learners[id - 1].courseId;
      book(
        id,
        c === 1 ? 13 + (i % 6) : i + 1,
        id === 1 ? 1 : i + 1,
        ago(d),
        at((i < 5 ? 360 : 780) + 60 * (i % 5)),
        true,
      );
    }
  book(1, 1, 1, today, "06:30", false, true);
  book(2, 2, 2, today, "07:00", false);
  book(5, 13, 3, today, "07:30", false);
  book(8, 4, 4, today, "09:00", false);
  book(4, 5, 6, today, "14:00", false);
  book(6, 6, 7, today, "17:00", false);
  for (let i = 0; i < 4; i++)
    book([1, 2, 3, 4][i], 7, i + 1, ago(-1), at(420 + i * 75), false, i === 0);
  book(8, 1, 5, ago(-1), "07:00", false);
  book(9, 2, 4, ago(-1), "07:00", false);
  for (const [role, name] of Object.entries({
    owner: "Vijay Patil",
    officer: "Pooja Deshmukh",
    learner: s.learners[0].name,
    instructor: names[0],
  }))
    add(s.users, {
      role: role as Role,
      demo: true,
      name,
      email: role + "@firstgear.test",
      hash: hash("FirstGear!"),
      learnerId: role === "learner" ? 1 : undefined,
      instructorId: role === "instructor" ? 1 : undefined,
    });
  return s;
}
