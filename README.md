# X-VERBA Free Scan

X-Verba is the first static governance analyser — a tool that finds structural risk in code the way linters find bugs.

Static governance analysis is the discipline of detecting structural governance gaps in code — the boundaries, checks, and rules that determine what a system is allowed to do and what it must never do.

**This repo is the Free Scan web app** — the browser-based experience behind [supersemantics.org](https://www.supersemantics.org/) that runs a scan and shows you the results without touching a terminal. The scan engine itself is the [X-verba-CLI](https://github.com/supersemantics/X-verba-CLI) — this app is a thin Express + React wrapper around it, not a separate reimplementation. Works on any public repo. No account required. Built by Super Semantics.

---

## Run the Free Scan web tool locally

A small Express API (in [`api/`](./api)) shells out to the real `x-verba` CLI to scan a cloned repo, and a React/Vite frontend (in [`web/`](./web)) renders the results. Runs entirely on your machine — no account or API key required.

**Requirements:** Node.js 18+, Python 3.9+, and `git` on your `PATH`.

```bash
# 1. Install the scan engine (the API shells out to this)
pip install x-verba

# 2. Start the API (from the api/ folder)
cd api
npm install
npm run dev        # → http://localhost:3001

# 3. In a second terminal, start the web app (from the web/ folder)
cd web
npm install
npm run dev         # → http://localhost:5174
```

Open [http://localhost:5174](http://localhost:5174) — the frontend proxies `/api` requests to the API server automatically (see [`web/vite.config.ts`](./web/vite.config.ts)). Paste a GitHub URL or pick one of the pre-scanned example repos to see a live Gamma (Γ) score and governance report.

The pre-scanned examples are stored in `api/data/featured-scans.json`. To refresh them after an engine upgrade, start the API (ideally the Docker image, which matches the hosted site) and run `node api/scripts/refresh-featured.mjs http://localhost:3001`.

How to read a report: the **Governance Score** is the share of consequential decision points (model calls, agent tools, and code that changes data, files or outside systems) that have a checkpoint in front of them. It is reported twice. **Provisional Γ** counts every checkpoint the scan can see, guards it infers from the code included; **Structural Γ** counts declared VSL gates only, and shows "n/a" for code that declares none. 0.9 or more counts as well governed, and below 0.5 as significant gaps. A repo with nothing to score shows "n/a", not 0.00. **Not governed** lists the decision points without a check. **Recommended fixes** are specific gaps the engine can explain with a suggested change; they're a separate check, so a repo can have ungoverned decision points and no recommended fixes.

Paste a GitHub link in any of the shapes GitHub gives you:

| You paste | Free Scan scans |
|---|---|
| `org/repo`, `github.com/org/repo`, `https://github.com/org/repo(.git)`, `git@github.com:org/repo.git` | the default branch |
| a link with `?tab=…`, `#readme`, or ending in `/pulls`, `/issues` | the default branch |
| `…/tree/<branch>` (branch names with `/` work) or `…/tree/<tag>` | that branch or tag |
| `…/tree/<branch>/<folder>` | just that folder, with links pointing into it |
| `…/blob/<branch>/<file>` | the file's branch |

Free Scan reads public repositories only, unless you run it on your own machine with `GIT_USE_LOCAL_CREDENTIALS=1`: git can then use the GitHub login it already has stored, so private repos you can access scan too. Never set it on a shared or public deployment. A private or missing repository, an unknown branch or a missing folder each gets a plain message instead of raw `git` output. With x-verba 0.7.0 or later, the report also shows how many of the agent's actions (tools it can call, model calls) are governed, and any VSL gates recognised; with 0.8.0 or later, VSL gates in Python, TypeScript and C#, and whether the code records gate decisions and actions. Every report and contract records the x-verba version that produced it.

Run the API's tests with `npm test` in `api/`.

If `x-verba` isn't on your `PATH` (e.g. installed into a virtualenv), point the API at it explicitly:

```bash
X_VERBA_BIN="/path/to/venv/bin/x-verba" npm run dev
```

**Building for production:**

```bash
cd api && npm run build && npm start    # compiles to dist/, runs on PORT (default 3001)
cd web && npm run build                 # outputs static assets to web/dist/
```

### Deploying the scan app to Railway

The root [`Dockerfile`](./Dockerfile) builds the API and UI together, installs
the `x-verba` CLI in an isolated Python environment, and serves the app and API
at the service root. Create a Railway service from this repository with the
repository root as its root directory; Railway will use `railway.toml` and the
Dockerfile. The health check is available at `/api/health`, and reports the app
version and the x-verba engine version.

The engine version is pinned in the Dockerfile (`ARG XVERBA_VERSION`), so a new
x-verba release never changes live results on its own. To upgrade, bump it, test
locally, and record it in [CHANGELOG.md](./CHANGELOG.md).

Settings for a public deployment (all optional):

| Variable | Default | What it does |
|---|---|---|
| `SCAN_RATE_MAX` / `SCAN_RATE_WINDOW_MS` | 8 / 600000 | scans each visitor can start per window (10 min) |
| `SCAN_MAX_CONCURRENT` / `SCAN_MAX_QUEUED` | 2 / 6 | scans running at once across the site, and how many wait behind them; beyond that, visitors are asked to retry |
| `MAX_STORED_SCANS` | 500 | results kept in memory for shareable `/results/<id>` links; the oldest go first, and all are cleared on redeploy |
| `TRUST_PROXY` | 1 | proxy hops in front of the app, so each visitor's IP is read correctly |
| `X_VERBA_BIN` | `x-verba` | path to the engine |
| `SCAN_TIMEOUT_MS` | 150000 | how long the engine may run on one repo; raise it locally to refresh the featured scans on a slower machine |
| `GIT_USE_LOCAL_CREDENTIALS` | off | local use only: `1` lets git use this machine's stored GitHub login, for private repos. Never on a public deployment |

Each visitor runs one scan at a time.

The frontend can use its own subdomain, such as `https://scan.supersemantics.org`,
without taking over the main website. Railway custom domains route a hostname
to a service, not a URL path; serving this app at `supersemantics.org/scan`
while keeping an existing website at the root requires a separate reverse
proxy.

---

## Using the CLI directly

Everything above wraps the CLI for a no-terminal experience, but the CLI stands alone too — same engine, run against your own machine instead of a cloned repo, with no need to run the web app at all.

```bash
pip install x-verba        # Python
npm install -g x-verba     # Node.js
```

```bash
x-verba scan ./my-repo
```

```
✓ Reading code structure...
✓ Detecting AI integrations (AST)...
✓ Mapping failure patterns...
✓ Analysing governance gaps...
✓ Computing Gamma score...

→ Output: .verba/governance.yaml
→ Critical findings: 3
→ High findings: 2
→ Provisional Gamma (Γ): 0.00 / 1.0  ← no governed decision points detected
→ Structural Gamma (Γ): not available (no declared VSL gates)
→ Next step: open .verba/governance.yaml and complete the policy fields
```

The CLI's own source lives in [github.com/supersemantics/X-verba-CLI](https://github.com/supersemantics/X-verba-CLI) — the sections below document its behaviour, but for the code itself, that's the canonical repo.

---

## Features at a glance

- Scans Python (AST-based), TypeScript/JavaScript, C#, Go and Rust repos for governance gaps
- Recognises VSL gates in Python, TypeScript and C#
- Covers a complete taxonomy of structural failure patterns
- Plain-English explanation and real-world example for every finding
- Recommends what to fix and how to fix it for each gap
- Flags wrong fixes — responses that make things worse
- Generates governance contracts in YAML, JSON, and Markdown
- Computes a transparent Gamma score (Γ): Provisional (every checkpoint) and Structural (declared VSL gates only)
- CI/CD integration with exit codes (`x-verba qa --strict`)
- Forensics mode for post-mortem decomposition
- Governed prompt generation for AI coding tools

---

## The lifecycle

```
Codebase ──► x-verba scan ──► Governance Contract ──► verba compile ──► Runtime Enforcement
                                      ▲                                          │
                                 x-verba qa                               VERBA Ledger
                                (every commit)                          (continuous audit)
```

X-Verba is the entry point. It generates the governance contract that the rest of the VERBA stack enforces and records.

---

## Why this matters now

**AI agents write and run code autonomously.** When Copilot, Cursor, or Claude generates your integration code, that code arrives with no governance contract. Nobody asked what it must never do. Nobody defined where it must stop. Nobody specified who must approve its irreversible actions. X-Verba is the first tool that asks those questions automatically — on any code, including every line an AI assistant ever wrote.

**Autonomous pipelines execute irreversible actions.** Payments. Database writes. Notifications. Deployments. These cannot be undone. In 2012, Knight Capital lost $440 million in 45 minutes because a legacy algorithm was reactivated with no eligibility check. One missing governance boundary. One file. X-Verba finds those boundaries before they find you.

**Regulatory pressure is arriving.** The EU AI Act, ISO 42001, NIST AI RMF, and sector-specific frameworks are moving toward computable governance evidence — proof that governance was applied, not just claimed. X-Verba generates the artifacts that form the foundation of that evidence chain.

**Systems are too complex to audit manually.** Microservices, multi-agent pipelines, chained AI calls, distributed state — no human can audit these by reading the code. X-Verba reads it and surfaces what matters.

---

## How it works

**Step 1 — Read the code structure.** Not the semantics — the structure. Where do external inputs enter? Where do AI calls happen? Where do irreversible actions get triggered? Where does data flow from user input to consequential output?

**Step 2 — Identify decision points.** Every location where the system is about to commit — call an AI, write a database, send a notification, trigger an external system. These are the moments governance must fire.

```
AI model output  →  user-facing response
AI model output  →  irreversible action
External input   →  database write
Deployment flag  →  algorithm activation
API call         →  financial transaction
User input       →  AI prompt (unsanitised)
Chained AI call  →  next AI call (no validation)
```

**Step 3 — Classify the structural risk.** Every detected pattern is mapped to a structured failure pattern — a candidate risk category with a plain-English description, observable signatures, and a specific fix recommendation.

**Step 4 — Generate a governance contract.** A YAML or JSON file pre-filled from the scan. Every field explained in plain English. Policy fields left blank — only you know what your system must and must never do.

---

## The Gamma score (Γ)

```
Γ = Governed Decision Points / Total Discoverable Decision Points
```

- **Γ = 1.0** — every decision point has a governance check
- **Γ < 1.0** — ungoverned decision points exist
- **Γ = 0.0** — no governance structure detected anywhere

Default sufficiency threshold: **Γ ≥ 0.9** — `x-verba qa --strict` fails a build if Γ drops below this.

**Important:** This is a structural proxy from static analysis. It measures whether governance mechanisms are present in code structure. It is not a runtime measurement and not a compliance guarantee. Runtime Gamma requires the VERBA Runtime deployed alongside your system.

**Real-world results:** Scans of AutoGPT (177k stars), LangChain (112k stars), BabyAGI, CrewAI, AutoGen, LlamaIndex, Semantic Kernel, OpenAI Cookbook, and Khoj all produced Γ = 0.0. Not because these are poorly built. Because governance at the code level is not yet a standard practice anywhere in the AI agent ecosystem.

---

## Key concepts

**Decision point** — any location where the system is about to commit to a consequential action: an AI call, a database write, a payment, a notification, a deployment trigger. These are the moments governance must fire. X-Verba detects them automatically.

**Eligibility check** — the validation that must pass immediately before a decision point executes. The last moment the system can be stopped before it commits. If no check is present, X-Verba flags a gap.

**Policy rule** — a condition that must always hold, across every input and every state. Cannot be bypassed. If violated, the system stops and surfaces an error. X-Verba detects informal checks in your code and asks you to formalise them.

**Human approval gate** — a point where automation must pause and a named human must explicitly approve before the system continues. Automation cannot perform this step. X-Verba flags when irreversible actions can commit without one.

**Stop condition** — a state from which no automated exit is permitted. The system halts. A human must act to continue. X-Verba flags when your system has no defined stop conditions for high-consequence outcomes.

**Governance contract** — the YAML or JSON file X-Verba generates. It defines what your system is allowed to do, what it must never do, who must approve what, and what happens when something goes wrong. The contract is the source of truth. Everything else enforces it.

**Gamma (Γ)** — the governance sufficiency score. Formally: the ratio of governed decision points to total discoverable decision points. A structural proxy for how well your system's behaviour is bounded. Γ = 0.0 means no governance structure exists anywhere in the codebase.

---

## What the scan produces

For every gap found, the governance contract includes:

- **Location** — exact file and line number
- **What is missing** — plain-English description of the absent check
- **What happens without a fix** — the specific failure mode and its consequence
- **How to fix it** — a code block you can copy directly into your codebase
- **Conditions that must be true** — the eligibility rules to add before the decision point fires
- **What happens on block** — error type, logging requirement, and what not to do

---

## A real example — what X-Verba would have found

On 1 August 2012, Knight Capital Group lost $440 million in 45 minutes. A legacy algorithm was accidentally reactivated by a deployment flag. No eligibility check prevented its reactivation. No boundary stopped it from executing live trades.

X-Verba forensics on that codebase would have produced one finding:

```yaml
FINDING-001:
  location: order_routing/power_peg.py
  severity: critical

  what_is_missing: >
    An irreversible action (trade execution) is triggered here
    with no eligibility check. Once this executes, it cannot
    be undone.

  what_to_add: >
    A condition confirming all prior system deactivations are
    complete before any new activation proceeds.

  what_happens_without_it: >
    This executes automatically whenever the deployment flag is
    set. No human approval. No record. No way to stop it.

  policy: ~    # one question: what must be confirmed before activation?
```

One finding. One blank policy field. One question that needed an answer before deployment. That question, asked on 31 July 2012, would have cost nothing to answer. The cost of not asking it was $440 million in 45 minutes.

---

## Five modes

### `x-verba scan`
Scan any repo and generate a governance contract.

```bash
x-verba scan ./my-repo
x-verba scan ./my-repo --format json
x-verba scan ./my-repo --identity-key my-system-v1.0
```

Produces `.verba/governance.yaml` — every detected decision point, structural risk pattern, governance gap, Gamma score, and plain-English explanation — pre-filled from the scan with policy fields for you to complete.

---

### `x-verba qa`
Governance regression testing — designed for CI/CD.

```bash
x-verba qa . --schema .verba/governance.yaml
x-verba qa . --schema .verba/governance.yaml --strict
```

Returns exit code 1 if critical governance regressions are found. `--strict` fails the build if Γ drops by more than the configured threshold since the last approved scan.

**GitHub Actions:**
```yaml
- name: Governance check
  run: x-verba qa . --schema .verba/governance.yaml --strict
```

**GitLab CI:**
```yaml
governance:
  script: x-verba qa . --schema .verba/governance.yaml --strict
  allow_failure: false
```

---

### `x-verba forensics`
Reverse engineer failures from code or runtime traces.

```bash
x-verba forensics ./legacy-repo
x-verba forensics ./repo --identity-key my-system-v1.0
```

Maps code patterns to structural risk categories and produces a governance diagnostic. v0.3 adds log and trace ingestion — OpenTelemetry traces or JSON logs mapped to failure patterns, pointing to the exact governance contract line that was insufficient when the failure occurred.

---

### `x-verba prompt`
Generate a governance-informed prompt for AI coding tools.

```bash
x-verba prompt -d "patient triage API using GPT-4" --domain healthcare
x-verba prompt --from-repo ./partial-codebase --domain finance
```

Embeds governance requirements directly into the code generation request. Feed the output to Claude, Copilot, or Cursor. The generated code will have governance structure from the first line.

Maintains uniformity across the full lifecycle — what was fed, what was received, what was tested, what was released. The same governance vocabulary runs through all four. Forensics can trace back to the first prompt.

---

### `x-verba compile`
Compile an approved contract into an executable bundle.

```bash
x-verba compile .verba/governance.yaml
x-verba compile .verba/governance.yaml --validate-only
```

Validates completeness, checks for logical inconsistencies, compiles into a machine-executable bundle for the VERBA Runtime.

---

## Where artifacts live

```
my-repo/
  .verba/
    governance.yaml    ← fill this in — the governance contract
    governance.json    ← machine-readable version
    bundle.vsl         ← compiled bundle (after x-verba compile)
```

---

## Honest status

**Working today (v0.1):**
Scans Python repos using AST-based detection and JavaScript repos using pattern-based detection. Detects AI API calls, ungated irreversible actions, missing eligibility checks, informal policy rules, and pipeline-level governance risks. Outputs YAML, JSON, and Markdown. Computes Structural Gamma score.

**Known limitations:**
JavaScript scanner uses pattern matching and will miss some custom wrappers. Python AST scanner will miss dynamically constructed calls. Gamma score is a structural proxy, not runtime Gamma. v0.2 addresses language coverage and detection depth.

**In active development (v0.2):**
Full taint analysis across all languages. Complete runtime detection. QA engine with CI/CD exit codes. TypeScript, Java, Go, Ruby, C# support.

**v0.3 and beyond:**
Log and trace ingestion for forensics. Governed prompt generation. Governance diff viewer. Drift heatmaps. IDE integration.

**Requires the VERBA Runtime (separate):**
Runtime enforcement, continuous monitoring, the VERBA Ledger, and formally validated Gamma are separate from X-Verba. X-Verba generates the specification. The Runtime enforces it.

---

## Roadmap

**v0.1 — Now**
- `x-verba scan` — Python (AST) and JavaScript
- Complete structural risk pattern detection
- YAML, JSON, Markdown output
- Structural Gamma score
- Plain-English governance contract

**v0.2**
- Full taint analysis — all languages, custom wrapper detection
- `x-verba qa` — CI/CD integration, exit codes, `--strict` flag
- GitHub Actions and GitLab CI templates
- TypeScript, Java, Go, Ruby, C#
- Formalisation logic — reads existing schema and marks addressed gaps

**v0.3**
- `x-verba forensics` — log and trace ingestion, failure pattern decomposition from runtime events
- `x-verba prompt` — governed prompt generation
- Governance diff viewer
- Drift heatmaps

**v0.4**
- VS Code extension
- Plugin architecture — custom risk pattern definitions
- `x-verba compile` — full validation, executable bundle
- VERBA Runtime integration

**v1.0**
- Full VERBA stack
- VERBA Certificate generation
- Regulatory report export (EU AI Act, ISO 42001, NIST AI RMF)
- Verba Studio — AI-assisted governance authoring

---

## Conceptual foundations

X-Verba operationalises concepts developed through independent research into governance, drift, and stabilisation in complex systems. Four papers are published and available open access on Zenodo:

**Paper 1 — Pre-Stabilisation Dynamics** `[DOI: 10.5281/zenodo.19190422]`
Introduces the governance primitives and the Verbanatomy framework. Establishes the vocabulary for formation-layer governance — intervening before a stable state forms rather than reacting after it has.

**Paper 2 — Unified Formalism for Constraint-Driven Convergence** `[DOI: 10.5281/zenodo.19192149]`
Derives the formal Gamma criterion as a thermodynamic identity linking statistical mechanics, Lyapunov control theory, information geometry, and energy-based models. Proves four theorems for computing Gamma in real-time autonomous systems.

**Paper 3 — Pre-Stabilisation Signals** `[DOI: 10.5281/zenodo.19208565]`
An empirical measurement protocol for governance sufficiency. Proposes the Governance Effectiveness Score (GES) and provides estimation pipelines for computing Gamma from observable system behaviour.

**Paper 4 — VERBA: Verifiable Behaviour Architecture** `[DOI: 10.5281/zenodo.19292644]`
A proposed closed-loop governance architecture. Defines the compiled governance bundle, the runtime enforcement layer, the VERBA Ledger, and the complete governance lifecycle from contract authoring to runtime enforcement to forensic audit. Includes case studies applying the framework to Knight Capital, the Flash Crash, and the 2003 Northeast Blackout.

These papers make no product claims. X-Verba makes no research claims. They are distinct. The research is independent and available for scrutiny, challenge, and improvement.

---

## Contributing

X-Verba is open source under the MIT License. Issues, pull requests, and discussions are welcome — on whichever repo the change actually belongs to:

- **This repo** ([X-VERBA-Free-Scan](https://github.com/supersemantics/X-VERBA-Free-Scan)) — the web app: API wrapper, frontend, UI/UX.
- **[X-verba-CLI](https://github.com/supersemantics/X-verba-CLI)** — the scan engine itself: detection patterns, drift-class taxonomy, Gamma scoring.

The most valuable contribution to the engine: point X-Verba at a real-world failure — a documented post-mortem, a CVE, a public incident report — and describe what structural gap the evidence supports. Every real-world mapping strengthens the detection engine and sharpens the tool.

---

## The Super Semantics ecosystem

X-Verba and the Free Scan tool are part of a wider set of open-source governance repos under [github.com/supersemantics](https://github.com/supersemantics):

| Repo | Language | What it is |
|---|---|---|
| [X-VERBA-Free-Scan](https://github.com/supersemantics/X-VERBA-Free-Scan) | TypeScript | This repo — the hosted Free Scan web tool (API + frontend) |
| [X-verba-CLI](https://github.com/supersemantics/X-verba-CLI) | Python | The standalone X-Verba CLI package |
| [VSL-Core](https://github.com/supersemantics/VSL-Core) | Python | Core governance runtime — contract compilation & enforcement |
| [VSL-Corejs](https://github.com/supersemantics/VSL-Corejs) | TypeScript | VSL-Core, ported to TypeScript/JS |
| [VSL-Langgraph](https://github.com/supersemantics/VSL-Langgraph) | Python | LangGraph adapter for VSL governance |
| [VSL-Langgraphjs](https://github.com/supersemantics/VSL-Langgraphjs) | TypeScript | LangGraph.js adapter for VSL governance |
| [VSL-LangChain](https://github.com/supersemantics/VSL-LangChain) | Python | LangChain adapter for VSL governance |
| [VSL-Microsoft-agent-framework](https://github.com/supersemantics/VSL-Microsoft-agent-framework) | Python | Microsoft Agent Framework adapter for VSL governance |
| [VSL-Core-ledger-client](https://github.com/supersemantics/VSL-Core-ledger-client) | Python | Client for the VERBA Ledger (continuous audit) API |
| [VSL-Core-ledger-clientjs](https://github.com/supersemantics/VSL-Core-ledger-clientjs) | TypeScript | VSL-Core-ledger-client, ported to TypeScript/JS |

---

## About Super Semantics

Super Semantics builds governance infrastructure for software systems.

*Governance proven, not claimed.*

[supersemantics.org](https://www.supersemantics.org/) · [github.com/supersemantics](https://github.com/supersemantics)

---

## License

X-Verba CLI is released under the MIT License.

MIT means anyone can use it, fork it, embed it, build on it, or sell products on top of it. No restrictions. The implementation is open. Read the code. Verify the logic. The openness is intentional — a governance tool that cannot be inspected is a contradiction.

The structural risk taxonomy, failure pattern definitions, and the Verbanatomy conceptual framework are the work of independent researchers, published under Creative Commons Attribution 4.0. They are not proprietary to Super Semantics. X-Verba's implementation is the work of Super Semantics.
