# ArabssBot Web UI/UX Tasks

## Baseline unblock (done)
- [x] Install dependency `apps/web` (115 paket) + pin Prisma CLI 5.22.0
- [x] Perbaiki 4 import `packages/shared/*` yang salah depth (compile blocker)
- [x] Tambah `scripts/generate-prisma.mjs` + generate client
- [x] Gate: `scripts/check-floor.mjs`, `scripts/check-web-runtime.mjs`
- [x] Server verifikasi di port 3010 (port 3000 dipakai project lain)

## Phase 1: Foundation
- [x] Task 1: Tokens + global style + font — `apps/web/src/app/globals.css`, `apps/web/src/app/layout.jsx`, `apps/web/tailwind.config.js`
- [x] Task 2a: Shared UI primitives — `apps/web/src/components/ui/index.jsx`
- [x] Task 2b/c: DeepScrollStage JSX + module CSS — `apps/web/src/components/DeepScrollStage.jsx`

## Checkpoint: Foundation
- [x] Build/inspeksi token & fallback motion/transparency

## Phase 2: Landing
- [x] Task 3: Rebuild `/` sebagai brutal-glass product story — `apps/web/src/app/page.jsx`
- [x] Task 4: Command proof data-driven — `apps/web/src/components/CommandProof.jsx`, `/api/commands`

## Checkpoint: Landing
- [x] Render 1440/1024/768/390; scroll stage depth aktif; reduced-motion statis; CTA valid; 0 console error
- [x] Fresh-context review: 4 temuan diperbaiki (payload guard, protected-route gate, step reset, floor token gate)

## Revisi 2: Anti-slop + 3D deep scroll
- [x] Kontrak desain + copy sheet — `tasks/design-contract.md`
- [x] CSS 3D tunnel: kamera damped rAF, 4 plane berkedalaman, grid floor, tilt scroll — `DeepScrollStage.jsx/.module.css`
- [x] Hero satu layar, command UI data-driven, close type-led — `page.jsx`, `CommandProof.jsx`, `globals.css`
- [x] Skip link, focus ring, 44px tap target, url metadata — `layout.jsx`, `globals.css`
- [x] Verifikasi: build/floor/runtime/CDP 320-1440 + interaksi keyboard/kategori
- [x] Fresh-context review: 4 temuan diperbaiki (brand, reset motion state, kontrak, selector gate)
- [x] Gate skill: `GATE: ERROR` — Chrome/Chrome DevTools MCP tidak ditemukan; **tidak tercek**: visual regression 5 breakpoint (CDP overflow check), console error runtime CDP, `--depth` interpolasi kontinu di browser nyata. Verifikasi fallback: `npm run build` ✓, `check-floor` ✓, `check-web-runtime` ✓, slop scan ✓, kontrak konsistensi ✓.

## Riset mendalam + implementasi (4 sumber kelompok)
- [x] 3D deep scrolling: MDN scroll timelines/perspective/translateZ, ZhuoQi pinned scene + reading line, King Bon "journey" + sticky + culling, Polyflow 3 layer, Codrops plane depth + bounds — `tasks/design-contract.md`
- [x] Neobrutalism: NN/g + Alex Mayhew — border tebal, hard shadow tanpa blur, radius 0, tipe mono/sans, palet 3–4, noise tipis
- [x] Glassmorphism: MDN/Figma/NN-g/web.dev — WCAG 4.5:1/3:1, glass surface sekunder, solid fallback, GPU cost
- [x] Big scene: chapter aktif dari reading line 55%, rAF stop saat konvergen & di luar viewport, depth clamp — `DeepScrollStage.jsx`
- [x] Sistem brutal: radius 0, border 3px, grain overlay, @supports + -webkit fallback — `globals.css`, `tailwind.config.js`
- [x] Verifikasi ulang: build/floor/runtime/CDP 320–1440 + interaksi (active 1→2)

## Phase 3: App Screens
- [ ] Task 5: Login UX states — `apps/web/src/app/login/page.jsx`, `login.module.css`
- [ ] Task 6: Dashboard UX polish — `apps/web/src/app/dashboard/page.jsx`, `dashboard.module.css`
- [ ] Task 7: Commands explorer UX — `apps/web/src/app/commands/page.jsx`, `commands.module.css`
- [ ] Task 8: Admin panel UX polish — `apps/web/src/app/admin/page.jsx`, `admin.module.css`

## Checkpoint: Complete
- [ ] satu sistem UI; `npm run build` di `apps/web`; tanpa perubahan security/backend
