import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { strict as assert } from "node:assert";

// Provision regular logins in isolated tests to retain separate role coverage.
export async function testLogin(
  api: FastifyInstance,
  role: "admin" | "parent",
  password: string = randomUUID(),
) {
  const owner = await api.inject({
    method: "POST",
    url: "/api/v1/demo-login",
    payload: { role: "owner" },
  });
  assert.equal(owner.statusCode, 200);
  const credentials = {
    email: role + "@example.test",
    password,
  };
  const created = await api.inject({
    method: "POST",
    url: "/api/v1/users",
    headers: { cookie: "fg=" + owner.cookies[0].value },
    payload: {
      ...credentials,
      name: "Test " + role,
      role,
      learnerId: role === "parent" ? 1 : undefined,
    },
  });
  assert.equal(created.statusCode, 200, created.body);
  const login = await api.inject({
    method: "POST",
    url: "/api/v1/login",
    payload: credentials,
  });
  assert.equal(login.statusCode, 200);
  return "fg=" + login.cookies[0].value;
}

export const pngFixture =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
