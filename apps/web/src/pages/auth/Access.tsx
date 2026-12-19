import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, dataOf, rupee, Warning, type Row } from "../../ops/elements";
export function Access() {
  return (
    <section>
      <div className="op-kicker">Learner & parent access</div>
      <h2>Your school account</h2>
      <p>
        New learners can register here. If the school already issued your
        account, sign in with that email.
      </p>
      <p>Parents need their own account linked by the school office.</p>
    </section>
  );
}
export function Register({
  login,
  back,
}: {
  login: (data: Row) => void;
  back: () => void;
}) {
  const courses = useQuery({
    queryKey: ["registrationCourses"],
    queryFn: () => api("auth/courses"),
  });
  const [error, setError] = useState(""),
    [saving, setSaving] = useState(false);
  return (
    <>
      <h1>Register</h1>
      <p>
        Choose a course to enquire about. The school will confirm enrolment
        separately.
      </p>
      <form
        onSubmit={async (e) => {
          const { confirm, ...values } = dataOf(e);
          if (values.password !== confirm)
            return setError("Passwords do not match.");
          setSaving(true);
          setError("");
          try {
            await api("auth/register", {
              ...values,
              courseId: Number(values.courseId),
            });
            back();
            login({ email: values.email.trim(), password: values.password });
          } catch (err) {
            setError((err as Error).message);
            setSaving(false);
          }
        }}
      >
        <label>
          Full name
          <input name="name" required maxLength={80} autoComplete="name" />
        </label>
        <label>
          Phone
          <input
            type="tel"
            name="phone"
            required
            autoComplete="tel"
            maxLength={24}
          />
        </label>
        <label>
          Email
          <input type="email" name="email" required autoComplete="email" />
        </label>
        <label>
          Course
          <select name="courseId" required defaultValue="">
            <option value="" disabled>
              {courses.isLoading ? "Loading courses…" : "Select a course"}
            </option>
            {courses.data?.map((c: Row) => (
              <option key={c.id} value={c.id}>
                {c.name} · {rupee(c.price)}
              </option>
            ))}
          </select>
        </label>
        {courses.isError && (
          <button type="button" onClick={() => void courses.refetch()}>
            Could not load courses. Retry
          </button>
        )}
        <label>
          Password
          <input
            name="password"
            type="password"
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            placeholder="At least 8 characters"
          />
        </label>
        <label>
          Confirm password
          <input
            name="confirm"
            type="password"
            required
            autoComplete="new-password"
          />
        </label>
        {error && <Warning>{error}</Warning>}
        <button className="op-hot" disabled={saving || !courses.data?.length}>
          {saving ? "Creating account…" : "Create account"}
        </button>
        <button type="button" disabled={saving} onClick={back}>
          Back to sign in
        </button>
      </form>
    </>
  );
}
