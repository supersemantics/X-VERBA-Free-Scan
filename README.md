<p align="center">
  <img src="https://raw.githubusercontent.com/supersemantics/X-VERBA-Free-Scan/main/web/public/apple-touch-icon.png" alt="Super Semantics" width="96"/>
</p>

# X-VERBA Free Scan

**What can your AI agent do before anyone checks?**

Paste a public GitHub link at **[scan.supersemantics.org](https://scan.supersemantics.org)**. Free Scan reads the code and shows you what your agent can do, which checks we recognise, and how to add your first one. No account needed.

This repository is the website. It runs `x-verba scan` from the [X-VERBA CLI](https://github.com/supersemantics/X-verba-CLI) and shows that report, so you get the same result in both places.

## What you see

| Tab | What it answers |
|---|---|
| **Overview** | How many actions can the agent take, and how many look like they change something? |
| **What we found** | Which actions, where in the code, and what is in front of each one? |
| **How to fix it** | What does your team need to decide, and what does a first check look like in your framework? |
| **See VSL work** | What happens to a wrong refund with and without a check? |

You can download the report as Markdown, JSON, YAML or TOML. You see the whole file first, and it's plain text.

The scan can miss things, and it often misses home-made approval steps. So when it doesn't recognise a check, it asks "What stops this if the AI is wrong?" instead of saying there isn't one.

## What you can scan

**Public GitHub repositories only.** For private code, use the [X-VERBA CLI](https://github.com/supersemantics/X-verba-CLI) on your own computer.

You don't need VSL to run a scan. Adding checks is a separate step: each link in the last column opens the setup guide for that framework. VSL already works with the ones marked "Not yet"; it's only the scan that can't read them.

| Framework | Free Scan | Add checks with |
|---|---|---|
| LangGraph | Python, TypeScript | [Python](https://github.com/supersemantics/VSL-Langgraph), [TypeScript](https://github.com/supersemantics/VSL-Langgraphjs) |
| LangChain | Python, TypeScript | [Python](https://github.com/supersemantics/VSL-LangChain), [TypeScript](https://github.com/supersemantics/VSL-LangChainjs) |
| OpenAI Agents SDK | Python | [Python](https://github.com/supersemantics/vsl-openai-agents) |
| CrewAI | Python | [Python](https://github.com/supersemantics/vsl-crewai) |
| Google ADK | Python | [Python](https://github.com/supersemantics/vsl-google-adk) |
| Microsoft Agent Framework | Not yet | [Python](https://github.com/supersemantics/VSL-Microsoft-agent-framework), [.NET](https://github.com/supersemantics/VSL-Microsoft-agent-framework.NET) |
| Microsoft Agent Governance Toolkit | Not yet | [Python](https://github.com/supersemantics/VSL-agent-governance-toolkit) |
| AWS Strands | Not yet | [Python](https://github.com/supersemantics/vsl-strands), [TypeScript](https://github.com/supersemantics/vsl-strandsjs) |
| AWS Bedrock AgentCore | Not yet | [Python](https://github.com/supersemantics/vsl-agentcore), [TypeScript](https://github.com/supersemantics/vsl-agentcorejs) |
| ROS 2 (robots) | Not yet | [Python](https://github.com/supersemantics/VSL-ROS2) |

TypeScript includes JavaScript. Other languages and notebooks are counted in the report, not read.

These links work:

| You paste | Free Scan reads |
|---|---|
| `org/repo` or `https://github.com/org/repo` | The default branch |
| `…/tree/<branch or tag>` | That branch or tag |
| `…/tree/<branch>/<folder>` | Only that folder |
| `…/blob/<branch>/<file>` | The branch the file is on |

## What happens to your code

We make a temporary copy, read it and delete it. We never run it. Reports are kept in memory only: the oldest go first, and all of them go when the site restarts. Until then, anyone with a report's link can open it.

## Help us make it better

- **Test it on your agent.** If we missed an action or a check, [tell us](https://github.com/supersemantics/X-verba-CLI/issues/new). It's the most useful thing you can send.
- **Improve the website** here, or **teach the scanner** a new framework in the [X-VERBA CLI](https://github.com/supersemantics/X-verba-CLI).
- **Build with us.** [VSL-Core](https://github.com/supersemantics/VSL-Core) and its adapters are open source too: [github.com/supersemantics](https://github.com/supersemantics).

Questions? [hello@supersemantics.org](mailto:hello@supersemantics.org)

---

## Run it on your computer

You need Node.js 22, Python 3.10 or later, and git.

```bash
pip install "x-verba>=0.11.4"

# Terminal 1: the API, on http://localhost:3001
cd api
npm install
npm run dev

# Terminal 2: the website, on http://localhost:5174
cd web
npm install
npm run dev
```

If the API can't find `x-verba`, set `X_VERBA_BIN` to its full path.

To run both as one, as the live site does, build the website first. The API then serves it on port 3001:

```bash
npm --prefix web run build
npm --prefix api run build
npm --prefix api start
```

Run the API tests with `npm test` in `api/`. They need git and `x-verba`, but no network.

### How it fits together

| Part | What it does |
|---|---|
| [`api/`](./api) | Copies the repository, runs `x-verba scan` on it, and returns the report |
| [`web/`](./web) | Shows the report |
| [`api/scripts/refresh-featured.mjs`](./api/scripts/refresh-featured.mjs) | Scans the example projects again. Read its notes before adding one |

| Address | What it returns |
|---|---|
| `POST /api/scan` with `{"repo_url": "…"}` | Scans and returns the report |
| `GET /api/scan/<id>` | A report from earlier |
| `GET /api/report/<id>?format=md` | The report as a file: `md`, `json`, `yaml` or `toml` |
| `GET /api/health` | The website and x-verba versions |

### Put it online

The [`Dockerfile`](./Dockerfile) builds everything into one image, and `railway.toml` sets it up for Railway. The x-verba version is fixed in the Dockerfile (`XVERBA_VERSION`), so a new release never changes the live results by itself.

| Setting | Default | What it does |
|---|---|---|
| `SCAN_RATE_MAX`, `SCAN_RATE_WINDOW_MS` | 1, 60000 | Scans each visitor can start in a minute |
| `SCAN_DAILY_MAX` | 30 | Scans each visitor can start in 24 hours |
| `SCAN_SITE_HOURLY_MAX` | 120 | Scans all visitors together can start in an hour |
| `SCAN_MAX_CONCURRENT`, `SCAN_MAX_QUEUED` | 2, 6 | Scans running at once, and how many can wait |
| `SCAN_MAX_DOWNLOAD_MB`, `SCAN_MAX_UNPACKED_MB` | 300, 1024 | The largest project it will download, and the largest it will unpack |
| `MAX_STORED_SCANS` | 500 | Reports kept in memory |
| `TRUST_PROXY` | 1 | Proxies in front of the app, so each visitor is counted correctly |
| `CLIENT_IP_HEADER` | `x-real-ip` on Railway, otherwise none | A header your proxy always sets to the visitor's address. Used instead of `TRUST_PROXY` |
| `X_VERBA_BIN` | `x-verba` | Where the scanner is |
| `GIT_USE_LOCAL_CREDENTIALS` | off | On your own computer only: `1` lets git use your stored GitHub login, so you can scan your private repositories. Never turn it on for a shared site |

There is no login. A visitor is an internet address, so people who share a connection share its limits, and closing the browser doesn't reset them. The server keeps a scrambled form of each address in memory for up to a day, and never writes it to disk. If a visitor leaves during a scan, the scan stops. If we already have a report for the same version of a project, made by the same scanner, that report is used again. Other websites can't call the API from a visitor's browser.

## License

Apache License 2.0. See [LICENSE](./LICENSE) and [NOTICE](./NOTICE).
