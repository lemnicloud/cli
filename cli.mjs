import { readFile } from "node:fs/promises";
import { pipeline } from "node:stream/promises";

const help = `Usage: angelcloud <command>

  namespaces                            Show the key's namespace
  services                              List services in the key's namespace
  deploy <service-id> [ref]               Request a deployment
  request <method> <api-path> [file|-]    Send an API request with optional JSON

Set ANGELCLOUD_API_KEY to a key from Profile → API keys.
Set ANGELCLOUD_URL to override https://angelbase.ai.id.
Use "-" to read a JSON request body from stdin.`;

function apiOrigin() {
  const url = new URL(process.env.ANGELCLOUD_URL ?? "https://angelbase.ai.id");
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    (url.protocol !== "https:" && !(url.protocol === "http:" && local)) ||
    url.username || url.password || url.pathname !== "/" || url.search || url.hash
  ) {
    throw new Error("ANGELCLOUD_URL must be an HTTPS origin or a local HTTP origin.");
  }
  return url;
}

async function request(method, path, body) {
  const origin = apiOrigin();
  const url = new URL(path, origin);
  if (!path.startsWith("/api/") || url.origin !== origin.origin || !url.pathname.startsWith("/api/") || url.hash) {
    throw new Error("Use an API path starting with /api/.");
  }
  const key = process.env.ANGELCLOUD_API_KEY?.trim();
  if (!key) {
    throw new Error("Set ANGELCLOUD_API_KEY to a key from Profile → API keys.");
  }
  const headers = { Authorization: `Bearer ${key}` };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const response = await fetch(url, { method, headers, body, redirect: "manual" });
  if (!response.ok) {
    let message;
    if (response.headers.get("content-type")?.includes("application/json")) {
      const data = await response.json().catch(() => null);
      if (typeof data?.message === "string") message = data.message;
    }
    throw new Error(message ? `HTTP ${response.status}: ${message}` : `HTTP ${response.status}`);
  }
  return response;
}

async function listRecords(collection) {
  const items = [];
  const query = new URLSearchParams({ perPage: "100" });
  for (let page = 1; ; page++) {
    query.set("page", String(page));
    const response = await request("GET", `/api/collections/${collection}/records?${query}`);
    const result = await response.json();
    items.push(...result.items);
    if (page >= result.totalPages) break;
  }
  console.log(JSON.stringify(items, null, 2));
}

function recordID(value) {
  if (!/^[a-z0-9]{15}$/.test(value)) {
    throw new Error("Use the record ID returned by the API.");
  }
  return value;
}

async function readJSON(file) {
  let text;
  if (file === "-") {
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    text = Buffer.concat(chunks).toString("utf8");
  } else {
    text = await readFile(file, "utf8");
  }
  try {
    JSON.parse(text);
  } catch {
    throw new Error("The request body must be valid JSON.");
  }
  return text;
}

async function run([command, ...args]) {
  if (!command || command === "--help" || command === "-h" || command === "help") {
    console.log(help);
    return;
  }
  if (command === "namespaces" && args.length === 0) {
    return listRecords("namespaces");
  }
  if (command === "services" && args.length === 0) {
    return listRecords("services");
  }
  let response;
  if (command === "deploy" && args.length >= 1 && args.length <= 2) {
    const [id, ref] = args;
    response = await request("POST", `/api/services/${recordID(id)}/deploy`, JSON.stringify({ ref }));
  } else if (command === "request" && args.length >= 2 && args.length <= 3) {
    const [verb, path, file] = args;
    const method = verb.toUpperCase();
    if (!["GET", "POST", "PUT", "PATCH", "DELETE"].includes(method) || (method === "GET" && file)) {
      throw new Error("Use GET, POST, PUT, PATCH or DELETE. A body requires a write method.");
    }
    response = await request(method, path, file ? await readJSON(file) : undefined);
  } else {
    throw new Error("Invalid command or arguments. Run angelcloud --help for usage.");
  }
  if (response.body) await pipeline(response.body, process.stdout);
}

try {
  await run(process.argv.slice(2));
} catch (error) {
  console.error(`angelcloud: ${error.message}`);
  process.exitCode = 1;
}
