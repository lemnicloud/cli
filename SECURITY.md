# Security policy

## Reporting a vulnerability

Report vulnerabilities privately through GitHub's private vulnerability reporting: open the [Security tab](https://github.com/lemnicloud/cli/security) of this repository and choose **Report a vulnerability**. Do not open a public issue, pull request or discussion for a suspected vulnerability.

Include the affected version or commit, what the issue allows, and steps to reproduce it if you can.

We will acknowledge the report and keep you informed while we work on a fix. Please give us reasonable time to release a fix before disclosing the issue publicly. There is no bug bounty program.

## Scope

This policy covers the code in this repository: the `abcli` launcher and `cli.mjs`, for example a way to make the client send an API key to an origin other than `ANGELBASE_URL`.

Report vulnerabilities in the angelbase API or the full `abcli` to the [backend](https://github.com/lemnicloud/backend) repository, and vulnerabilities in a dependency such as Commander to that project.
