import { readFile } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { Command, InvalidArgumentError } from "commander";

const program = new Command()
  .name("abcli")
  .description("Manage angelbase services from the command line.")
  .addHelpCommand(true)
  .addHelpText("after", `
Set ANGELBASE_API_KEY to an API key from a namespace's Secrets page.
Set ANGELBASE_URL to override https://angelbase.ai.id.`)
  .action(() => program.outputHelp());

function apiOrigin() {
  const url = new URL(process.env.ANGELBASE_URL ?? "https://angelbase.ai.id");
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    (url.protocol !== "https:" && !(url.protocol === "http:" && local)) ||
    url.username || url.password || url.pathname !== "/" || url.search || url.hash
  ) {
    throw new Error("ANGELBASE_URL must be an HTTPS origin or a local HTTP origin.");
  }
  return url;
}

async function request(method, path, body) {
  const origin = apiOrigin();
  const url = new URL(path, origin);
  if (!path.startsWith("/api/") || url.origin !== origin.origin || !url.pathname.startsWith("/api/") || url.hash) {
    throw new Error("Use an API path starting with /api/.");
  }
  const key = process.env.ANGELBASE_API_KEY?.trim();
  if (!key) {
    throw new Error("Set ANGELBASE_API_KEY to an API key from a namespace's Secrets page.");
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
    throw new InvalidArgumentError("Use the record ID returned by the API.");
  }
  return value;
}

function requestMethod(value) {
  const method = value.toUpperCase();
  if (!["GET", "POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    throw new InvalidArgumentError("Use GET, POST, PUT, PATCH or DELETE.");
  }
  return method;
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

async function writeResponse(response) {
  if (response.body) await pipeline(response.body, process.stdout);
}

program.command("namespaces")
  .description("Show the key's namespace")
  .action(() => listRecords("namespaces"));

program.command("services")
  .description("List services in the key's namespace")
  .action(() => listRecords("services"));

program.command("deploy")
  .description("Request a deployment")
  .argument("<service-id>", "service record ID", recordID)
  .argument("[ref]", "Git ref (defaults to the service ref)")
  .action(async (id, ref) => {
    const response = await request("POST", `/api/services/${id}/deploy`, JSON.stringify({ ref }));
    await writeResponse(response);
  });

program.command("request")
  .description("Send an API request")
  .argument("<method>", "HTTP request method", requestMethod)
  .argument("<api-path>", "path starting with /api/")
  .argument("[file]", 'JSON request body file, or "-" for stdin')
  .action(async (method, path, file) => {
    if (method === "GET" && file) {
      throw new Error("A body requires a write method.");
    }
    const response = await request(method, path, file ? await readJSON(file) : undefined);
    await writeResponse(response);
  });

try {
  await program.parseAsync();
} catch (error) {
  console.error(`abcli: ${error.message}`);
  process.exitCode = 1;
}
