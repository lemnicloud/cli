# abcli (standalone client)

[![License: BSD-3-Clause](https://img.shields.io/badge/license-BSD--3--Clause-blue.svg)](LICENSE)

A small command-line client for the [angelbase](https://angelbase.ai.id) API, started through a POSIX shell launcher that runs Bun or Node.js.

angelbase is a Heroku/fly.io-style platform that runs services in FreeBSD jails. This client lists the resources an API key can see, requests deployments, and sends arbitrary API requests. It runs anywhere Node.js 22+ or Bun is available.

This repository is the standalone client. The full-featured `abcli` (services, environments, releases, volumes, networks, domains, actions, shells and more) is built from the [`backend`](https://github.com/lemnicloud/backend) repository with `make cli`. Both use the same API keys; use this one when you want a single script you can copy onto a machine without a Go toolchain, and the backend one for day-to-day platform work. See the [user documentation](https://angelbase.ai.id/docs/) for the platform itself.

## Requirements

- [Bun](https://bun.sh/) 1.4.4+ **or** Node.js 22+.
- An angelbase API key for a namespace. The console URL defaults to `https://angelbase.ai.id`.

## Install

```sh
git clone https://github.com/lemnicloud/cli.git
cd cli
bun install        # or: npm install

./abcli --help
```

The `abcli` launcher uses Bun when present and falls back to Node.js. You can also run `bun cli.mjs`, `node cli.mjs`, or install the launcher on your `PATH`. The launcher is a POSIX shell script; on Windows, run `node cli.mjs` directly.

## Authenticate

API keys are created by a namespace owner or admin in the console, under the namespace's **Secrets** page → **API keys**:

| Access level | Can do |
|---|---|
| Read | View resources, logs and usage |
| Read + Write | Also create and change resources, and request deployments |
| Read + Write + Delete | Also delete resources |

Save the key when it is shown; it cannot be retrieved later. Revoke it from the same page when it is no longer needed.

```sh
export ANGELBASE_API_KEY="<your key>"
export ANGELBASE_URL="https://console.example.com"   # only to override the default
```

`ANGELBASE_URL` must be an HTTPS origin, or a local HTTP origin for development. The client never sends the key to any other origin, and it does not follow redirects.

## Commands

```sh
./abcli namespaces                 # the key's namespace
./abcli services                   # every service in that namespace
./abcli deploy SERVICE_ID [ref]    # request a deploy, optionally on a Git ref
./abcli request GET "/api/namespaces/NAMESPACE_ID/latest-deployments"
./abcli request POST "/api/services/SERVICE_ID/deploy" deploy.json
```

- `namespaces` and `services` print JSON records. Use the returned record IDs in other commands.
- `deploy` returns the deployment request. Poll the latest-deployments endpoint, or the console, for progress. Omit `ref` to use the service's configured branch.
- `request` accepts a method, a path starting with `/api/`, and an optional JSON body file. Pass `-` to read the body from stdin. Access follows the key's access level.
- Successful output goes to stdout; errors go to stderr with a non-zero exit code.

Run `./abcli help <command>` for per-command help.

## Environment

| Variable | Required | Meaning |
|---|---|---|
| `ANGELBASE_API_KEY` | yes | Namespace or user API key |
| `ANGELBASE_URL` | no | Console origin; defaults to `https://angelbase.ai.id` |

## Development and tests

```sh
bun test
node --test
```

The tests start a local HTTP server and exercise argument validation, pagination, JSON bodies, redirect handling, authorization headers, and error output. They require no running backend and no credentials.

The client is two files: the POSIX `abcli` launcher and `cli.mjs`. `commander` is the only runtime dependency.

## Layout

| Path | Contents |
|---|---|
| `abcli` | POSIX launcher that picks Bun or Node.js |
| `cli.mjs` | Command definitions, HTTP client, output |
| `cli.test.mjs` | `node:test` suite |
| `package.json` | Package metadata and test script |

## Related repositories

| Repository | Role |
|---|---|
| [`backend`](https://github.com/lemnicloud/backend) | Control plane and the full `abcli` implementation |
| [`frontend`](https://github.com/lemnicloud/frontend) | Console where API keys are created |
| [`user-docs`](https://github.com/lemnicloud/user-docs) | Source of the [user documentation](https://angelbase.ai.id/docs/) |

## Notes

This client deliberately has no login flow, no local config file and no implicit namespace selection. It authenticates with an API key on every request, so it is safe to use in CI. For interactive use, the full `abcli` adds `login`, namespace selection, name resolution and the complete resource command set.

## Releases

This repository has no release workflow and is not published to npm (`package.json` is marked private). Use it from a clone.

## Contributing

Issues and pull requests are welcome. Run `node --test` before opening a pull request, and keep the client dependency-light: `commander` is the only runtime dependency.

## Security

Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md). Do not open a public issue for a suspected vulnerability.

## License

BSD-3-Clause. See [LICENSE](LICENSE).
