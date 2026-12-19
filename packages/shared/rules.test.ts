import { describe, it, expect } from "vitest";
import {
  type Calendar,
  type Lesson,
  type Vehicle,
  utc,
  recover,
  pay,
  bill,
  remaining,
  licence,
  late,
  occupied,
} from "./rules";
const date = "2028-01-01",
  ms = utc(date, "06:15");
const lesson: Lesson = {
  id: 1,
  learnerId: 1,
  vehicleId: 7,
  instructorId: 1,
  date,
  time: "07:00",
  minutes: 45,
  kind: "course",
  status: "scheduled",
  woman: "any",
  pickup: false,
};
const vehicle: Vehicle = {
  id: 1,
  plate: "A",
  name: "Car 1",
  type: "car",
  gearbox: "Manual",
  status: "operational",
  puc: date,
  insurance: date,
  rc: date,
  service: date,
};
const fleet = (): Calendar => ({
  lessons: [lesson],
  vehicles: [vehicle, { ...vehicle, id: 7, status: "broken_down" }],
  instructors: [
    {
      id: 1,
      name: "Ravi",
      woman: false,
      start: "06:00",
      end: "08:00",
      rate: 200,
    },
  ],
  leave: [],
  usage: [],
  config: { buffer: 15 },
});
describe("Recovery", () => {
  it.each([
    ["insurance expired", { insurance: "2027-12-31" }],
    ["RC expired", { rc: "2027-12-31" }],
    ["PUC expired", { puc: "2027-12-31" }],
    ["two broken vehicles", { status: "broken_down" }],
    ["workshop", { status: "in_garage" }],
    ["retired", { status: "retired" }],
    ["wrong type", { type: "scooter" }],
    ["wrong transmission", { gearbox: "Automatic" }],
  ] as [string, Partial<Vehicle>][])("rejects %s", (_, patch) => {
    const c = fleet();
    c.vehicles[0] = { ...vehicle, ...patch };
    expect(recover(c, [lesson], ms)[0].vehicleId).toBeUndefined();
  });
  it("retains original instructor and date when possible", () => {
    expect(recover(fleet(), [lesson], ms)[0]).toMatchObject({
      time: "07:00",
      vehicleId: 1,
      instructorId: 1,
      date,
    });
  });
  it("respects leave", () => {
    const c = fleet();
    c.leave.push({ instructorId: 1, from: date, to: date });
    expect(recover(c, [lesson], ms)[0].vehicleId).toBeUndefined();
  });
  it("requires a woman when mandatory", () => {
    expect(
      recover(fleet(), [{ ...lesson, woman: "required" }], ms)[0].vehicleId,
    ).toBeUndefined();
  });
  it("allows other teachers for a preference", () => {
    expect(
      recover(fleet(), [{ ...lesson, woman: "preferred" }], ms)[0].vehicleId,
    ).toBe(1);
  });
  it("prefers the test car for tomorrow", () => {
    const c = fleet();
    c.vehicles.push({ ...vehicle, id: 2 });
    c.lessons.push({
      ...lesson,
      id: 2,
      date: "2028-01-02",
      kind: "test",
      vehicleId: 2,
    });
    expect(recover(c, [lesson], ms)[0].vehicleId).toBe(2);
  });
  it("uses practice history", () => {
    const c = fleet();
    c.vehicles.push({ ...vehicle, id: 2 });
    c.lessons.push({
      ...lesson,
      id: 2,
      date: "2027-12-23",
      status: "completed",
      vehicleId: 2,
    });
    expect(recover(c, [lesson], ms)[0].vehicleId).toBe(2);
  });
  it("preserves reservations across competing assignments", () => {
    const c = fleet();
    const b = { ...lesson, id: 2, learnerId: 2, time: "07:15" };
    c.lessons.push(b);
    const [one, two] = recover(c, c.lessons, ms);
    expect(one.vehicleId).toBe(1);
    expect(two.vehicleId).toBe(1);
    expect(
      occupied({ ...lesson, time: one.time! }, { ...b, time: two.time! }, 15),
    ).toBe(false);
  });
  it("cannot steal a learner from another instructor", () => {
    const c = fleet();
    c.lessons.push({
      ...lesson,
      id: 2,
      instructorId: 2,
      vehicleId: 3,
      time: "06:15",
      minutes: 105,
    });
    expect(recover(c, [lesson], ms)[0].vehicleId).toBeUndefined();
  });
  it("cannot use a car on a usage log", () => {
    const c = fleet();
    c.usage.push({
      date,
      time: "06:15",
      end: "08:00",
      vehicleId: 1,
      driver: "Ritu",
    });
    expect(recover(c, [lesson], ms)[0].vehicleId).toBeUndefined();
  });
  it("counts pickup before shift and buffer", () => {
    const c = fleet();
    c.instructors[0].start = "07:00";
    expect(recover(c, [{ ...lesson, pickup: true }], ms)[0].time).toBe("07:15");
  });
  it("does not silently move a booked RTO car", () => {
    expect(
      recover(fleet(), [{ ...lesson, kind: "test" }], ms)[0].vehicleId,
    ).toBeUndefined();
  });
});
it("handles the exact cancellation cutoff and balance", () => {
  expect(late(lesson, utc(date, "04:00"))).toBe(false);
  expect(late(lesson, utc(date, "04:00") + 1)).toBe(true);
  expect(
    remaining(20, [
      lesson,
      { ...lesson, status: "late" },
      { ...lesson, status: "cancelled" },
    ]),
  ).toBe(18);
});
it("clamps LL expiry at the end of a calendar month", () => {
  expect(licence("2027-08-31")).toEqual({
    expires: "2028-02-29",
    earliest: "2027-09-30",
  });
});
it("bills GST only on fees and splits the total", () => {
  expect(bill(10500, 500, 18)).toMatchObject({
    total: 12890,
    gst: 1890,
    first: 6445,
  });
});
it("pays taught hours and optional late cancellations only", () => {
  const rows: Lesson[] = [
    lesson,
    { ...lesson, status: "completed" },
    { ...lesson, status: "late" },
  ];
  expect(pay(rows, 200, false)).toEqual({ hours: 0.75, pay: 150 });
  expect(pay(rows, 200, true).pay).toBe(300);
});
