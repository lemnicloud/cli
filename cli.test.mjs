import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./cli.mjs", import.meta.url));

async function cli(origin, args, input) {
  const child = spawn(process.execPath, [script, ...args], {
    env: { ...process.env, ANGELBASE_URL: origin, ANGELBASE_API_KEY: "test-key" },
    stdio: ["pipe", "pipe", "pipe"],
  });
  let stdout = "";
  let stderr = "";
  child.stdout.setEncoding("utf8").on("data", (data) => { stdout += data; });
  child.stderr.setEncoding("utf8").on("data", (data) => { stderr += data; });
  child.stdin.end(input);
  const [status] = await once(child, "close");
  return { status, stdout, stderr };
}

test("abcli generates help and rejects invalid arguments", async () => {
  const origin = "http://127.0.0.1:1";
  const help = await cli(origin, []);
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /Usage: abcli/);
  const commandHelp = await cli(origin, ["help", "request"]);
  assert.equal(commandHelp.status, 0, commandHelp.stderr);
  assert.match(commandHelp.stdout, /Usage: abcli request/);
  const missing = await cli(origin, ["deploy"]);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /missing required argument 'service-id'/);
  const unknown = await cli(origin, ["services", "--unknown"]);
  assert.equal(unknown.status, 1);
  assert.match(unknown.stderr, /unknown option '--unknown'/);
});

test("CLI paginates, forwards JSON and uses the key only on the configured origin", async (t) => {
  const requests = [];
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, "http://localhost");
    let body = "";
    for await (const chunk of request) body += chunk;
    requests.push({ path: url.pathname, method: request.method, auth: request.headers.authorization, body });
    if (url.pathname === "/api/redirect") {
      response.writeHead(307, { Location: "/api/other" }).end();
    } else {
      response.setHeader("Content-Type", "application/json");
      if (url.pathname === "/api/collections/services/records") {
        const page = Number(url.searchParams.get("page"));
        response.end(JSON.stringify({ totalPages: 2, items: [page] }));
      } else if (url.pathname === "/api/denied") {
        response.writeHead(403).end(JSON.stringify({ message: "Access denied." }));
      } else {
        response.end(body);
      }
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${server.address().port}`;
  const id = "abcdefghijklmno";

  const listed = await cli(origin, ["services"]);
  assert.equal(listed.status, 0, listed.stderr);
  assert.deepEqual(JSON.parse(listed.stdout), [1, 2]);
  const deployed = await cli(origin, ["deploy", id, "main"]);
  assert.equal(deployed.status, 0, deployed.stderr);
  assert.deepEqual(JSON.parse(deployed.stdout), { ref: "main" });
  const written = await cli(origin, ["request", "PATCH", "/api/example", "-"], '{"enabled":true}');
  assert.equal(written.status, 0, written.stderr);
  assert.deepEqual(JSON.parse(written.stdout), { enabled: true });
  const denied = await cli(origin, ["request", "GET", "/api/denied"]);
  assert.equal(denied.status, 1);
  assert.match(denied.stderr, /HTTP 403: Access denied/);
  const redirect = await cli(origin, ["request", "GET", "/api/redirect"]);
  assert.equal(redirect.status, 1);
  const absolute = await cli(origin, ["request", "GET", origin + "/api/example"]);
  assert.equal(absolute.status, 1);
  assert.deepEqual(requests.map(({ method, path }) => [method, path]), [
    ["GET", "/api/collections/services/records"],
    ["GET", "/api/collections/services/records"],
    ["POST", `/api/services/${id}/deploy`],
    ["PATCH", "/api/example"],
    ["GET", "/api/denied"],
    ["GET", "/api/redirect"],
  ]);
  assert.ok(requests.every(({ auth }) => auth === "Bearer test-key"));
});
