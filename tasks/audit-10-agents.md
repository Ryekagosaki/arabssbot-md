# Audit Registry — 10 Agent Parallel Session

**Scope**: Phase 3 App Screens (Task 5–8 + Checkpoint Complete) — `apps/web/**` only. No bot, packages, orchestrator, Prisma, auth/payment logic, security fixes.

---

## 10 Agent Table

| Agent | Role | Exclusive Files | Tasks | Acceptance (verifiable) | Verifier |
|-------|------|-----------------|-------|-------------------------|----------|
| 1 | Arsitek (read-only) | `CONSTRAINTS.md`, `AGENTS.md`, `tasks/plan.md`, `tasks/design-contract.md` | Review decisions, guard scope, flag drift | Cross-ref code vs contracts; report in Agent 9 | Agent 9 |
| 2 | Landing | `apps/web/src/app/page.jsx`, `apps/web/src/app/page.module.css` (new), `apps/web/src/components/DeepScrollStage.jsx`, `apps/web/src/components/DeepScrollStage.module.css`, `apps/web/src/app/globals.css` (tokens only) | Polish landing to final; visual regression 5 breakpoint; CDP console clean | `npm run build` ✓, `check-floor` ✓, `check-web-runtime` ✓, CDP 320/390/768/1024/1440: 0 overflow, `--depth` continuous, reduced-motion static | Agent 8 |
| 3 | Login | `apps/web/src/app/login/page.jsx`, `apps/web/src/app/login/login.module.css` (new) | UX states: tabs, error/loading/disabled, 2-col desktop / 1-col mobile, focus ring | Build ✓; submit flow unchanged; 390px no overflow; keyboard nav | Agent 8 |
| 4 | Dashboard | `apps/web/src/app/dashboard/page.jsx`, `apps/web/src/app/dashboard/dashboard.module.css` (new) | Header status, Jadibot form scan-able, instance/plan/transaction states (empty/loading/error), SSE log, stop confirm UI | Build ✓; fetch error state renders; 390px no overflow | Agent 8 |
| 5 | Commands | `apps/web/src/app/commands/page.jsx`, `apps/web/src/app/commands/commands.module.css` (new) | Search + filter kategori; empty state; keyboard-friendly; mono command list mobile | Build ✓; search "sticker"/"ytmp3"; filter works; 390px | Agent 8 |
| 6 | Admin | `apps/web/src/app/admin/page.jsx`, `apps/web/src/app/admin/admin.module.css` (new) | Stat cards, package form, worker list consistent; destructive action confirm UI | Build ✓; 390px no overflow | Agent 8 |
| 7 | Web-API Terbatas | `apps/web/src/app/api/commands/route.js`, `apps/web/src/app/api/dashboard/route.js` (read-only adjust if needed) | Ensure `/api/commands` returns count+kategori+commands; `/api/dashboard` shape for UI | `curl /api/commands` → 200 + JSON shape; `curl /api/dashboard` (auth) → 200/401 not 500 | Agent 8 |
| 8 | Tester | `tasks/qa-report-10-agents.md` (owner) | Serial verify each agent: run build/floor/runtime + CDP checklist + a11y keyboard/focus/contrast | All commands exit 0; QA report written with evidence per agent | Agent 9 |
| 9 | Reviewer (read-only) | All `apps/web/**` changed files; `tasks/qa-report-10-agents.md` | Final cross-review: logic, edge cases, a11y, security (injection/authz/SSRF), perf, rollback | Sign-off or block with specific findings | — |
| 10 | Docs (this agent) | `tasks/todo.md`, `tasks/audit-10-agents.md` | Track status from **verified evidence only**; no fake numbers; log drift vs contracts | Audit file complete; todo.md updated with BERLANGSUNG/SELESAI/TIDAK TERVERIFIKASI | Agent 9 |

---

## Super-Strict Rules (Ringkas)

1. **Status hanya dari bukti**: `SELESAI` (command/diff nyata), `BERLANGSUNG` (agent belum lapor final), `BELUM`, `TIDAK TERVERIFIKASI`. Agent paralel belum selesai = `BERLANGSUNG`, **jangan centang**.
2. **No destructive git**: `git diff` sebelum edit; backup `/tmp/opencode/todo.md.bak` sebelum edit >20 baris; max ~100 baris/increment.
3. **Konstanta kontrak**: `499 command / 10 kategori`, CTA `/login` & `/commands`. Kode berubah dari kontrak → catat di `audit-10-agents.md` sebagai **temuan drift**, **jangan** ubah `design-contract.md` (read-only).
4. **Traceability**: Setiap baris status merujuk `file:line` atau `command`.
5. **Konflik todo ↔ kode**: Laporkan di `audit-10-agents.md`, jangan tebak pemenang.

---

## Dependencies

- **Agent 8 (Tester) serial**: Verifies Agent 2→3→4→5→6→7 in order. Next agent only starts after Agent 8 signs off previous.
- **Agent 2 owns `globals.css`**: Only Agent 2 may edit tokens/globals. Agents 3–6 **dilarang** menyentuh `globals.css` or `tailwind.config.js`.
- **Agent 7 read-only on APIs**: Only adjust response shape if needed for UI; no auth/payment logic changes.
- **Agent 1 & 9 read-only**: They review, do not implement.

---

## Out-of-Scope (Fase Ini)

- `src/**` (bot core)
- `packages/**` (shared libraries)
- Orchestrator service / background workers
- Deploy / Docker / production infra
- Prisma schema / migrations
- Auth / payment logic (NextAuth, Tripay, bcrypt)
- Security fixes (user explicitly disabled; Agent 1/7/9 may **audit & report only**)

---

## Official Verification Commands (Checklist)

Run in order; each must exit 0 before next agent starts:

```bash
# 1. Floor checks (no new suppressions, motion/transparency gates)
cd /home/Puki/arabsBot && node scripts/check-floor.mjs

# 2. Build web (0 compile error)
cd /home/Puki/arabsBot/apps/web && npm run build

# 3. Runtime HTTP (/, /login, /commands → 200; protected → 401/redirect)
cd /home/Puki/arabsBot && node scripts/check-web-runtime.mjs

# 4. Unit/integration tests (if any)
cd /home/Puki/arabsBot && npm test

# 5. Full check (if defined)
cd /home/Puki/arabsBot && npm run check
```

**CDP Visual Regression (Agent 2 + Agent 8)** — requires Chrome DevTools MCP:
- Viewports: 320, 390, 768, 1024, 1440
- Checks: 0 horizontal overflow (`documentElement.scrollWidth <= clientWidth`), `--depth` interpolates continuously on scroll (not discrete), reduced-motion → camera hidden + chapters static, 0 console errors.

**Accessibility (Agent 8 checkpoint)**:
- axe-core critical/serious: 0 (or manual keyboard/focus/contrast if unavailable)
- 100% interactive elements have visible focus ring; logical tab order

---

## Drift Log (append-only)

| Date | Agent | File | Finding | Contract Reference |
|------|-------|------|---------|-------------------|
| — | — | — | — | — |