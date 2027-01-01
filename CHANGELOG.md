# Changelog

All notable changes to X-VERBA Free Scan. Versions follow [semantic versioning](https://semver.org/); the API and web packages share one version.

## 0.9.0: reads Microsoft Agent Framework

**Engine:** x-verba 0.12.1 (was 0.11.4).

- **Reads Microsoft Agent Framework** agents written in Python: their tools, the agents they hand over to, and the checks in front of them. Agents in C# can't be scanned yet.
- **The New scan and Frameworks pages** list it as ready to scan.
- **"Add your first check" is written for Microsoft Agent Framework** too, and links its setup guide.
- **New example report:** Microsoft's personal finance assistant. That makes 22.
- **The other 21 were scanned again.** They found the same actions and checks. One headline is clearer: when a pause may not cover every case, it says so.

## 0.8.1: LangChain in TypeScript gets its own first check

**Engine:** x-verba 0.11.4 (was 0.11.3).

- **"Add your first check" uses the new VSL adapter for LangChain in TypeScript,** `@supersemantics/vsl-langchain`. Before, it used the one for LangGraph. The report and the Frameworks page link its setup guide.
- **The report recognises checks made with that adapter,** and shows the name of the rule.
- **A VSL gate only counts for the agents it is given to.** If there is a way round it, such as a setting that switches it off, the report says "Can't tell" and why.
- **Deep Agents:** the report says when a gate on the main agent leaves out its built-in helper agent, which has the same tools.
- **All 21 example reports were scanned again.** One reads differently: our own refund agent runs with and without VSL, so the report now says there is a way round its gates. Its title and description say so too.

## 0.8.0: TypeScript and Google ADK

**Engine:** x-verba 0.11.3 (was 0.9.2).

- **Reads Google ADK** agents written in Python.
- **Reads LangGraph and LangChain agents written in TypeScript or JavaScript.** The report and the first check to copy are in the project's own language.
- **"Pauses for a person" replaces "A person approves".** The report says what we saw, then asks: "We saw a pause before this. Can it be skipped?"
- **A pause that can be skipped is "Can't tell",** with the reason, for example a setting that can switch it off. Before, it could be shown as an approval.
- **"Add your first check" names what a graph step reads.** Before, it could name the inputs of another function, also in the example reports.
- The Overview uses the CLI's own sentence for what we saw in front of the actions, right before the question about it.
- The New scan and Frameworks pages show which languages we can scan each framework in.
- **Two new example reports,** so there are 21: Google's money transfer sample (Google ADK) and LangChain's social media agent (TypeScript). The Example reports page now shows each project's language.
- **The other 19 were scanned again.** Three changed: LangChain's email agent (one tool list was counted twice), OpenAI's handoffs (OpenAI changed the code) and our own test agent (two steps that only refuse are now "You decide").

## 0.7.0: a new look, and fair limits

**Engine:** x-verba 0.9.2, unchanged. What a scan finds is the same as in 0.6.2.

### The look

- Darker green pages with larger headings, more space, and the cut corners of the Super Semantics brand on buttons and cards.
- A slow green light moves behind the page, and follows the mouse. It is dimmer behind a report, so the words stay easy to read.
- A button's letters show as 0s and 1s for a moment when the mouse moves onto it.
- Both effects stay still for people who have asked their computer for less motion, and neither is printed.
- File names and code are in a code font (JetBrains Mono).
- **Book a demo** starts an email with the subject "Request for Demo" (was "Book a demo").

### The limits

- Each visitor can start one scan a minute and 30 in 24 hours (was 8 in 10 minutes). All visitors together can start 120 an hour.
- When a limit is reached, the page says when to try again, and has a button to retry the same link.
- Closing the window or leaving the site during a scan stops it.
- A project of more than 300 MB, or 1 GB once unpacked, is refused with a clear message.
- If neither the project nor the scanner has changed since an earlier scan, that report is shown at once.
- Addresses from one IPv6 connection count as one visitor. On Railway the visitor's address comes from the header Railway sets.
- Other websites can no longer use the scanner from their visitors' browsers.

## 0.6.2: the x-verba 0.9.2 scanner

**Engine:** x-verba 0.9.2 (was 0.9.0).

- An empty pause setting, such as `interrupt_before=[]`, no longer counts as a pause for a person.
- Changes made through a shorter name are seen, with the check before them.
- Running a command is no longer described as running SQL.
- Links in the report say "Add checks to LangGraph" instead of "VSL adapter for LangGraph".
- The first check to copy installs the OpenAI Agents SDK and CrewAI packages from PyPI, such as `pip install vsl-crewai`, instead of from GitHub.
- The New scan page lists the frameworks and the language we can scan, and what we can't scan yet.
- The Frameworks page links the TypeScript and .NET setup guides too, and says that VSL already works with the frameworks we can't scan yet. ROS 2, for robots, is now one of them.
- **19 example reports** (was 18). The new one is OpenAI's larger airline demo. We scanned the others again on 0.9.2, and what they found didn't change.

## 0.6.1: clearer frameworks page, and a way back

- The Frameworks page now says which agents we can scan as a plain list. Adding checks with VSL is a separate section below it, with a link to each framework's setup guide.
- The logo leads back to supersemantics.org, with a link under it that says so.
- Picking a page in the side panel shrinks the panel to a strip of icons. Move the mouse over the strip to open it, or use the button in the top bar to keep it open. Opening a report brings the full panel back.
- A **Book a demo** button in the top bar. It starts an email to us.

## 0.6.0: a simpler home page and a side panel

**Before:** the home page showed the link box, example reports, frameworks and ways to help all at once, and the link box was easy to miss.

**After:** the home page does one thing: it takes your GitHub link.

- A side panel leads to everything else: example reports, frameworks, ways to get involved, and your recent scans. Each has its own page.
- When a report is open, its four parts are in the side panel, and the download button is in the top bar. The Back button moves between the parts.
- A recent scan opens its saved report. If the report is gone, one click scans the project again.
- **18 example reports** (was 3), mostly the framework makers' own examples. View one, or scan the project again.
- Each example has a scan history: when, by us or by a visitor, which code version, and what changed. Attempts that didn't finish are listed too. We don't record who a visitor is. Visitors' entries last until the next site update.
- Any open report has a Rescan button.
- The background pattern is removed.

## 0.5.0: a report anyone can read

**Engine:** x-verba 0.9.0 (pinned in the Dockerfile; was 0.7.1).

**Before:** the results page led with a score and a list of governance terms.

**After:** it leads with what the agent can do, in four tabs:

- **Overview:** how many actions we found, how many look like they change something, and one question to answer.
- **What we found:** each action with a link to its line on GitHub, what the code shows, and the check we recognised in front of it.
- **How to fix it:** what your team needs to decide, and a first check to copy for your framework.
- **See VSL work:** a refund agent with and without VSL. The results come from a real run of VSL-Core 0.6.0.

When we don't recognise a check, the page asks "What stops this if the AI is wrong?" It never says a check is missing.

The website now shows exactly what `x-verba scan` reports. It has no findings or scores of its own.

**Also new:**

- Reports download as Markdown, JSON, YAML and TOML. A preview shows the whole file before you download it.
- The home page says which frameworks can be scanned now and which can't yet, with a link to the VSL adapter for each.
- "Help us make this better" asks people to test the scan, improve it, and build with us.
- Three new example reports: an airline help desk (OpenAI Agents SDK), a landing page builder (CrewAI) and a refund agent with VSL (LangGraph).
- You can explore the report: pick a group to open its actions, open an action for the details, tick off what your team has decided, and run the VSL example step by step.
- The home page lets you try three real reports before scanning anything of your own.
- The Super Semantics brand design, with smaller, calmer text.

**Removed:**

- The Gamma score, the History tab, the Docs page and the glossary.
- Scans of JavaScript, TypeScript, Go, Rust and C#. The new report can't read these yet.
- The file counts shown while a scan ran. They were made up.

**Changed for anyone calling the API:** scan results have a new shape, with the x-verba report under `report`. `/api/contract/<id>` is now `/api/report/<id>`, and `/api/scans/<repo>` is gone. Links to the old example reports no longer open.

**Safer and steadier:**

- Links inside a scanned repository are no longer followed, so a scan can't be led to files outside it.
- Links to the code open the exact version we scanned, so they still show the right line after the project changes.
- Report files are made once and kept, and only a few are made at a time, so downloads can't overload the site.
- Errors are short, plain messages. They no longer show how the server is set up.
- The server uses Python 3.13 (was 3.11), so it can read newer code.
- Packages with known security problems are updated.
- The tests now cover a whole scan and its downloads, and run on GitHub for every change.

The README is rewritten to match, and no longer lists commands that were never built.

## 0.4.3: dead links removed

The README no longer links to repositories that don't exist. Nothing else changes: the code behaves as in 0.4.2.

## 0.4.2: Apache License 2.0

**Before:** the MIT License.

**After:** the Apache License 2.0, which also gives users a licence to any patents contributors hold on their work. Nothing else changes: the code behaves as in 0.4.1. `NOTICE` keeps the MIT notice for earlier contributions.

Versions up to 0.4.1 stay under the MIT License.

## 0.4.1: x-verba 0.7.1

**Engine:** x-verba 0.7.1 (pinned in the Dockerfile; was 0.7.0).

0.7.1 fixes scoring noise found on these same repos. Decorators like `@tool` are no longer read as checkpoints. Comments and docstrings no longer count as evidence. Adding to a function's own working list is no longer consequential. Model calls through an `llm` object (`llm.invoke`, `(prompt | llm).invoke`) are now counted. Caller guards no longer match a function's own `def` line or another object's method of the same name. See the engine's CHANGELOG for details.

Featured scans refreshed with 0.7.1 (scan IDs kept):

| Repo | 0.7.0 | 0.7.1 |
|---|---|---|
| TradingAgents | Γ 0.13 (11/83), 0/12 agent actions, 21 fixes | Γ 0.05 (4/77), 0/23 agent actions (11 model calls now found), 23 fixes |
| TaskWeaver | Γ 0.19 (45/237), 0/16, 25 fixes | Γ 0.18 (44/239), 0/18, 28 fixes |
| AutoGPT | Γ 0.22 (517/2368), 0/59, 486 fixes | Γ 0.22 (512/2313), 0/59, 494 fixes |

Checked against the Docker image: `/api/health` reports engine 0.7.1, and the TradingAgents report lists its model calls first in "Not governed", with every card agreeing with the verdict.

## 0.4.0: one consistent verdict, featured scans on x-verba 0.7.0

### The report no longer contradicts itself

- **Before:** the report mixed two separate engine outputs without saying so. The Governance Score (Γ) and the status come from the *decision points* the engine counts. "Findings", "Files affected", Severity and Drift classes come from a separate list of *gaps*, and the two lists don't overlap. So a repo whose gap list was empty showed "No Governance Gaps Found" at the top, next to "Significant gaps" and Γ 0.17.
- **After:** one verdict at the top, worked out from the same numbers as the score: the status, "N of M decision points have a governance check, so Γ = …", how many of the agent's own actions are governed, and how many recommended fixes there are. "No governance gaps found" now appears only when Γ is 0.9 or more, nothing is ungoverned, and there are no fixes. The two lists are named for what they are: **Not governed** (decision points, which make up the score) and **Recommended fixes** (the gap list, previously "Findings"). Severity and drift-class cards now say they count fixes. The status card explains its bands.
- **Breakdown:** the agent's own actions come first, then what isn't governed. Long lists show 100 rows with a "Show all" button (AutoGPT has 2,368). "See what isn't governed" now scrolls to the list's heading instead of the middle of it.
- A tool's registering decorator (e.g. `@tool`) is no longer described as a checkpoint "that does not count". It says there's no checkpoint, and what the decorator does.
- On an empty Recommended fixes tab, the page now explains that this doesn't mean the code is governed, when decision points are still ungoverned.
- Home page cards lead with how many agent actions are governed.

### Featured scans re-scanned with x-verba 0.7.0

| Repo | Before (August, older engine) | Now (0.7.0) |
|---|---|---|
| TradingAgents | Γ 0.17, 10 findings | Γ 0.13 (11 of 83), 0 of 12 agent tools governed, 21 recommended fixes |
| AutoGPT | Γ 0.06, 252 findings | Γ 0.22 (517 of 2,368), 0 of 59 model calls governed, 486 recommended fixes |
| TaskWeaver | Γ 0.40, 12 findings | Γ 0.19 (45 of 237), 0 of 16 model calls governed, 25 recommended fixes |

Each keeps its scan ID, so existing links still work. The full results (2.4 MB, mostly AutoGPT) moved to `api/data/featured-scans.json`, which the API loads at startup. The page bundles only a 2 KB summary for the home page cards, and the report fetches the rest. `node api/scripts/refresh-featured.mjs <api-url>` re-scans all three and rewrites both files.

### Also

- Removed a line in the report that pointed to a separate commercial product.
- Removed the "Test cases" figure: it was an estimate (`gaps × 1.5 + drift classes`), not a count. `test_cases_count` is no longer produced.
- Clones use `core.longpaths`, so Free Scan running on Windows can check out repos with deep paths (AutoGPT failed before). Gap descriptions from Windows scans show paths with `/`.

### Tests

- `npm test` in `api/`: 10 pass. `tsc` is clean in both packages.
- Checked in the browser against the Docker image: the TradingAgents, TaskWeaver and AutoGPT reports, including the ungoverned list and "Show all". AutoGPT opens in about 0.1 s. A Γ 1.00 repo shows green "No governance gaps found" with every card agreeing, and a Γ 0.89 one shows "Partial coverage" with 1 fix and 1 ungoverned item.

## 0.3.1: scan private repos when running locally

- **Before:** 0.3.0 turned off git's stored credentials everywhere, so a public deployment never waits on a login. That also stopped a locally run Free Scan from scanning private repos the machine's own GitHub login can reach, which used to work.
- **After:** setting `GIT_USE_LOCAL_CREDENTIALS=1` lets git use the stored login (for example Git Credential Manager) again. git still never prompts. Off by default, so the public site is unchanged, and the API logs a warning at startup when it's on.
- **Tested:** a private repo scans with the setting on (Γ 0, 0 of 8 actions governed on its test branch) and gets "Repository not found, or it's private" with it off. The 10 API tests pass.

## 0.3.0: links people paste, plain errors, real versions, limits for a public site

**Engine:** x-verba 0.7.0, now pinned in the Dockerfile.

### GitHub links

- **Before:** only `https://github.com/org/repo` and `…/tree/<branch>` worked. `org/repo` passed the page's check, then failed at the API. `github.com/org/repo` without `https://`, links with `?tab=…`, and file links were rejected. Folder links (`…/tree/main/api`) failed because the folder was read as part of the branch name.
- **After:** all of these work, plus `git@github.com:` links and links ending in `/pulls` or `/issues`. A folder link scans just that folder, and its source links point into it. A file link scans its branch. Branch names with `/` are resolved against the repository's real branches and tags (`git ls-remote`), taking the longest match, as GitHub does.
- **Why:** these are the shapes people copy from GitHub. Seven of them failed in a test of 15 shapes.

### Error messages

- **Before:** a private or missing repo, an unknown branch, or an engine failure returned raw `git` or CLI output, including server file paths.
- **After:** each gets a plain message: "Repository not found, or it's private…", "Branch or tag … wasn't found", "Folder … wasn't found", "took too long", "the scan engine couldn't analyse…". The full detail goes to the server log only. Status codes say what happened (400, 404, 429, 503, 504) instead of always 500. Git never waits for credentials, so a private repo fails at once instead of hanging.

### Versions

- **Before:** the health check said 0.1.0, the footer said v0.2.0, and the contract said `verba_version: "0.2.0"`. None of them was the engine version (0.7.0).
- **After:** `/api/health` reports the app version and the engine version (`x-verba --version`). Every new result records `engine_version` and `app_version`, and these appear in the report header, the footer and all four contract formats. The featured scans predate this, so they say "not recorded".

### Things that looked like features but weren't

- Removed the **Sign In** and **GitHub OAuth** buttons, which did nothing. The page now says public repositories only, no sign-in needed, and links to the x-verba CLI for private code. The header links to this repository.

### A public site that stays up

- **Rate limits:** each visitor (by IP, read behind Railway's proxy) can start 8 scans per 10 minutes and run one at a time. At most 2 scans run across the site, with 6 waiting behind them; beyond that, visitors are asked to retry. All tunable by environment variable (see README).
- **Removed `POST /api/scan/register`.** Anyone could store a made-up result and get a shareable link for it. The featured scans now live in `web/src/data/featuredScans.json`, which the API loads at startup.
- **Bounded store:** at most 500 results (`MAX_STORED_SCANS`) and 20 history entries per repo. Before, memory grew without limit.
- **Request body limit** cut from 2 MB to 16 KB. The scan request is one URL.
- **The container runs as the `node` user**, not root, since it clones untrusted repositories.
- **Contract YAML:** values are now escaped, so a finding containing a quote no longer breaks the file.

### Shareable report links

- **Before:** `/results/<id>` showed "No scan data found" on refresh or when shared, because the page read only in-browser state.
- **After:** the page loads the result from the new `GET /api/scan/:id`. Once a result has been cleared (oldest first, and on every redeploy), the link says so and explains why.

### Tests

- New: `npm test` in `api/`, 10 tests covering URL shapes, branch and folder resolution, `ls-remote` parsing, and the limiter.
- Checked end to end against the Docker image Railway builds: 13 URL shapes (7 scan; 2 not-found, 2 missing branch or folder, and 2 invalid each return the right message), the folder source links, the result-by-ID and expired links, the featured contract, the removed register endpoint, both rate limits, the non-root user, and a scan run through the page.

## 0.2.0 and earlier

Before this changelog: branch URLs and VSL gate reporting (PR #1), Railway deployment, and the move to the real x-verba CLI.
