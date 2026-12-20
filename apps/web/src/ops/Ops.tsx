import { useState, useEffect } from "react";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Bell,
  Clock3,
  Volume2,
  VolumeX,
  Menu,
  CalendarRange,
  Contact,
  Users,
  IdCard,
  Inbox,
  Car,
  Wallet,
  KeyRound,
  BookOpen,
  Send,
  ClipboardList,
  ChartNoAxesCombined,
  LogOut,
  Moon,
  TrafficCone,
  Route,
  Sun,
  UserRoundCheck,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  User,
  X,
} from "lucide-react";
import {
  Desk,
  Sheet,
  useDesk,
  adminApi,
  api,
  dataOf,
  day,
  Warning,
  words,
  type Row,
} from "./elements";
import { Schedule, Booking, Lesson, Staff } from "./Schedule";
import { Leads, Intake, People, Person, Quiz, Home } from "./People";
import { Garage, Fines, RemoveVehicleDialog } from "./Garage";
import { Money, Payments, Bill, Report, Payroll } from "./Money";
import { InstructorPortal } from "./instructor/InstructorPortal";
import { CinematicMark } from "../CinematicLoader";
import { OfficerPortal } from "./officer/OfficerPortal";
import { UserPortal } from "./user/UserPortal";
import { OwnerOverview } from "./Owner";
import "./ops.css";
import "./tactile.css";
import Showroom from "./Access";
import "./access.css";
import {Rail,Masthead} from "./Workspace";
import "./morning.css";
import "./dispatch.css";
import {
  dismissPermissionBanner,
  getNotificationPermission,
  getSeenNotificationIds,
  hasSeenStore,
  isPermissionBannerDismissed,
  isSoundEnabled,
  markNotificationIdsSeen,
  playNotificationSound,
  registerServiceWorker,
  requestNotificationPermission,
  setSoundEnabled,
  showDeviceNotification,
  unlockNotificationAudio,
  type NotifPermission,
} from "./notifications";
const staff = {
  schedule: ["Schedule", CalendarRange],
  enquiries: ["Enquiries", Contact],
  learners: ["Learners", Users],
  licences: ["Licences", IdCard],
  instructors: ["Instructors", UserRoundCheck],
  fleet: ["Fleet", Car],
  fleetAlerts: ["Compliance", TrafficCone],
  fleetRescue: ["Breakdowns", TrafficCone],
  fines: ["Fines", TrafficCone],
  billing: ["Billing", Wallet],

  payments: ["Payments & dues", Wallet],
  outbox: ["Outbox", Send],
  accounts: ["Accounts", UserPlus],
  audit: ["Audit log", ClipboardList],
};
const personal = {
  home: ["My journey", Route],
  schedule: ["Lessons", CalendarRange],
  billing: ["Invoices", Wallet],
  profile: ["Profile", User],
};
const nav: Record<string, Record<string, any>> = {
  admin: { overview: ["Today", CalendarRange], ...staff },
  owner: {
    overview: ["Overview", ChartNoAxesCombined],
    reports: ["Reports", ChartNoAxesCombined],
    payroll: ["Payroll", Clock3],
    learners: staff.learners,
    instructors: staff.instructors,
    outbox: staff.outbox,
    accounts: staff.accounts,
    audit: staff.audit,
  },
  parent: { ...personal, home:["Learning progress", Route] },
  learner: {
    home: personal.home,
    schedule: personal.schedule,
    practice: ["Practice test", BookOpen],
    billing: personal.billing,
    profile: personal.profile,
  },
  instructor: {
    schedule: ["My shift", CalendarRange],
    trips: ["My trips", Car],
    learners: ["Learners & skills", Users],
    inbox: ["Inbox", Inbox],
    incidents: ["Incidents", ShieldAlert],
    shift: ["Pay & leave", Clock3],
  },
  officer: {
    overview: ["Officer desk", ChartNoAxesCombined],
    enquiries: ["Enquiries", Contact],
    kyc: ["Documents", UserRoundCheck],
    licences: ["Licences", IdCard],
    schedule: ["Day board", CalendarRange],
    learners: ["Learners", Users],
    fleet: ["Fleet", Car],
    fleetAlerts: staff.fleetAlerts,
    fleetRescue: ["Breakdowns", TrafficCone],
    fines: staff.fines,
    outbox: ["Outbox", Send],
  },
};
function Wordmark() {
  return (
    <a className="op-logo" href="#home">
      <img src="/mark.svg" width="32" height="28" alt="" />
      FirstGear
    </a>
  );
}
function RoleRegistrationForm({
  role, courseOptions, gear, error, busy, register, back, signIn,
}: {
  role: string;
  courseOptions: Row[];
  gear: string | null;
  error: string;
  busy: boolean;
  register: (data: Row) => void;
  back: () => void;
  signIn: () => void;
}) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [strength, setStrength] = useState("Weak");
  return (
    <form onSubmit={async (e) => {
      const data = dataOf(e);
      const form = e.currentTarget;
      const confirm = form.elements.namedItem("confirmPassword") as HTMLInputElement;
      if (data.password !== data.confirmPassword) {
        confirm.setCustomValidity("Passwords do not match.");
        confirm.reportValidity();
        return;
      }
      confirm.setCustomValidity("");
      if (role === "instructor") data.vehicleCategories = new FormData(form).getAll("vehicleCategories");
      delete data.confirmPassword;
      register(data);
    }}>
      <button type="button" className="op-link-button" onClick={back}>← Back to role selection</button>
      <div className="op-kicker">{words(role)} registration</div>
      <label>Full name<input name="name" required minLength={2} maxLength={80} autoComplete="name" /></label>
      <label>Email address<input type="email" name="email" required autoComplete="email" /></label>
      <label>Phone number<input type="tel" name="phone" required pattern="[+0-9 \(\)\-]{7,24}" title="Enter a valid phone number" autoComplete="tel" /></label>
      {role === "admin" && <label>Admin invitation code<input name="invitationCode" required minLength={16} maxLength={160} autoComplete="one-time-code" /></label>}
      {role === "owner" && <>
        <label>Driving school / institution name<input name="institutionName" required maxLength={120} /></label>
        <label>Office name<input name="officeName" required maxLength={100} /></label>
        <label>Office address<textarea name="officeAddress" required maxLength={300} /></label>
        <div className="op-pair"><label>District<input name="district" required /></label><label>State<input name="state" required /></label></div>
        <div className="op-pair"><label>PIN code<input name="pinCode" required inputMode="numeric" pattern="[0-9]{6}" /></label><label>GST number (optional)<input name="gstNumber" maxLength={20} /></label></div>
        <label>Institution registration number (optional)<input name="registrationNumber" maxLength={80} /></label>
      </>}
      {role === "parent" && <>
        <label>Learner registration ID<input type="number" name="learnerId" required min="1" /></label>
        <label>Address (optional)<textarea name="address" maxLength={300} /></label>
      </>}
      {role === "learner" && <>
        <div className="op-pair"><label>Date of birth<input type="date" name="dateOfBirth" required /></label><label>Gender (optional)<select name="gender" defaultValue=""><option value="">Choose</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option><option value="prefer_not_to_say">Prefer not to say</option></select></label></div>
        <label>Address<input name="address" required maxLength={300} /></label>
        <div className="op-pair"><label>District<input name="district" required /></label><label>PIN code<input name="pinCode" required inputMode="numeric" pattern="[0-9]{6}" /></label></div>
        <label>Driving licence number (optional)<input name="licenceNumber" maxLength={40} /></label>
        <div className="op-pair"><label>Learner type / course<select name="courseId" defaultValue={gear && /^[0-3]$/.test(gear) ? +gear + 1 : 2}>{courseOptions.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Driving school / office<input name="officeName" required maxLength={100} /></label></div>
        <div className="op-pair"><label>Parent / guardian name (if applicable)<input name="guardianName" maxLength={80} /></label><label>Parent / guardian phone (if applicable)<input name="guardianPhone" maxLength={24} /></label></div>
      </>}
      {role === "instructor" && <>
        <div className="op-pair"><label>Date of birth (optional)<input type="date" name="dateOfBirth" /></label><label>Licence expiry date<input type="date" name="licenceExpiry" required /></label></div>
        <label>Address<textarea name="address" required maxLength={300} /></label>
        <div className="op-pair"><label>Instructor licence number<input name="licenceNumber" required maxLength={40} /></label><label>Experience (years)<input type="number" name="experienceYears" required min="0" max="60" /></label></div>
        <fieldset className="op-checks"><legend>Vehicle categories</legend>{[["car", "Car"], ["two_wheeler", "Two wheeler"], ["other", "Other"]].map(([value, label]) => <label key={value}><input type="checkbox" name="vehicleCategories" value={value} />{label}</label>)}</fieldset>
        <div className="op-pair"><label>Transmission eligibility<select name="transmission"><option value="both">Manual and automatic</option><option value="manual">Manual</option><option value="automatic">Automatic</option></select></label><label>Office assignment<input name="officeName" required maxLength={100} /></label></div>
      </>}
      {role === "officer" && <>
        <div className="op-pair"><label>Officer ID<input name="officerId" required maxLength={40} /></label><label>Designation<input name="designation" required maxLength={100} /></label></div>
        <div className="op-pair"><label>Department<input name="department" required maxLength={100} /></label><label>Office assignment<input name="officeName" required maxLength={100} /></label></div>
        <label>Address<textarea name="address" required maxLength={300} /></label>
      </>}
      <label>Password (minimum 8 characters)<span className="op-password"><input type={showPassword ? "text" : "password"} name="password" required minLength={8} maxLength={128} autoComplete="new-password" onChange={(e) => { const value = e.currentTarget.value; const score = [value.length >= 8, /[A-Z]/.test(value), /[a-z]/.test(value), /\d/.test(value), /[^A-Za-z0-9]/.test(value)].filter(Boolean).length; setStrength(score < 3 ? "Weak" : score < 5 ? "Fair" : "Strong"); }} /><button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Hide" : "Show"}</button></span><small>Password strength: {strength}</small></label>
      <label>Confirm password<span className="op-password"><input type={showConfirm ? "text" : "password"} name="confirmPassword" required minLength={8} autoComplete="new-password" onChange={(e) => e.currentTarget.setCustomValidity("")} /><button type="button" onClick={() => setShowConfirm(!showConfirm)}>{showConfirm ? "Hide" : "Show"}</button></span></label>
      {error && <Warning>{error}</Warning>}
      <button className="op-hot" disabled={busy}><UserPlus size={18} />Submit {words(role)} registration <ArrowRight size={18} /></button>
      <button type="button" className="op-link-button" onClick={signIn}>Return to Sign In</button>
    </form>
  );
}
function Login({
  login,
  register,
  setup,
  demoLogin,
  error,
  busy,
}: {
  login: (data: Row) => void;
  register: (role: string, data: Row) => Promise<Row | null>;
  setup: (data: Row) => void;
  demoLogin: (role: string) => void;
  error: string;
  busy: boolean;
}) {
  const [mode, setMode] = useState<"signin" | "signup">(
    location.hash === "#/signup" ? "signup" : "signin",
  );
  const [signupRole, setSignupRole] = useState("");
  const [signupResult, setSignupResult] = useState<Row | null>(null);
  const gear = sessionStorage.getItem("fgCourse");
  const catalog = useQuery({
    queryKey: ["public-courses"],
    queryFn: () => api("public/courses"),
    staleTime: 60000,
    retry: false,
  });
  const needsSetup = catalog.data?.needsSetup === true;
  const demoMode = !needsSetup && catalog.data?.demoMode === true;
  const courseOptions: Row[] = catalog.data?.courses ?? [
    { id: 1, name: "Two-Wheeler" },
    { id: 2, name: "Car Learner" },
    { id: 3, name: "Car + Licence" },
    { id: 4, name: "Refresher" },
  ];
  if (catalog.isPending)
    return (
      <p className="op-public" role="status">
        Checking school access…
      </p>
    );
  if (catalog.isError)
    return (
      <main className="op-public">
        <Warning>Unable to load school access.</Warning>
        <button onClick={() => void catalog.refetch()}>Try again</button>
      </main>
    );
  if (needsSetup && catalog.data?.setupEnabled === false) {
    return <main className="op-public"><Wordmark /><h1>School setup pending</h1><p>Please contact the school administrator to finish setup before signing in.</p></main>;
  }
  if (needsSetup) {
    return (
      <div className="op-login">
        <section>
          <Wordmark />
          <div>
            <div className="op-kicker">Fresh database / First-time setup</div>
            <h1>Create owner account.</h1>
            <p>
              This database has zero accounts yet. Set up the first Owner login
              to start adding your instructors, vehicles, and learners.
            </p>
            <form onSubmit={(e) => setup(dataOf(e))}>
              <label>
                Full name
                <input
                  name="name"
                  required
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                />
              </label>
              <label>
                Owner email
                <input
                  type="email"
                  name="email"
                  required
                  autoComplete="email"
                />
              </label>
              <label>
                Password (min 8 characters)
                <input
                  type="password"
                  name="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                />
              </label>
              {error && <Warning>{error}</Warning>}
              <button className="op-hot" disabled={busy}>
                <UserPlus size={18} />
                Create owner & start <ArrowRight size={18} />
              </button>
            </form>
          </div>
          <a href="#home">← Return to school</a>
        </section>
        <section>
          <div className="op-kicker">Clean start</div>
          <h2>Fresh school ready</h2>
          <p>
            Zero demo users, zero instructors, zero vehicles, and zero sample
            records are loaded. Everything you add from here saves directly to
            SQLite.
          </p>
        </section>
      </div>
    );
  }
  return (
    <div className="access-page">
      <Showroom />
      <section className="access-form">
        <Wordmark />
        <div>
          <h1>{mode === "signin" ? "Sign in" : "Join FirstGear"}</h1>
          {mode === "signin" && <p>Access your driving school account.</p>}
          {mode === "signin" ? (
            <form onSubmit={(e) => login(dataOf(e))}>
              <label>
                Email
                <input
                  type="email"
                  name="email"
                  autoComplete="username"
                  required
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  name="password"
                  required
                  autoComplete="current-password"
                />
              </label>
              {error && <Warning>{error}</Warning>}
              <button className="op-hot" disabled={busy}>
                <KeyRound size={18} />
                Sign in <ArrowRight size={18} />
              </button>
            </form>
          ) : signupResult ? (
            <div className="op-signup-success" role="status">
              <div className="op-kicker">Registration received</div>
              <h2>{words(signupResult.role)} account</h2>
              <p>Status: <strong>{words(signupResult.status)}</strong></p>
              <p>{signupResult.message || "Your request is saved. You can sign in after approval."}</p>
              <button type="button" className="op-hot" onClick={() => { setSignupResult(null); setSignupRole(""); setMode("signin"); }}>Back to sign in</button>
            </div>
          ) : signupRole ? (
            <RoleRegistrationForm role={signupRole} courseOptions={courseOptions} gear={gear} error={error} busy={busy} register={async (data) => { const result = await register(signupRole, data); if (result) setSignupResult(result); }} back={() => setSignupRole("")} signIn={() => { setSignupRole(""); setMode("signin"); }} />
          ) : (
            <div className="op-signup-picker">
              <h2>Create Your FirstGear Account</h2>
              <p>Select your account type to continue.</p>
              {([
                ["owner", "Owner", Car, "Register your driving school or institution."],
                ["learner", "Learner", BookOpen, "Request a learner account and choose a course."],
                ["instructor", "Instructor", UserRoundCheck, "Submit instructor qualifications for review."],
                ["officer", "Officer", Contact, "Request an office account for review."],
              ] as const).map(([id, title, Icon, description]) => (
                <button type="button" className="op-signup-role" key={id} onClick={() => setSignupRole(id)}>
                  <Icon size={21} /><span><strong>{title}</strong><small>{description}</small></span><ArrowRight size={17} />
                </button>
              ))}
            </div>
          )}
          {!signupRole && !signupResult && <button className="access-link" type="button" onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setSignupRole("");
            setSignupResult(null);
          }}>{mode === "signin" ? "Create account" : "Already registered? Sign in"}</button>}
          {demoMode && mode === "signin" && (
            <div className="demo-entry" role="group" aria-label="Demo role access">
              <div className="demo-entry-head">
                <span>Quick demo access</span>
                <small>No account needed</small>
              </div>
              <div className="demo-grid">
                {([
                  ["admin", "Admin", "Fleet, schedule & billing", ShieldCheck],
                  ["learner", "Learner", "Lessons, quiz & progress", BookOpen],
                  ["instructor", "Instructor", "Shift, grading & GPS", UserRoundCheck],
                  ["officer", "Officer", "Enquiries, KYC & RTO", Contact],
                  ["owner", "Owner", "Revenue, reports & payroll", ChartNoAxesCombined],
                ] as const)
                  .filter(([role]) => catalog.data?.demoRoles?.includes(role))
                  .map(([role, label, desc, Icon]) => (
                    <button
                      key={role}
                      type="button"
                      className={`demo-btn${role === "owner" ? " demo-btn-wide" : ""}`}
                      disabled={busy}
                      onClick={() => demoLogin(role)}
                    >
                      <span className="demo-btn-ico" aria-hidden="true">
                        <Icon size={17} />
                      </span>
                      <span className="demo-btn-copy">
                        <strong>{label}</strong>
                        <small>{desc}</small>
                      </span>
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
        <a className="access-return" href="#home">← Back to the school</a>
      </section>
    </div>
  );
}

function Accounts() {
  const { s, me, post } = useDesk();
  const client = useQueryClient();
  const [role, setRole] = useState("instructor");
  const [resetId, setResetId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [inviteToken, setInviteToken] = useState("");
  const usersQuery = useQuery({
    queryKey: ["opusers", me?.id],
    queryFn: () => api("users"),
    retry: false,
  });
  const registrationsQuery = useQuery({
    queryKey: ["opregistrations", me?.id],
    queryFn: () => adminApi("registrations"),
    retry: false,
  });
  const rows: Row[] = usersQuery.data ?? [];
  const registrations: Row[] = registrationsQuery.data ?? [];
  const pending = registrations.filter((r) => ["pending_approval", "pending_verification"].includes(r.status));
  const activeCount = rows.filter((r) => r.approved !== false && r.accountStatus !== "suspended").length;
  const inactiveCount = rows.filter((r) => r.accountStatus === "suspended").length;
  const filteredRows = rows.filter((r) => {
    const status = r.approved === false ? "pending" : r.accountStatus === "suspended" ? "inactive" : "active";
    return (roleFilter === "all" || r.role === roleFilter) && (statusFilter === "all" || status === statusFilter) && `${r.name} ${r.email} ${r.phone ?? ""}`.toLowerCase().includes(search.toLowerCase());
  });
  return (
    <>
    <header className="op-account-heading">
      <div><p>School access and registration requests</p></div>
      <button type="button" onClick={async () => { const result = await post("admin/registration-invitations", {}, "Admin invitation created"); if (result?.token) setInviteToken(result.token); }}>Create Admin invitation</button>
    </header>
    {inviteToken && <section className="op-panel"><strong>One-time Admin invitation</strong><p>Copy this code and share it with the invited administrator. It expires in 7 days and is shown only once.</p><code className="op-invite-token">{inviteToken}</code><button type="button" onClick={() => setInviteToken("")}>Dismiss</button></section>}
    <div className="op-stats op-account-stats">
      <div className="op-stat"><span>Total accounts</span><b>{rows.length}</b></div>
      <div className="op-stat"><span>Active accounts</span><b>{activeCount}</b></div>
      <div className="op-stat"><span>Inactive accounts</span><b>{inactiveCount}</b></div>
      <div className="op-stat"><span>Awaiting approval</span><b>{pending.length}</b></div>
    </div>
    <div className="os-accounts">
      <section>
        <h3>Registered accounts ({rows.length})</h3>
        {usersQuery.isError && <Warning>{usersQuery.error.message}</Warning>}
        {usersQuery.isPending ? <p role="status">Loading accounts…</p> : <>
          <div className="op-bar op-account-filters"><input aria-label="Search accounts" placeholder="Search name, email or phone" value={search} onChange={(e) => setSearch(e.target.value)} /><select aria-label="Filter accounts by role" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}><option value="all">All roles</option>{["admin", "owner", "parent", "learner", "instructor", "officer"].map((r) => <option key={r} value={r}>{words(r)}</option>)}</select><select aria-label="Filter accounts by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="all">All statuses</option><option value="active">Active</option><option value="pending">Pending</option><option value="inactive">Inactive</option></select></div>
          <div className="op-table-wrap"><table className="op-table"><thead><tr><th>Account Name</th><th>Email</th><th>Role</th><th>Office</th><th>Status</th><th>Created Date</th><th>Actions</th></tr></thead><tbody>
            {filteredRows.map((u) => <tr key={u.id}><td>{u.name}<small>{u.phone || "Phone not recorded"}</small></td><td>{u.email}</td><td>{words(u.role)}</td><td>{u.officeName || "Main school"}</td><td><span className={`op-status ${u.approved === false ? "pending" : u.accountStatus === "suspended" ? "inactive" : "active"}`}>{u.approved === false ? "Pending approval" : u.accountStatus === "suspended" ? "Suspended" : "Active"}</span></td><td>{u.createdAt ? day(u.createdAt.slice(0, 10), true) : "Date unavailable"}</td><td><div className="op-account-actions"><button type="button" onClick={() => setResetId(resetId === u.id ? null : u.id)}>{resetId === u.id ? "Cancel" : "Reset password"}</button><button type="button" className={u.accountStatus === "suspended" ? "" : "op-danger"} disabled={u.approved === false || (u.id === me.id && u.accountStatus !== "suspended")} onClick={async () => { const status = u.accountStatus === "suspended" ? "active" : "suspended"; if(status==="suspended"&&!window.confirm("Suspend access for "+u.name+"? They will lose access until reactivated."))return; if (await post(`admin/users/${u.id}/status`, { status }, status === "active" ? "Account activated" : "Account suspended", "PATCH")) void client.invalidateQueries({ queryKey: ["opusers"] }); }}>{u.accountStatus === "suspended" ? "Reactivate" : "Suspend"}</button></div></td></tr>)}
            {!filteredRows.length && <tr><td colSpan={7}>{rows.length ? "No accounts match these filters." : "No accounts are registered yet."}</td></tr>}
          </tbody></table></div>
          {filteredRows.filter((u) => u.id === resetId).map((u) => <form key={u.id} onSubmit={async (e) => { const d = dataOf(e); if (await post(`users/${u.id}/password`, { password: d.password }, "Password updated")) setResetId(null); }}><label>New password (min 8 chars)<input type="password" name="password" minLength={8} required autoComplete="new-password" /></label><button className="op-hot" type="submit">Save password</button></form>)}
        </>}
      </section>
      <section className="op-panel os-create"><details><summary>Create account</summary>
        <p>
          Give a learner, parent or staff member access to this school.
        </p>
        <form
          onSubmit={async (e) => {
            const form = e.currentTarget;
            const d = dataOf(e);
            const payload: Row = {
              name: d.name,
              email: d.email,
              password: d.password,
              role,
            };
            if (role === "instructor") payload.instructorId = +d.instructorId;
            if (role === "learner" || role === "parent")
              payload.learnerId = +d.learnerId;
            const res = await post(
              "users",
              payload,
              "Account created in database",
            );
            if (res) {
              form.reset();
              void client.invalidateQueries({ queryKey: ["opusers"] });
            }
          }}
        >
            <label>
              Role
              <select value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="officer">Officer</option>
                <option value="instructor">Instructor</option>
                <option value="learner">Learner</option>
                <option value="parent">Parent</option>
                <option value="admin">Admin</option>
                {me.role === "owner" && <option value="owner">Owner</option>}
              </select>
            </label>
          {role === "instructor" &&
            (s.instructors.length ? (
              <label>
                Link to instructor profile
                <select name="instructorId" required>
                  {s.instructors.map((i: Row) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({i.start}–{i.end})
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <Warning>
                No instructor profiles exist yet. Add one under Instructors
                first.
              </Warning>
            ))}
          {(role === "learner" || role === "parent") &&
            (s.learners.length ? (
              <label>
                Link to learner profile
                <select name="learnerId" required>
                  {s.learners.map((l: Row) => (
                    <option key={l.id} value={l.id}>
                      {l.name} · {l.phone}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <Warning>
                No learners exist yet. Add an enquiry or have the learner sign
                up first.
              </Warning>
            ))}
          <label>
            Full name
            <input name="name" required minLength={2} maxLength={80} />
          </label>
          <label>
            Email
            <input type="email" name="email" required autoComplete="off" />
          </label>
          <label>
            Password (min 8 chars)
            <input
              type="password"
              name="password"
              required
              minLength={8}
              autoComplete="new-password"
            />
          </label>
          <button
            className="op-hot"
            type="submit"
            disabled={
              (role === "instructor" && !s.instructors.length) ||
              ((role === "learner" || role === "parent") && !s.learners.length)
            }
          >
            <UserPlus size={18} />
            Create account
          </button>
        </form></details>
      </section>
    </div>
    <section className="op-panel op-registrations">
      <div className="op-bar"><div><div className="op-kicker">Review queue</div><h2>Registration requests ({pending.length})</h2></div><button type="button" onClick={() => void registrationsQuery.refetch()}>Refresh requests</button></div>
      {registrationsQuery.isError && <Warning>{registrationsQuery.error.message}</Warning>}
      {registrationsQuery.isPending ? <p role="status">Loading registration requests…</p> : !pending.length ? <p>No pending registration requests.</p> : pending.map((request) => <article className="op-log" key={request.id}><div className="op-bar"><div><strong>{request.name} · {words(request.role)}</strong><small>{request.email} · {request.phone} · {words(request.status)}</small><small>Submitted {day(request.createdAt.slice(0, 10), true)}</small></div><div className="op-bar"><button type="button" className="op-hot" onClick={async () => { if (await post(`admin/registrations/${request.id}`, { decision: "approve" }, "Registration approved", "PATCH")) { void client.invalidateQueries({ queryKey: ["opregistrations"] }); void client.invalidateQueries({ queryKey: ["opusers"] }); } }}>Approve</button><button type="button" className="op-danger" onClick={async () => { if (await post(`admin/registrations/${request.id}`, { decision: "reject" }, "Registration rejected", "PATCH")) void client.invalidateQueries({ queryKey: ["opregistrations"] }); }}>Reject</button></div></div><details><summary>Review submitted details</summary><dl>{Object.entries(request.details ?? {}).map(([key, value]) => <div key={key}><dt>{words(key)}</dt><dd>{Array.isArray(value) ? value.join(", ") : String(value)}</dd></div>)}</dl></details></article>)}
    </section>
    </>
  );
}
function Log({ audit }: { audit: boolean }) {
  const {s}=useDesk(); const [query,search]=useState("");const rows=s[audit?"audit":"outbox"].filter((r:Row)=>(audit?[r.actor,r.action,r.detail]:[r.to,r.message,r.sendOn]).join(" ").toLowerCase().includes(query.trim().toLowerCase()))
  return (
    <div className="os-logbook">
    <input type="search" aria-label="Filter records" placeholder={audit?"Find a person or action":"Search recipients and messages"} value={query} onChange={e=>search(e.target.value)}/>
      <p>
        {audit
          ? "Recent school activity · "+rows.length+" records"
          : "Demo delivery · Messages are queued locally. No SMS, email or WhatsApp is sent."}
      </p>
      {!rows.length && <p className="op-empty">{query?"No matching records. Clear the search to see all records.":"No entries yet."}</p>}
      {[...rows]
        .sort((a, b) => b.id - a.id)
        .map((r) => (
          <article className="op-log" key={r.id}>
            <small>
              {day(r.date, true)} · {r.time}
              {!audit && r.sendOn && " / Due " + day(r.sendOn, true)}
            </small>
            <strong>{audit ? r.actor + " · " + r.action : r.to}</strong>
            {audit ? <details><summary>View details</summary><p>{r.detail}</p></details> : <p>{r.message}</p>}
          </article>
        ))}
    </div>
  );
}
function AccountSheet() {
  const { me, theme, setTheme, post, close, notify } = useDesk();
  const [perm, setPerm] = useState<NotifPermission>(() =>
    getNotificationPermission(),
  );
  const [soundOn, setSoundOn] = useState<boolean>(() => isSoundEnabled());
  const initials = String(me?.name || "FG")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w: string) => w[0]?.toUpperCase() ?? "")
    .join("");
  const enableDeviceNotifs = async () => {
    unlockNotificationAudio();
    const next = await requestNotificationPermission();
    setPerm(next);
    if (next === "granted") {
      playNotificationSound(false, true);
      notify("Device notifications enabled");
      void showDeviceNotification({
        id: `welcome-${Date.now()}`,
        title: "FirstGear alerts enabled",
        body: "You will get 15-min reminders, score updates, bookings, and emergency alerts.",
        url: "/#/app",
      });
    } else if (next === "denied") {
      notify("Notifications are blocked in browser settings.");
    }
  };
  const toggleSound = () => {
    unlockNotificationAudio();
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) playNotificationSound(false, true);
  };
  const testAlert = () => {
    unlockNotificationAudio();
    playNotificationSound(false, true);
    notify("Test alert · Sound & notifications are ready");
    if (perm === "granted") {
      void showDeviceNotification({
        id: `test-${Date.now()}`,
        title: "FirstGear · Test alert",
        body: "Notifications with sound are working on this device.",
        url: "/#/app",
      });
    }
  };
  return (
    <Sheet
      title="Account & appearance"
      sub={`${words(me?.role ?? "staff")} · FirstGear Pune`}
      onDismiss={close}
    >
      <div className="op-stack">
        <div className="fg-t-profile-head" style={{ alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <span className="fg-t-avatar lg">{initials}</span>
            <div>
              <strong style={{ fontSize: 20, display: "block" }}>{me?.name}</strong>
              <small style={{ margin: 0 }}>{me?.email}</small>
            </div>
          </div>
        </div>

        <div className="fg-t-setting-row">
          <div className="fg-t-setting-left">
            <span className="fg-t-setting-ico">
              {theme === "dark" ? <Moon size={18} /> : <Sun size={18} />}
            </span>
            <div>
              <strong>Appearance</strong>
              <small>
                {theme === "dark" ? "Dark mode" : "Light mode"}
              </small>
            </div>
          </div>
          <div
            className="fg-t-theme-switch"
            role="group"
            aria-label="Theme mode"
          >
            <button
              type="button"
              aria-pressed={theme === "dark"}
              onClick={() => setTheme("dark")}
            >
              <Moon size={13} /> Dark
            </button>
            <button
              type="button"
              aria-pressed={theme === "light"}
              onClick={() => setTheme("light")}
            >
              <Sun size={13} /> Light
            </button>
          </div>
        </div>

        <div className="fg-t-setting-row">
          <div className="fg-t-setting-left">
            <span className="fg-t-setting-ico">
              <Bell size={18} />
            </span>
            <div>
              <strong>Device notifications</strong>
              <small>
                {perm === "granted"
                  ? "Enabled on this device"
                  : perm === "denied"
                    ? "Blocked in browser settings"
                    : perm === "unsupported"
                      ? "Not supported in this browser"
                      : "Reminders, scores & emergency alerts"}
              </small>
            </div>
          </div>
          {perm === "default" ? (
            <button
              type="button"
              className="fg-notif-btn"
              onClick={() => void enableDeviceNotifs()}
            >
              Enable
            </button>
          ) : (
            <span className={`fg-notif-pill fg-notif-pill-${perm}`}>
              {perm === "granted" ? "On" : perm === "denied" ? "Blocked" : "Off"}
            </span>
          )}
        </div>

        <div className="fg-t-setting-row">
          <div className="fg-t-setting-left">
            <span className="fg-t-setting-ico">
              {soundOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </span>
            <div>
              <strong>Alert sound</strong>
              <small>
                {soundOn ? "Chime & urgent siren on" : "Muted on this device"}
              </small>
            </div>
          </div>
          <div
            className="fg-t-theme-switch"
            role="group"
            aria-label="Alert sound"
          >
            <button
              type="button"
              aria-pressed={soundOn}
              onClick={() => {
                if (!soundOn) toggleSound();
              }}
            >
              <Volume2 size={13} /> On
            </button>
            <button
              type="button"
              aria-pressed={!soundOn}
              onClick={() => {
                if (soundOn) toggleSound();
              }}
            >
              <VolumeX size={13} /> Muted
            </button>
          </div>
        </div>

        <button
          type="button"
          className="fg-t-setting-row"
          onClick={testAlert}
        >
          <span className="fg-t-setting-left">
            <span className="fg-t-setting-ico">
              <Bell size={18} />
            </span>
            <span>
              <strong>Test sound &amp; alert</strong>
              <small>Preview chime and notification banner</small>
            </span>
          </span>
          <ArrowRight size={17} style={{ color: "var(--t-subtle)" }} />
        </button>

        <button
          type="button"
          className="fg-t-setting-row"
          onClick={() => {
            close();
            void post("logout");
          }}
        >
          <span className="fg-t-setting-left">
            <span className="fg-t-setting-ico">
              <LogOut size={18} />
            </span>
            <span>
              <strong>Sign out</strong>
              <small>End session on this device</small>
            </span>
          </span>
          <ArrowRight size={17} style={{ color: "var(--t-subtle)" }} />
        </button>
      </div>
    </Sheet>
  );
}
const adminPaths: Record<string, string> = {
  overview: "", reports: "reports", fleet: "fleet", fleetAlerts: "fleet/alerts", fleetRescue: "fleet/rescue", fines: "fleet/fines",
  billing: "finance", invoices: "finance/invoices", payments: "finance/payments", payroll: "finance/payroll", schedule: "schedule",
  enquiries: "enquiries", learners: "learners", licences: "licences", accounts: "accounts",
  instructors: "instructors", outbox: "outbox", audit: "audit",
};
function routeFromLocation() {
  const hash = location.hash.slice(1);
  const route = hash.startsWith("/admin") ? hash.slice(6) :
    location.pathname.startsWith("/admin") ? location.pathname.slice(6) : hash.slice(1);
  const clean = route.replace(/^\/+|\/+$/g, "");
  if (!clean) return "overview";
  if (clean.startsWith("fleet/")) return clean === "fleet/fines" ? "fines" : clean === "fleet/alerts" ? "fleetAlerts" : clean === "fleet/rescue" ? "fleetRescue" : "fleet";
  if (clean.startsWith("finance/")) return clean === "finance/payroll" ? "payroll" : clean === "finance/invoices" ? "invoices" : clean === "finance/payments" ? "payments" : "billing";
  if (clean === "finance") return "billing";
  return clean;
}
function go(r: string, owner = false) {
  location.hash = owner ? "/admin" + (adminPaths[r] ? "/" + adminPaths[r] : "") : "/" + r;
}
export default function Ops() {
  const [route, setRoute] = useState(routeFromLocation()),
    [error, setError] = useState(""),
    [toast, notify] = useState(""),
    [menu, setMenu] = useState(false),
    [busy, setBusy] = useState(false),
    [modal, show] = useState<Row | null>(null),
    [notifPerm, setNotifPerm] = useState<NotifPermission>(() =>
      getNotificationPermission(),
    ),
    [bannerDismissed, setBannerDismissed] = useState<boolean>(() =>
      isPermissionBannerDismissed(),
    ),
    [theme, setThemeState] = useState<"dark" | "light">(() => {
      try {
        return localStorage.getItem("fg-theme") === "dark" ? "dark" : "light";
      } catch {
        return "dark";
      }
    });
  const setTheme = (next: "dark" | "light") => {
    setThemeState(next);
    try {
      localStorage.setItem("fg-theme", next);
    } catch {
      // Ignore storage errors (e.g. private browsing)
    }
  };
  const client = useQueryClient();
  const shared = route.startsWith("share/");
  const auth = useQuery({
    queryKey: ["opauth"],
    queryFn: () => api("session"),
    retry: false,
    enabled: !shared,
    staleTime: 30000,
  });
  const me = auth.data;
  const isPendingApproval = me?.role === "learner" && me?.approved === false;
  const state = useQuery({
    queryKey: ["opstate", me?.id],
    queryFn: () => api("state"),
    enabled: !!me && !shared && !isPendingApproval,
    refetchInterval: 60000,
    retry: false,
  });
  const notifs = useQuery({
    queryKey: ["notifications", me?.id],
    queryFn: () => api("notifications"),
    enabled: !!me && !shared && !isPendingApproval,
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
    retry: false,
  });
  useEffect(() => {
    void registerServiceWorker();
    const syncPerm = (ev?: Event) => {
      const detail = (ev as CustomEvent<NotifPermission> | undefined)?.detail;
      setNotifPerm(detail ?? getNotificationPermission());
    };
    const unlock = () => {
      unlockNotificationAudio();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
    window.addEventListener("fg:notif-perm", syncPerm);
    window.addEventListener("focus", syncPerm);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("fg:notif-perm", syncPerm);
      window.removeEventListener("focus", syncPerm);
    };
  }, []);
  useEffect(() => {
    if (!me?.id || !notifs.data || !Array.isArray(notifs.data.notifications)) {
      return;
    }
    const rows = notifs.data.notifications as Array<{
      id: number;
      message: string;
      urgent?: boolean;
      category?: string;
    }>;
    const initialized = hasSeenStore(me.id);
    if (!initialized) {
      markNotificationIdsSeen(
        me.id,
        rows.map((r) => r.id),
      );
      return;
    }
    if (!rows.length) return;
    const seen = getSeenNotificationIds(me.id);
    const fresh = rows.filter((r) => !seen.has(String(r.id)));
    if (!fresh.length) return;
    markNotificationIdsSeen(
      me.id,
      fresh.map((r) => r.id),
    );
    const ordered = [...fresh].reverse();
    const latest = ordered[ordered.length - 1];
    const hasUrgent = fresh.some((r) => r.urgent);
    notify(latest.message);
    playNotificationSound(hasUrgent);
    if (getNotificationPermission() === "granted") {
      for (const item of ordered.slice(-3)) {
        const title = item.urgent
          ? "FirstGear · Emergency Alert"
          : item.category === "reminder"
            ? "FirstGear · Lesson Reminder"
            : item.category === "score"
              ? "FirstGear · Score Published"
              : item.category === "booking"
                ? "FirstGear · Schedule Update"
                : "FirstGear · Alert";
        void showDeviceNotification({
          id: item.id,
          title,
          body: item.message,
          urgent: Boolean(item.urgent),
          url: "/#/app",
        });
      }
    }
  }, [me?.id, notifs.data]);
  const s = state.data;
  useEffect(() => {
    const err = state.error as (Error & { status?: number }) | null;
    if (err?.status === 401 || err?.message?.startsWith("Please sign in")) {
      client.setQueryData(["opauth"], null);
      show(null);
      go("login");
    }
  }, [state.error, client]);
  const close = () => {
    show(null);
    setError("");
  };
  const open = (kind: string, id?: number, extra?: Row) => {
    setError("");
    show({ kind, id, ...extra });
  };
  useEffect(() => {
    function hash() {
      setRoute(routeFromLocation());
      close();
      setMenu(false);
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", hash);
    return () => window.removeEventListener("hashchange", hash);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => notify(""), 3500);
    return () => clearTimeout(t);
  }, [toast]);
  async function post(path: string, body: Row = {}, success = "", method = "POST") {
    if (busy) return null;
    setError("");
    setBusy(true);
    try {
      const r = path.startsWith("admin/")
        ? await adminApi(path.slice("admin/".length), body, method)
        : await api(path, body);
      if (
        path === "login" ||
        path === "register" ||
        path === "register/admin" ||
        path === "setup" ||
        path === "demo-login" ||
        path === "logout"
      ) {
        close();
        setMenu(false);
        notify("");
        client.removeQueries({ predicate: (q) => q.queryKey[0] !== "opauth" });
        if (path === "register") {
          const { phone, courseId, address } = body;
          client.setQueryData(["registration", r.id], {
            phone,
            courseId,
            address,
          });
          sessionStorage.setItem("fgCourse", String(courseId - 1));
        } else if (path === "logout") {
          sessionStorage.removeItem("fgCourse");
          sessionStorage.removeItem("fgTrial");
        }
        client.setQueryData(["opauth"], path === "logout" ? null : r);
        void client.invalidateQueries({ queryKey: ["public-courses"] });
        go(path === "logout" ? "login" : "app");
      } else if (path.startsWith("register/")) {
        if (success) notify(success);
      } else if (!path.startsWith("practice/start")) {
        await state.refetch();
        void client.invalidateQueries({ queryKey: ["opreport"] });
        void client.invalidateQueries({ queryKey: ["notifications"] });
      }
      if (success) notify(success);
      return r || true;
    } catch (e: any) {
      if (e.status === 409 && me) await state.refetch();
      setError(e.message);
      return null;
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!menu) return;
    const navigation =
      document.querySelector<HTMLButtonElement>(".op-mobile button");
    document
      .querySelector<HTMLAnchorElement>(".op nav a[aria-current]")
      ?.focus();
    function hide() {
      setMenu(false);
      navigation?.focus();
    }
    const wide = matchMedia("(min-width: 1101px)");
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") hide();
    }
    window.addEventListener("keydown", escape);
    wide.addEventListener("change", hide);
    return () => {
      window.removeEventListener("keydown", escape);
      wide.removeEventListener("change", hide);
    };
  }, [menu]);
  const links = nav[me?.role] || {};
  const deniedFleet = me && ["fleet","fleetAlerts","fleetRescue","fines"].includes(route) && !Object.hasOwn(links,route);
  const key = route==="invoices"&&links.billing?"billing":Object.hasOwn(links, route) ? route : Object.keys(links)[0];
  const pages: Record<string, any> = {
    home: Home,
    overview: OwnerOverview,
    schedule: Schedule,
    enquiries: Leads,
    learners: People,
    licences: People,
    instructors: Staff,
    fleet: Garage,
    fleetAlerts: Garage,
    fleetRescue: Garage,
    fines: Fines,
    billing: Money,
    invoices: Money,
    payments: Payments,
    practice: Quiz,
    payroll: Payroll,
    reports: Report,
    outbox: Log,
    accounts: Accounts,
    audit: Log,
  };
  const Page = pages[key],
    Dialog = (
      {
        lesson: Lesson,
        book: Booking,
        lead: Intake,
        person: Person,
        bill: Bill,
        removeVehicle: RemoveVehicleDialog,
        account: AccountSheet,
      } as Record<string, any>
    )[modal?.kind];
  const interior=!!me&&!isPendingApproval&&!shared
  const href=(id:string)=>me?.role==="owner" ? "#/admin"+(adminPaths[id]?"/"+adminPaths[id]:"") : "#/"+id
  const workspace={links,active:key,href}
  return (
    <Desk.Provider
      value={{
        s,
        me,
        toast,
        error,
        open,
        close,
        modal,
        post,
        go: (r) => go(r, me?.role === "owner"),
        busy,
        notify,
        theme,
        setTheme,
      }}
    >
      <div
        data-theme={interior ? theme : !me ? undefined : "dark"}
        data-view={interior ? key : undefined}
        className={
          interior
            ? "op os op-tactile" +
              (me.role === "instructor" ? " op-instructor" : "") +
              (me.role === "learner" || me.role === "parent"
                ? " op-learner"
                : "")
            : "op" + (me ? " op-tactile" : "")
        }
      >
        {shared ? (
          <main className="op-public">
            <Wordmark />
            <Report token={route.slice(6)} />
          </main>
        ) : auth.isFetching && !me ? (
          <CinematicMark inline label="Checking access…" />
        ) : auth.isError ? (
          <main className="op-public">
            <Warning>School service unavailable. Check the local API.</Warning>
            <button onClick={() => void auth.refetch()}>Try again</button>
          </main>
        ) : !me ? (
          <Login
            busy={busy}
            error={error}
            login={(d) => void post("login", d)}
            register={(role, d) => post(`register/${role}`, d)}
            setup={(d) => void post("setup", d)}
            demoLogin={(role) => void post("demo-login", { role })}
          />
        ) : isPendingApproval ? (
          <div className="op-login">
            <section>
              <Wordmark />
              <div>
                <div className="op-kicker">
                  {me.enquiryId ? `Enquiry #${me.enquiryId}` : "Next step"}
                </div>
                <h1>
                  {me.enquiryId
                    ? "Waiting for confirmation."
                    : "Send your enquiry."}
                </h1>
                <p>
                  {me.enquiryId
                    ? `Your enquiry (${me.enquiryStatus || "New"}) is with the owner. Choose Refresh status to check for approval.`
                    : `Welcome, ${me.name}! Your account is ready. Confirm your course and preferred time to send your enquiry.`}
                </p>
                <div className="op-bar" style={{ marginTop: 20 }}>
                  <a
                    className="op-hot"
                    href={me.enquiryId ? "#home" : "#enquiry"}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      minHeight: 44,
                      padding: "9px 18px",
                      borderRadius: 5,
                      background: "var(--tone)",
                      color: "var(--bg)",
                      fontWeight: 600,
                    }}
                  >
                    {me.enquiryId ? "View landing page" : "Go to enquiry form"}{" "}
                    <ArrowRight size={18} />
                  </a>
                  <button
                    type="button"
                    disabled={auth.isFetching}
                    onClick={() => void auth.refetch()}
                  >
                    {auth.isFetching ? "Checking…" : "Refresh status"}
                  </button>
                  <button type="button" onClick={() => void post("logout")}>
                    <LogOut size={16} /> Sign out
                  </button>
                </div>
              </div>
              <a href="#home">← Return to school</a>
            </section>
            <section>
              <div className="op-kicker">Account</div>
              <h2>{me.name}</h2>
              <p>{me.email}</p>
              <p>
                Status:{" "}
                <strong>
                  {me.enquiryId
                    ? `Pending owner approval (${me.enquiryStatus || "New"})`
                    : "Enquiry not sent yet"}
                </strong>
              </p>
            </section>
          </div>
        ) : (
          <>
            <Rail {...workspace} menu={menu} setMenu={setMenu}/>
            <main key={key} className="op-main" inert={menu}>
              {state.isError ? (
                <>
                  <Warning>{state.error.message}</Warning>
                  <button onClick={() => void state.refetch()}>
                    Try again
                  </button>
                </>
              ) : !s ? (
                <div role="status" className="os-loading">Opening school…<i/><i/><i/></div>
              ) : (
                <>
                  <Masthead {...workspace}/>
                  {deniedFleet && <Warning>Fleet access requires an admin or officer account. Your workspace is shown below.</Warning>}
                  {notifPerm === "default" && !bannerDismissed && (
                    <div
                      className="fg-notif-banner"
                      role="dialog"
                      aria-label="Enable notifications and sound"
                    >
                      <div className="fg-notif-banner-body">
                        <span className="fg-notif-banner-ico" aria-hidden="true">
                          <Bell size={20} />
                        </span>
                        <div>
                          <strong>Allow notifications &amp; sound</strong>
                          <small>
                            Get 15-min lesson reminders, score updates, booking alerts &amp; emergency breakdowns right on this device.
                          </small>
                        </div>
                      </div>
                      <div className="fg-notif-banner-actions">
                        <button
                          type="button"
                          className="fg-notif-btn"
                          onClick={() => {
                            unlockNotificationAudio();
                            void requestNotificationPermission().then((next) => {
                              setNotifPerm(next);
                              if (next === "granted") {
                                playNotificationSound(false, true);
                                notify("Live notifications & sound enabled");
                                void showDeviceNotification({
                                  id: `enable-${Date.now()}`,
                                  title: "FirstGear alerts enabled",
                                  body: "You will receive reminders, scores, bookings & emergency alerts here.",
                                  url: "/#/app",
                                });
                              } else if (next === "denied") {
                                notify("Blocked in browser settings. Enable via the site icon next to the address bar.");
                              }
                            });
                          }}
                        >
                          Allow
                        </button>
                        <button
                          type="button"
                          className="fg-notif-dismiss"
                          aria-label="Dismiss notification prompt"
                          onClick={() => {
                            dismissPermissionBanner();
                            setBannerDismissed(true);
                          }}
                        >
                          <X size={16} />
                        </button>
                      </div>
                    </div>
                  )}
                  {error && !modal && <Warning>{error}</Warning>}
                  {me.role === "instructor" ? (
                    <InstructorPortal key={key} view={key} />
                  ) : me.role === "learner" || me.role === "parent" ? (
                    <UserPortal key={key} view={key} />
                  ) : me.role === "officer" &&
                    ["overview", "enquiries", "kyc", "licences"].includes(
                      key,
                    ) ? (
                    <OfficerPortal key={key} view={key} />
                  ) : (
                    <Page
                      key={key}
                      licences={key === "licences"}
                      audit={key === "audit"}
                      focus={key === "fleetAlerts" ? "alerts" : key === "fleetRescue" ? "rescue" : undefined}
                    />
                  )}
                  {Dialog && <Dialog key={modal!.kind + modal!.id} />}
                </>
              )}
            </main>
          </>
        )}
        {toast && !modal && (
          <div
            className={
              "op-toast" +
              (/emergency|breakdown|urgent|incident/i.test(toast)
                ? " op-toast-urgent"
                : "")
            }
            role="status"
          >
            {toast}
          </div>
        )}
      </div>
    </Desk.Provider>
  );
}
