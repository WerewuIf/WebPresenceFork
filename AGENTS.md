# AGENTS.md - Development Guide for Web Presence

Binding. Rules win over your own judgment. If a rule seems wrong or impossible, stop and ask the user; never work around it silently.

## 1. Hard Rules

### Scope

- Do only what was asked: no extra features, drive-by refactors, renames, or formatting-only changes.
- Prefer the smallest reliable fix for the established root cause.
- Do not change public interfaces, config schema, message names, or manifest fields unless the task requires it.
- Do not create a second implementation when a shared utility can be safely extended.
- Do not delete, move, or rewrite files the task does not mention.
- Do not add dependencies, npm packages, or ES module imports/exports in extension code without explicit user approval.

### Reuse before writing

- Before adding a function, constant, CSS rule, or UI pattern, search the repo for an existing one: `extension/common/utils/`, `shared/`, `shared/css-*.css`, and sibling files of the same feature. Call or extend it.
- Writing a second copy is never in scope. Extending the shared one is, even if it touches one more file.
- CSS: use existing variables (`css-config.css`) and classes (`css-components.css`). No new color or spacing literals when a variable exists. Do not redefine the same rule per page.
- State in the report what was searched and what was reused.

### Lifecycle and cleanup

- Every listener, observer, timer, port, WebSocket, and injected DOM node that new code creates needs a removal path: page unload, tab close, SPA navigation, extension context invalidated, server restart.
- Guard against double registration when a script is injected twice.
- Handle missing or failed responses (`sendMessage` with no background, server unavailable, non-ok response).

### Generated files

- Never edit `extensionBuild/`. Fix source (parsers, `common/utils/`, build steps) and rebuild.
- Source of truth for inlined utilities is `extension/common/utils/*.js`. Never edit code between `// === BEGIN/END INLINE UTILS ===` markers.

### Style (CI enforced)

- Prettier: print width 170, double quotes, semicolons.
- No em-dash (U+2014) anywhere. Use a hyphen.
- No TypeScript. JSDoc only where already used or genuinely needed.

### Code comments

This is an open source repo: comments are read by contributors who never saw this task. Explanations of the change belong in the final report (section 7), never in the code.

- Comments describe the current code, never its history. Do not write what was fixed, added, changed, or removed. No "fix:", "now", "previously", "used to", "added for", "to avoid X bug" narration. No issue/PR numbers in code.
- Comment only when the reason is not obvious from the code: implicit ordering, browser quirk, security constraint, deliberate workaround. State the constraint in one short line, not the story of how it was found.
- Do not add comments that restate what the code does. Do not add one comment per change. A fix with no non-obvious constraint gets no comment.
- Match the density and style of the surrounding file. Do not remove, reword, or reformat existing comments unless the task changes the code they describe.
- Comments are English, plain ASCII, no em-dash.

### Honesty

- Never claim a check passed unless you ran it this session and read its output. If not run, say "not run" and why.
- Report static analysis, build success, and runtime verification as separate evidence.
- Never suppress a diagnostic, weaken a lint rule, or add an ignore comment just to get a clean report.

### Shell (Windows, PowerShell 5.1)

- No `&&` or `||`. Use `;` and gate explicitly: `npm.cmd run build:chrome; if ($LASTEXITCODE -eq 0) { node scripts/auditScopes.js }`
- Use `npm.cmd`, not `npm`. No bash-only syntax (heredocs, `export`, `$(...)`, `rm -rf`, `grep`, `cat`, `head`, `tail`, `wc`, `touch`, `ls -la`, `/dev/null`, `\`).
- Prefer dedicated file read/search tools over shell commands. Quote paths with spaces.
- Repo code must stay free of shell-specific syntax.

### Stop and ask when

- The task is ambiguous in a way that changes affected files or behavior.
- The fix needs an architectural change, new dependency, or public interface change.
- A rule blocks the task, or two rules conflict.
- You touch a high-impact area (4.2) and intent is not fully clear.
- You find an unrelated pre-existing defect: report it, do not fix it.

## 2. Workflow (in order)

This workflow is for tasks that change code. For broad analysis, audit, or improvement-review requests with no specific change, use Investigation Mode (section 8) instead.

1. Understand: restate the task in one sentence; identify execution context.
2. Inspect: read files to change and direct dependencies; search for existing implementations (code and CSS) of what you are about to write.
3. Classify risk: Targeted or Full Validation (4.1).
4. Change: minimal edit in the source.
5. Verify: run checks for the chosen level (section 4).
6. Review the diff: revert accidental/stray/unrelated changes; check for duplicated logic or CSS and for listeners, timers, observers, or nodes without a cleanup path.
7. Report (section 6).

## 3. Definition of Done

- Change limited to the request.
- Every required check run and output read.
- Lint and Prettier pass.
- Affected extension targets rebuilt and audited when required.
- Diff reviewed, including duplicate code/CSS and cleanup paths.
- Report lists what was and was not verified.

## 4. Verification

No test framework exists. Verification is lint, format, build, artifact audit, manual runtime checks. Choose level by impact/risk. Do not scan generated files, bundled deps, build artifacts, or unrelated dirs unless required.

### 4.1 Level

**Full Validation REQUIRED for changes touching:**

- `extension/common/` or `shared/` (inlined into extension)
- `scripts/buildExtensions/` (build scripts, codegen, inlining, `inlineConfig.js`)
- Logging infrastructure or cross-context communication
- `extension/manifests/`, `steps/copyAndManifest.js`, script injection, execution-world behavior
- Shared APIs or public interfaces
- Both browser targets
- Large refactors or uncertain impact
  Otherwise Targeted. When in doubt, Full.

### 4.2 Targeted Validation

1. Inspect modified files and direct dependencies.
2. Trace call sites, imports, inline registrations (`inlineConfig.js`), message flows, execution contexts.
3. Identify affected build targets and artifacts.
4. Run `npm run lint:strict`, Prettier on changed files, affected build(s) (`build:chrome`/`build:firefox`).
5. Inspect generated files; check for regressions.

### 4.3 Full Validation

Targeted, plus:

1. Source scan of everything the change touches, directly or transitively.
2. Build-pipeline analysis: inline registrations, per-scope declaration ownership, manifest script order.
3. Rebuild every affected target BEFORE auditing. Never audit stale output.
4. Scope audit (4.4) over all generated JS for every affected target.
5. CI gates: `npm run lint:strict` and `npm run prettier:check`.

### 4.4 Scope audit

`extensionBuild/` is ignored by ESLint/Prettier; CI does not build/audit extensions. `scripts/auditScopes.js` catches bundle problems (duplicate declarations, unresolved logging IDs, broken inlining). Each target build audits its own fresh output; a successful build means pipeline ran AND bundle passed.

Run by hand: `node scripts/auditScopes.js` (`npm run audit:scopes`).

- `--target <name>`: one target. Without it both are audited; unbuilt target reports `NO_BUILD_DIR`.
- `--json`, `--strict` (warnings fail), `--watch <a,b,c>`, `--no-watch`.
- Verdict: `==== SCOPE AUDIT: PASSED ====` | `FAILED (<targets>)` | `INCOMPLETE (not built: <targets>)`. Exit 0 = no error findings, 1 = error finding, 2 = usage error.
- Summary line: `==== SYNTAX ERRORS (blocking): N | UNRESOLVED REFERENCES: N | ... ====`; per-scope `FAIL` lines carry the same data.

Scope rules:

- Background: Chrome `service_worker` and Firefox `background.scripts` with `"type": "module"` are ES modules (one scope each; imports separate). Classic background scripts share one global scope.
- Content scripts: grouped by world. Top frame = union of all registrations of that world; sub frame = only `all_frames` registrations. MAIN and ISOLATED never share a scope.
- Extension pages: `<script src>` without `type="module"` share page global; each `type="module"` script gets its own scope.

Findings (severity):

- blocking: `PARSE_ERROR`, `DUPLICATE_BLOCKING`, `UNRESOLVED_REFERENCE`, `USE_BEFORE_DECLARE`
- error: `MISSING_FILE`, `MISSING_IMPORT`
- warning: `DUPLICATE_FILE_IN_SCOPE`, `DUPLICATE_SHADOW`, `LOGGING_API_UNAVAILABLE`
- informational: `DUPLICATE_VAR`, `ORPHAN_FILE`

Procedure per target:

1. Confirm build exit status and file presence (`NO_BUILD_DIR` means build first).
2. Check syntax in the correct mode for the context.
3. Detect duplicates, missing deps, unresolved IDs, unexpected/missing `// === BEGIN/END INLINE UTILS ===` regions.
4. Inspect top-level declarations; verify inlining added no duplicates and omitted no required vars. `common/utils/logging.js` is inlined as a whole module into exactly one owner per scope (`background.js`, `mainParser.js`); name-list extraction drops module state such as `_wpLogState`.
5. Check manifest config and script order (`DEFAULT_JS_FILES` in `steps/copyAndManifest.js`) and which files share/isolate scope.
6. Compare suspicious findings to pre-change baseline (stash, rebuild, re-run) to separate regressions from pre-existing issues.
7. Runtime checks when a browser is available: load unpacked extension, exercise the changed flow, check console errors.

Interpretation:

- Decide from execution context, not name. Function redeclaration in a classic shared scope is legal shadowing; `const`/`let`/`class`/`import` duplicates are blocking.
- "It parses" is necessary, not sufficient. Verify with a minimal reproducible test before dismissing a finding.
- Clean-tree baseline: 0 blocking errors, 0 unresolved references, a few legal shadow redeclarations. Investigate increases in blocking/unresolved counts; classify shadow-count changes separately.
- Audit regression tests (offline): `npm run test:audit` (`node --test "scripts/audit/__tests__/*.test.js"`).

### 4.5 Testing hierarchy

1. Source inspection. 2. Syntax/lint/static checks. 3. Tests: `npm run test:audit` only. 4. Build verification. 5. Generated artifact inspection (`auditScopes.js` + targeted reads). 6. Browser runtime (unpacked extension, dashboard `http://localhost:3000`, Discord Rich Presence end to end). Not every task needs every level; explain omissions in the report.

### 4.6 Investigating problems

1. Form a concrete hypothesis. 2. Run the smallest experiment that confirms/rejects it; read actual output. 3. Record the conclusion and move on.

- Prefer a minimal reproducible test over speculating. When several explanations fit, run the distinguishing experiment.
- Do not restate a hypothesis without new evidence. Stop once there is enough evidence.
- Do not chase unrelated pre-existing issues unless they block the task, create a security concern, or materially affect correctness. Exception: in Investigation Mode (section 8), pre-existing defects are the subject of the task.
- If tools/environment are unavailable, state the limitation and continue with the strongest alternative.

### 4.7 Classifying findings

Label each significant finding exactly one of: Regression, Pre-existing defect, Suspicious pattern, Tool false positive, Unverified. For each give: file/location, observed behavior, evidence, new/pre-existing, smallest corrective action. Do not make unrelated changes to silence pre-existing warnings.

## 5. Project Reference

### 5.1 Overview

Web Presence: Electron desktop bridge connecting a browser extension to Discord Rich Presence. The extension detects media playback and sends activity to the desktop app, which forwards it to Discord via IPC (Discord App) or a WebSocket bridge (Discord Web). GitHub `KanashiiDev/web-presence`, MIT, Node.js `>=24.22.1`.

### 5.2 Architecture and data flow

Components:

- Electron main (`app/main.js`): config, logging, tray, auto-updater, forks the server.
- Server (`server/server.js`): Express on port 3000. Discord RPC client, WebSocket bridge for Discord Web, health checks, WebNowPlaying.
- Extension (`extension/`): background script plus content scripts on all pages.

Flow:

1. Content script (`extension/mainParser.js`) runs `window.getActivityInfo()`. `extension/main.js` `mainLoop()` polls ~5000 ms (`CONSTANTS.ACTIVE_INTERVAL`).
2. Content script sends `UPDATE_RPC` to background. Background keeps `state.activeTabMap` (one active tab per parser) and debounces via `scheduleRpcUpdate()` (~500 ms).
3. Background matches the active tab to a parser and POSTs to `http://localhost:3000/update-rpc` (default) or sends to Discord Web tabs via the WebSocket bridge (web-only mode).
4. Server builds the activity (`rpc/activity.js:buildActivity`) and sets it via `@xhayper/discord-rpc` or forwards to bridge clients. Server enforces a global 2000 ms rate limit (`429 Too many updates`); the extension does not check `response.ok`.

### 5.3 Directories

- `app/`: Electron main (entry, tray, updater, server lifecycle)
- `app/scripts/`: Config management, electron-log setup
- `app/managers/`: Server lifecycle, tray, updater, autostart
- `server/`: Express backend (server.js, rpc/, routes/, services/)
- `server/public/`: Dashboard SPA (ES modules) at `http://localhost:3000`
- `extension/`: Extension (background.js, mainParser.js, popup/, settings/)
- `extension/background/`: Background message handlers (backgroundListeners.js)
- `extension/common/`: Shared content-script utilities (inlined at build)
- `shared/`: Cross-extension utilities (i18n, string utils, CSS)
- `locales/`: Translations (en, fr, ru, tr)
- `nix/`: Nix packaging (package.nix, module.nix, home-module.nix)
- `scripts/`: Build scripts (buildExtensions/, buildCleanup.js, prepareRelease.js)
- `.github/workflows/`: CI (build-release.yml, eslint.yml, prettier.yml)
- `extensionBuild/`: Generated output (gitignored; never edit)

### 5.4 Commands

Lint/format: `npm run lint:strict` (ESLint, --max-warnings=0), `npm run lint:fix`, `npm run prettier:check`, `npm run prettier:write`.
Extension builds: `npm run build:chrome`, `npm run build:firefox`, `npm run build:extensions` (both), `npm run pack:chrome`, `npm run pack:firefox`, `npm run audit:scopes`.
Desktop builds: `npm run build:win`, `npm run build:mac`, `npm run build:linux`, `npm run build:appImage`.
Run: `npm run start:app` (Electron app), `npm run start` (server standalone).
`npm run build-and-pack` runs `build:extensions` then `pack:extensions`.

### 5.5 Extension build pipeline

`scripts/buildExtensions/`. Each target build wipes `extensionBuild/<target>/` first, so builds are never incremental/stale for that target. A build regenerates ONLY its target: rebuild every affected one.

1. Autoprefixer (`steps/prefixCss.js`): rewrites CSS in `extension/` in place.
2. Copy (`steps/copyAndManifest.js`): copies `extension/` to `extensionBuild/<target>/`, excluding `manifests/`, `parsers/`, `matches/`, `libs/codemirror/addons/`.
3. Manifest (same file): builds from `extension/manifests/manifest.<target>.json`, injects content scripts on `<all_urls>`. Chrome/Firefox background differences come only from templates (`service_worker` vs `scripts`).
4. Utility inlining (`steps/inlineUtils.js` + `inlineConfig.js`): concatenates `common/utils/*.js` into `common/utils.js`, injects registered utilities into targets between `// === BEGIN/END INLINE UTILS (<source>) ===` markers.
5. Shared CSS bundle (`steps/buildPageCommonCss.js`): concatenates `shared/css-config.css`, `css-global.css`, `css-components.css` into `extensionBuild/<target>/shared/page-common.css`. Every extension page links `<link rel="stylesheet" href="../shared/page-common.css" />` BEFORE its own CSS, so page CSS wins at equal specificity. Do not reintroduce `/*CSS-CONFIG*/` markers in page CSS. The selector shadow root fetches this file at runtime (`popup/selector/modules/selectorInterfaceHelpers.js:injectStyles` adopts page-common FIRST, then `popup/selector/selector.css`); therefore `shared/page-common.css` must stay in `web_accessible_resources` in both manifests.
6. Locales (`steps/copyLocales.js`): copies `locales/`, regenerates language metadata.
7. Scope audit (`scripts/audit/`): audits the fresh bundle; fails the build on error findings.

Baseline audit notes (not regressions):

- `libs/browser-polyfill.js` loads twice into the shared top-frame scope (registrations 2 and 3; idempotent): `DUPLICATE_FILE_IN_SCOPE`.
- `querySelectorDeep`, `isPartialClassSelector`, `queryWithPartialClass` declared in both `mainParser.js` and `iframeParser.js`/`popup/selector/selector.js`: `DUPLICATE_SHADOW`.
- `common/debugLogger.js` is `ORPHAN_FILE`.

### 5.6 Background model

Both targets run `background.js` as an ES module importing `./libs/browser-polyfill.js` and `./libs/pako.js` for side effects.

- Chrome: `"background": { "service_worker": "background.js", "type": "module" }`
- Firefox: `"background": { "scripts": ["background.js"], "type": "module" }` (MV3 has no `service_worker`; runs in the background page).

### 5.7 Content-script registrations

Built by `buildManifest` for both targets:

- MAIN world, `document_start`: `keepAliveMain.js`.
- Isolated, `document_idle`, top frame: `DEFAULT_JS_FILES` in `steps/copyAndManifest.js`: `libs/browser-polyfill.js`, `libs/pako.js`, `libs/flatpickr.js`, `libs/tinycolor.js`, `libs/iro@5.js`, `rpcStateManager.js`, `keepAliveManager.js`, `mainParser.js`, `popup/selector/selector.js`, `main.js`. Order matters: one registration shares one scope.
- Isolated, `all_frames: true`, `document_idle`, `match_about_blank`: `libs/browser-polyfill.js`, `iframeParser.js`.
  Changes to shared utilities, `inlineConfig.js`, or manifest templates can change which declarations share a scope: run Full Validation.
- `CONFIG` is inlined into `mainParser.js`; `main.js` reads it. Works only because `mainParser.js` loads first (implicit ordering dependency).
- User scripts use `browser.userScripts` (`extension/manager/userScriptWorker.js`). Chrome clears registrations on extension update; there is no `runtime.onInstalled` handler to re-register them.

### 5.8 Storage

- `userData/config.json` (`simple-json-db`, schema auto-syncs on startup), `userData/history.json` (array), `userData/logs.json` (structured), `main.log` (electron-log).
- Server is forked from Electron with `stdio: ["pipe","pipe","pipe","ipc"]`.
- `browser.storage.local` keys: `parserList`, `userScriptsList`, `userParserSelectors`, `parserSettings` (`settings_<id>`), `parserEnabledState` (`enable_<id>`), `statusDisplayType`, `storeNewScriptIds`, `storeAutoUpdate`.
- `parserList` is written by content scripts (`mainParser.js`) and read by background: treat as shared mutable state, not single-writer.

### 5.9 Coding conventions

- CommonJS: `app/`, `server/` backend, `scripts/`, extension content scripts.
- ES Modules: `server/public/` and `extension/background.js`.
- Other extension scripts are plain JS and MUST NOT gain `import`/`export`. Verify manifest and build pipeline and get user approval first.
- Content script globals, never redeclare: `browser`, `CONFIG`, `rpcState`, `logInfo`, `logError`, `logWarn`, `i18n`, `pushMemoryLog`, `DEFAULT_PARSER_OPTIONS`, `KeepAliveManager`.
- Check Chrome and Firefox compatibility (background model, permissions, script worlds) on every extension change.
- ESLint: `eslint.config.cjs` (rule sets per directory type). Prettier: `.prettierrc`.

### 5.10 Manual runtime check

`npm run start:app`, open `http://localhost:3000`, play media on a supported site, confirm Discord Rich Presence updates.

### 5.11 Extension message protocol

Content <-> background uses `browser.runtime.sendMessage` / `onMessage`. Every message has a `type` or `action` and is routed by the handler in `extension/background/backgroundListeners.js`.

`type` messages:

- `UPDATE_RPC` (content to background): activity data; debounced (`scheduleRpcUpdate`, ~500 ms), POSTed to server.
- `CLEAR_RPC`: clear Discord activity for a tab.
- `PING_FOR_DATA` (background to content): probe for last parsed activity; answered in `main.js`.
- `IS_TAB_AUDIBLE`, `IS_RPC_CONNECTED`, `IS_HOSTNAME_MATCH`, `GET_RPC_PORT` (content to background): state queries.
- `INJECT_BRIDGE` (content to background): inject Discord Web RPC bridge into discord.com tabs (sent without `.catch()`).
- `ACCESS_WINDOW`: background runs a script in the page MAIN world for a caller.
- `MEMO_SET` / `MEMO_GET`: user-script memo store (top frame only).
- `FETCH_IFRAME_DATA` / `IFRAME_DATA`: iframe playback data across frames.

`action` messages (same handler): `listUserScripts`, `saveUserScript`, `deleteUserScript`, `registerUserScript`, `unregisterUserScript`, `toggleUserScript`, `addToHistory`, `loadHistory`, `saveHistory`, `filterHistoryReplace`, `syncHistory`, `store_*` (GitHub store repo/script management), `debug_log`, `debug_read_logs`, `debug_clear_logs`, `APPEND_MEMORY_LOGS`, `debug_read_memory_logs`, `debug_clear_memory_logs`.

`sendAction` (`extension/common/utils/browser-action.js`) retries up to 10 times at 200 ms when the background does not answer, then returns `{ok:false}`.

Content scripts also listen for `USER_SCRIPT_*` on `window.message`. `event.source === window` is satisfied by the page itself, so a hostile page can forge `USER_SCRIPT_TRACK_DATA`, `USER_SCRIPT_CLEAR_ACTIVITY`, `USER_SCRIPT_USE_SETTING_REQUEST`. Treat page-supplied data as untrusted.

## 6. Pre-Report Checklist

- [ ] Only requested behavior changed; no refactor or formatting churn.
- [ ] No edits under `extensionBuild/`.
- [ ] No em-dash (U+2014) introduced.
- [ ] No `&&`, `||`, or bash-only syntax in shell commands.
- [ ] Interfaces, config schema, message names unchanged (or change requested and explained).
- [ ] Chrome and Firefox compatibility considered.
- [ ] Required validation level run; audit summary line read when applicable.
- [ ] Final diff inspected.
- [ ] Architectural deviations and trade-offs explained in the final report, not in code comments.
- [ ] Existing utilities and CSS searched and reused; no second implementation or duplicated CSS rule added.
- [ ] Every new listener, timer, observer, port, or injected node has a removal path; double injection is safe.
- [ ] No change-history or fix-narration comments added; every new comment states a non-obvious constraint of the current code.

## 7. Final Report (every task that changes code; Investigation Mode uses 8.8)

Concise and evidence-based. Include:

- What changed and why.
- Validation level and why.
- Commands actually executed (real commands, not intentions).
- Build targets and artifacts checked; actual results including audit summary counts.
- Regressions found and how they were resolved.
- Remaining limitations and unverified behavior (checks not run or not possible).
- A suggested commit message (imperative, one line; body only if the why is not obvious). Change history lives here and in git, not in code comments.
  Omit lengthy deliberation, repeated speculation, and irrelevant findings.

## 8. Investigation Mode (broad analysis requests)

Applies when the user asks for a broad codebase review, audit, analysis, or "find improvements" with no specific change. It does not apply to targeted fix or feature tasks (use sections 2-7). All Hard Rules (section 1) still bind: read-only by default, honesty, shell rules, no generated-file edits. This section changes only how deep to investigate and how to report.

Treat the task as an autonomous engineering investigation. Do not produce a report from first impressions. Do not stop after the first set of findings.

### 8.1 Understand the codebase

- Inspect the project structure. Identify architecture, entry points, core modules, dependencies, and workflows.
- Read the relevant source files. Do not rely solely on filenames or on section 5.
- Section 5 can be stale. Where code and section 5 disagree, trust the code and report the discrepancy.

### 8.2 Build an investigation plan

- Before deep reading, write a checklist of investigation areas. Consider architecture, maintainability, reliability, security, performance, error handling, testing, developer experience, and CI/CD. Adapt the scope to what the project actually contains.
- Starting points for this repo (hypotheses to verify in code, not conclusions): content script to background to server message flow (5.11); trust boundary of `window.message` handlers and other page-supplied data; shared mutable state such as `parserList`; implicit load-order dependencies (5.7); build pipeline and scope sharing (4.4, 5.5); Chrome/Firefox parity; server rate limiting and unchecked responses; user script lifecycle across extension updates; Electron and forked server process lifecycle; config and storage integrity; CI coverage gaps.
- Track each item as open, in progress, done, or blocked (with the reason). Keep the checklist in working notes or the plan tool. Do not create files in the repo for it unless asked.

### 8.3 Investigate recursively

- Trace function calls, data flows, dependencies, and execution paths end to end (for example content script, background, server, Discord).
- Follow references across related files. Prefer complete execution paths over isolated snippets.
- Examine edge cases and failure scenarios: timeouts, retries, missing or malformed responses, partial writes, concurrent updates, extension update or restart, background suspension, server unavailable.
- When a finding reveals another potential issue, add it to the checklist and expand the investigation.
- Do not re-inspect the same code without a specific question (4.6).

### 8.4 Verify findings

- Inspect the actual implementation. Check existing tests and coverage (only `npm run test:audit` exists; areas with no automated check are themselves worth noting).
- Run safe, relevant validation when appropriate: `npm.cmd run lint:strict`, `npm.cmd run prettier:check`, `npm.cmd run test:audit`, and `node scripts/auditScopes.js` against an existing build.
- Builds are not read-only: `steps/prefixCss.js` rewrites CSS in `extension/` in place (5.5). Run a build only when the evidence needs it, then run `git status` and report any source changes the build caused.
- Use the smallest experiment that confirms or rejects a hypothesis (4.6).
- Label each finding per 4.7. Confirmed issues carry implementation-level evidence. Potential risks are "Suspicious pattern". Speculative items are "Unverified", with what would verify them.
- Never report an issue based solely on assumptions. Known baseline audit notes (4.4, 5.5) are not findings by themselves.

### 8.5 Evaluate impact

- Assess severity, likelihood, affected components, and consequences.
- Look specifically for duplicated logic, hidden coupling, race conditions, data loss risks, inconsistent state, and missing validation.

### 8.6 Prioritize

Classify each finding and give the technical reason for the classification:

- Critical: confirmed security exploit, data loss or corruption, or a broken core flow with wide impact.
- High: confirmed defect with significant user or reliability impact, or a likely failure under realistic conditions.
- Medium: confirmed defect with limited impact, or a maintainability or robustness risk that will likely cause defects.
- Low: minor issue, polish, or developer-experience improvement.

### 8.7 Research rules

- Do not optimize for the shortest investigation. Do not stop just because an initial report could be written.
- Do not modify project files unless explicitly requested. Recommendations are not implemented in this mode.
- Never invent findings. Never claim a check passed unless it was run this session and its output read; otherwise say "not run" and why.
- Shell rules in section 1 apply to every command.

### 8.8 Completion criteria and report

Before the final report, confirm:

- All major architectural components were inspected.
- Important workflows were traced end to end.
- Relevant error handling and edge cases were examined.
- Every reported finding has implementation-level evidence.
- No checklist item is open. Each is done, or blocked with a documented reason.
- The last expansion pass added no new areas.

If any item fails, continue investigating or document it as a gap. Then produce a comprehensive, prioritized technical improvement report instead of the section 7 format:

- Summary: scope covered, counts per severity.
- Findings by severity. Each: ID, severity with reason, 4.7 label, files and locations, evidence, impact, recommended action.
- Checks: commands actually run with results, and checks not run with reasons.
- Coverage: areas inspected, and investigation gaps still unresolved.
- Discrepancies between this file and the code.
