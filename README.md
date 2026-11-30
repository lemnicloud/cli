# abcli

Install dependencies with `bun install` or `npm install`.

Run `./abcli` from this checkout on macOS, Linux, or FreeBSD. The launcher
uses Bun when available and falls back to Node.js 22 or newer. You can also run
`bun cli.mjs` or `node cli.mjs` directly, including on Windows.

## Authenticate

In the Angelbase console, a namespace owner or admin opens the namespace's
**Secrets** page and adds a key under **API keys**. Choose **Read** for
inspection, **Read + Write** to also change resources and request deployments,
or **Read + Write + Delete** to also delete resources. Save the key when it
appears and set `ANGELBASE_API_KEY` in your shell or CI secret environment.
Revoke the key from the same page when you no longer need it.

The CLI defaults to `https://angelbase.ai.id`. Set `ANGELBASE_URL` for another
HTTPS origin or a local HTTP test server.

## Commands

Use `./abcli --help` for the command list and `./abcli help deploy` for help
with a specific command.

```sh
./abcli namespaces
./abcli services
./abcli deploy SERVICE_ID main
./abcli request GET "/api/namespaces/NAMESPACE_ID/latest-deployments"
./abcli request POST "/api/services/SERVICE_ID/deploy" deploy.json
```

`namespaces` shows the key's namespace. `services` fetches every page of its
services. Use the returned record IDs in other commands. Omit the ref to use
the service default. A deploy result describes the deployment request. Check
the latest-deployments API for progress.

The generic `request` command accepts an API path and an optional JSON file.
Pass `-` to read the JSON from stdin. Its access follows the key's access level.
Successful output goes to stdout. Errors go to stderr with a nonzero exit code.

## Tests

```sh
bun test
node --test
```
