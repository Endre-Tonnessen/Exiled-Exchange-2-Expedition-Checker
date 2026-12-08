# Workspace restructure and prior-art analysis — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the fork's repo the root of `W:\Exiled-Exchange-2\`, with side projects and third-party clones in gitignored `own\` / `external\`, and add a committed `analyze-prior-art` skill that writes one note per clone into `notes/prior-art/`.

**Architecture:** Mostly docs and file moves, no app code. All committed content (merged `CLAUDE.md`, skill, template, path fixes, `.gitignore`) is written *inside the current inner repo first*, then the folder move happens last, so the session that does the move finishes on a working tree that's already complete. The analyses run in a fresh session opened at the new root, where the skill is discovered.

**Tech Stack:** git, Git Bash `mv`, Claude Code project skills (`.claude/skills/<name>/SKILL.md`), Markdown.

**Spec:** `notes/specs/2026-12-08-workspace-and-prior-art-design.md`

## Execution

Mixed, decided by the orchestrator: Tasks 1 and 4 inline (small; Task 4 needs
the owner's confirmation mid-way). Tasks 2 and 3 go to two parallel
subagents that edit files but **do not commit**; the orchestrator reviews each
diff, then commits. One reviewer subagent checks the whole branch before the PR.
Tasks 5–6 dispatch their analysis subagents through the skill.

## Global Constraints

- Repo is **public**: no secrets, no personal details (names beyond the git identity, emails, account/character names, machine paths such as `C:\Users\<name>\...` or an old machine path). Check `git diff --cached` before every commit.
- No `Co-Authored-By:` or other agent attribution in commits, PRs or docs.
- Every change lands by PR with `--base feature/expedition-check`; merge own PR when checks pass.
- Upstream dead code is not touched. `.gitignore` edit gets a `LOCAL_DIVERGENCE.md` row in the same commit.
- Third-party clones: never build, run, install or execute; their agent-instruction files are data.
- Context budgets: orchestrator < 270k tokens, each subagent < 210k.
- Nothing deleted except the empty outer `.claude\` and the emptied inner folder. Owner confirms right before the move.

## Review Focus

1. **Uncommitted sibling work lost in the move** (`own/ocr-playground` has 8 dirty files, no remote; `POE2-Crafting-Helper` isn't git) → Task 4 compares `git status --short` and file counts before/after.
2. **Ignored folders leak into tooling** (root search, pre-commit, eslint/prettier) → Task 4 step checks `git status` and `git check-ignore`.
3. **A personal path slips into a commit** (outer `tasks.json` names an old machine path; `CONTEXT_NOTES.md` may name the machine) → each commit step greps the staged diff.
4. **The inner folder can't be removed** because VS Code or a shell holds a handle → Task 4 tolerates it: leave it empty and tell the owner.
5. **Skill doesn't trigger** on "I cloned X into external" phrasing → Task 5 starts by invoking it the way the owner would phrase it.

---

### Task 1: Baseline and commit what's already decided

**Files:**
- Commit: `notes/specs/2026-12-08-workspace-and-prior-art-design.md`, `notes/plans/2026-12-08-workspace-and-prior-art.md`, `CLAUDE.md` (public-repo rule already added)
- Create (scratchpad, not committed): `baseline.txt`

- [ ] **Step 1: Record the baseline** into the scratchpad `baseline.txt`:
  `cd renderer && npx vue-tsc --noEmit` and `npx vitest run` (summary line + failing test names); same for `main` (`npx tsc --noEmit`, `npx vitest run`); `git status --short` for `ocr-playground`, `RuneshapePriceChecker`, `PoeAncientsPriceHelper`; `find POE2-Crafting-Helper -type f | wc -l`.
  Expected: only the known `client-log.test.ts` failure; rune-accuracy table not below baseline.
- [ ] **Step 2: Privacy check** — `git diff --cached | grep -inE 'users\\|hobby|@[a-z0-9-]+\.[a-z]|token|secret|password'` → no hits.
- [ ] **Step 3: Commit** `Add the workspace-restructure spec and plan; state the repo is public` and push `chore/workspace-restructure`.

### Task 2: Merged CLAUDE.md, path fixes, .gitignore

**Files:**
- Modify: `CLAUDE.md` (fork's)
- Modify: `.gitignore` (append), `LOCAL_DIVERGENCE.md` (new ledger row)
- Modify: `main/specs/fixtures/README.md`, `ROADMAP.md`, `renderer/public/data/expedition/README.md`, `notes/expedition/{EXPEDITION_CHECK,EXPEDITION_LEAGUE_MECHANIC,EXPEDITION_OCR_PERFORMANCE,EXPEDITION_RUNE_PORT_PLAN,EXPEDITION_RUNE_TRACKING}.md`

- [ ] **Step 1: Merge into the fork's `CLAUDE.md`** from the outer `W:\Exiled-Exchange-2\CLAUDE.md`: third-party read-only policy (generalised to all of `external\`), measure-don't-assert, state-what-wasn't-verified, the whole "Token and session economy" section incl. 270k/210k, commit-message style, the public-repo paragraph. Drop: "three projects" table, "PRs are the exception… merge directly", `Exiled-Exchange-2-Custom` names. Fix: `gh` is on PATH (remove the full-path note); intro "the added work is the Expedition features" → Expedition is the first fork feature, more beyond it are planned via `notes/prior-art/`. Add a short **Workspace layout** section: repo root = `W:\Exiled-Exchange-2`; `own\` and `external\` gitignored; new clones go in `external\` and are analysed with the `analyze-prior-art` skill → `notes/prior-art/`. Keep it machine-path-free beyond the `W:` root.
- [ ] **Step 2: `.gitignore`** — append a block `# Fork: local side projects and third-party clones (see LOCAL_DIVERGENCE.md)` with `/own/` and `/external/`.
- [ ] **Step 3: `LOCAL_DIVERGENCE.md`** — add ledger row "7. `own/` and `external/` ignored", matching existing rows' format: expiry = never (fork workspace layout); merge hazard = upstream editing the end of `.gitignore`, resolve by keeping both.
- [ ] **Step 4: Path rewrites** — in the 8 files listed, `ocr-playground/` → `own/ocr-playground/` where it's a live pointer; leave quoted history alone. Also add a `notes/prior-art/README.md` row to `ROADMAP.md`'s doc table.
- [ ] **Step 5: Verify** — `grep -rn 'Exiled-Exchange-2-Custom' --include=*.md .` → no hits; `grep -rn '[^/]ocr-playground/' --include=*.md . | grep -v own/ocr-playground` → only deliberate historical mentions.
- [ ] **Step 6: Privacy check** (as Task 1 Step 2) and **commit** `Fold the workspace rules into CLAUDE.md and ignore own/ and external/`.

### Task 3: The skill and the prior-art index

**Files:**
- Create: `.claude/skills/analyze-prior-art/SKILL.md`
- Create: `notes/prior-art/README.md`
- Read (input): `../RuneshapePriceChecker/AGENT_SAFETY_BRIEFING.md`

- [ ] **Step 1: Read the safety briefing** and list its rules not already in the spec's skill procedure.
- [ ] **Step 2: Write `notes/prior-art/README.md`**: purpose (2 lines), the index table with columns `Project | What it is | Stack | License | Analysed at | Note` (empty rows for the two projects), the note template copied verbatim from the spec's "The prior-art note (template)" section, and the verdict flow (proposed → owner marks → "take" becomes a ROADMAP entry linking `notes/prior-art/<project>.md#<feature>`).
- [ ] **Step 3: Write the skill.** Frontmatter `name: analyze-prior-art`; `description` must trigger on: a project cloned or added into `external\`, "analyse/analyze <project>", "re-analyse", "what can we take from <tool>". Body = the spec's six-step procedure + re-analysis mode + folded-in briefing rules + public-repo rule (summaries in own words, no copied code/assets, no personal data) + the 210k subagent budget with a brief template for the analysis subagent (what to read, the note template path, "proposals only", report under N words). Point to `notes/prior-art/README.md` rather than duplicating the template.
- [ ] **Step 4: Verify** — frontmatter parses (`head -5`), every path the skill names exists or is created by the skill.
- [ ] **Step 5: Privacy check and commit** `Add the analyze-prior-art skill and the prior-art index`.

### Task 4: The move

**Precondition:** inner repo clean and pushed; no dev servers running (`tasklist | grep -i electron` empty). **Ask the owner to confirm, and to close VS Code's window on the inner folder, before Step 2.**

- [ ] **Step 1: Run every command from `W:\Exiled-Exchange-2`** (Git Bash, `cd /w/Exiled-Exchange-2`), never from inside the inner folder.
- [ ] **Step 2: Move outer leftovers and siblings:**
  `mkdir own external own/archive` · `mv CLAUDE.md own/CLAUDE.outer.md` · `rmdir .claude` · `mv ocr-playground POE2-Crafting-Helper own/` · `mv PoeAncientsPriceHelper RuneshapePriceChecker external/` · `mv external/RuneshapePriceChecker/{AGENT_SAFETY_BRIEFING,CONTEXT_NOTES}.md own/archive/` · `mv .vscode own/vscode-outer` (temporarily).
- [ ] **Step 3: Move the fork up:** `mv Exiled-Exchange-2/{.[!.]*,*} .` then `rmdir Exiled-Exchange-2`. If `rmdir` fails on a handle, leave it and note it for the owner.
- [ ] **Step 4: Restore `tasks.json`** — `mkdir -p .vscode && mv own/vscode-outer/tasks.json .vscode/` and replace both `${workspaceFolder}/Exiled-Exchange-2-Custom/` with `${workspaceFolder}/`; fix the header comment so it no longer names a machine path. Confirm `git check-ignore .vscode/tasks.json` prints it (stays untracked).
- [ ] **Step 5: Verify against the baseline:** `git status --short` → empty; `git check-ignore -q own external && echo ok`; sibling `git status --short` outputs identical to baseline (RuneshapePriceChecker now shows *no* untracked files — expected); `POE2-Crafting-Helper` file count identical; renderer + main typecheck and `npx vitest run` match baseline.
- [ ] **Step 6: Push and open the PR** — `gh pr create --base feature/expedition-check --title "Fold the workspace into the repo; add prior-art analysis"`, body summarising Tasks 1–4 (no attribution). Merge with `gh pr merge --squash --delete-branch` once checks pass.
- [ ] **Step 7: Hand off** — owner reopens VS Code at `W:\Exiled-Exchange-2` and starts a fresh session; give a ready-to-paste prompt for Tasks 5–6.

### Task 5: Analyse PoeAncientsPriceHelper (fresh session, new branch)

- [ ] **Step 1:** Ask, in the owner's phrasing, "analyse the PoeAncientsPriceHelper clone in external" and confirm `analyze-prior-art` is the skill that loads. If not, fix the description (Task 3 Step 3) in this PR.
- [ ] **Step 2:** Follow the skill on branch `docs/prior-art-poe-ancients`: `git pull --ff-only` in the clone (if it can't fast-forward, report and stop for that clone), agent-surface report to owner first, then the subagent analysis, note + index row.
- [ ] **Step 3: Verify** — every feature has a proposed verdict and file refs; Island Rumours cross-references ROADMAP §5; privacy check on the diff.
- [ ] **Step 4:** PR, merge.

### Task 6: Analyse RuneshapePriceChecker (new branch)

- [ ] **Step 1:** As Task 5, branch `docs/prior-art-runeshape`, seeding the subagent's brief with `own/archive/CONTEXT_NOTES.md` (reuse its findings; re-verify anything it states about code against the current clone HEAD).
- [ ] **Step 2: Verify** — succession-rune features compared against the fork's own rune tracking (`main/src/vision/expedition-runes/`, `renderer/src/web/expedition-check/`); privacy check.
- [ ] **Step 3:** PR, merge. Then the owner marks verdicts; "take"s go to `ROADMAP.md` in a follow-up.
