# Leads by Isha — notes for Claude

## Working with me
- Don't commit, push or deploy unless I ask.
- Branches: `main` is for work and local testing only (`npm run dev`); pushes there run CI but deploy nothing. `production` is live: Netlify publishes the website from it and GitHub Actions deploys the API to the VPS. To release, I merge `main` into `production`. Never push to `production` unless I say so. Netlify branch deploys should be off; if they're on, a `main` preview would hit live data.
- API hosting: live `/api` goes from Netlify (signed proxy) to the Hostinger VPS at `leads-api.sovirtechnologies.in`; `production` pushes that touch `backend/` or `deploy/` deploy the API via GitHub Actions (`deploy-api.yml`). See `docs/decisions/ADR-001-api-on-vps.md`.
- The VPS also hosts other sites and other users' PM2 apps. Only ever touch the `isha` user, `~isha/isha-leads`, its PM2 and the `isha-leads-api` Nginx site. Never change shared things (firewall, SSH config, packages, Node, other sites) without my go-ahead.
- Secrets live only in `.env`, which I fill in myself. Never use the real admin password on the live site; test locally with `USE_MEMORY_DB=1` and made-up accounts.

## Local testing gotchas
- Layout: `frontend/` (Next.js static export) and `backend/` (Express), as npm workspaces. Run root scripts from the repo root.
- The `isha-pwa-preview` server (port 4173) serves `frontend/out` (run `npm run build` first) and proxies `/api` to port 5000, so the API must be running too: `cd backend` then `USE_MEMORY_DB=1 ... node src/index.js`.
- C: is nearly full. Keep caches on D: (npm cache is `D:\dev-cache\npm-cache`; set `TMP`/`TEMP` to `D:\dev-cache\tmp` for builds). The test database binary lives in `node_modules/.cache/mongodb-memory-server`.
- After a rebuild, the old service worker keeps serving the previous build: unregister service workers and clear caches, then reload.

## Skills
When I say "use the skills in CLAUDE.md": find the rows below that match the task, load each skill with the Skill tool before starting that part, and tell me at the end which ones you used.

Skills come from the `voltex-skills` plugins on this PC. Inventories that mention `~/workspace/custom-skills`, `muse.skill_search`, `madetoscale-top15`, `modern-web-guidance` or `context7` describe another machine; none of those exist here.

**Spine: superpowers.** `agent-skills-addy` is only used for the topics superpowers doesn't cover (security, performance, API design, launch), never for its own workflow.

Order for any feature or change:
1. Understand and brainstorm: `superpowers:brainstorming` (`mattpocock-skills:grilling` to stress-test a plan)
2. Plan: `superpowers:writing-plans`
3. Build test-first: `superpowers:test-driven-development`, keeping the change small with `ponytail:ponytail`
4. Debug: `superpowers:systematic-debugging`
5. Review: `ponytail:ponytail-review` or `superpowers:requesting-code-review`
6. Finish: `superpowers:verification-before-completion`, then check it in the browser preview

| Task | Skills |
|---|---|
| New feature | the order above |
| Bug or "something's wrong" | `superpowers:systematic-debugging`, then `superpowers:test-driven-development` for the fix |
| UI, layout, new screen | `emilkowalski-skills:apple-design`, `agent-skills-addy:frontend-ui-engineering`; design judgement: `ui-ux-pro-max-skill:ui-ux-pro-max`, `taste-skill:design-taste-frontend` |
| Feels like a website on the phone / PWA polish | `emilkowalski-skills:mobile-native` |
| Animation and motion | `emilkowalski-skills:animate`, `emilkowalski-skills:improve-animations`, `emilkowalski-skills:animation-performance` |
| Check UI against worst-case data (long names, empty lists) | `emilkowalski-skills:break-ui` |
| UI review against web guidelines | `vercel-agent-skills:web-design-guidelines` |
| React code quality and speed | `vercel-agent-skills:react-best-practices`, `vercel-agent-skills:composition-patterns` |
| Slow pages or slow API | `agent-skills-addy:performance-optimization` |
| New or changed API endpoint | `agent-skills-addy:api-and-interface-design` |
| Database model changes | `mattpocock-skills:domain-modeling` |
| Security check (login, uploads, permissions) | `security-audit-skill:security-audit`, `agent-skills-addy:security-and-hardening` |
| Clean up or simplify code | `archify:simplify-codebase`, `agent-skills-addy:code-simplification` |
| Whole-project health check | `ponytail:ponytail-audit` |
| Tests: what to test, slow or flaky tests | `archify:test-value` |
| Architecture or flow diagrams | `archify:archify` |
| README, docs, decisions | `agent-skills-addy:documentation-and-adrs` |
| Before going live | `agent-skills-addy:shipping-and-launch` |
| Commit, branch, pull request | `superpowers:finishing-a-development-branch`, `mattpocock-skills:pr` |
| Logo or brand marks | `logo-design-skill:logo-design` (plugin is off; ask me to turn it on) |

Not used for this project: video (`remotion-skills`, `hyperframes`, `ai-video-editor-cooked`, `voicestudio`), marketing and SEO (`marketingskills`, `claude-seo`, `geo-seo-*`, `firecrawl-workflows`), `career-ops`, `brag`, `hypit`, scraping (`agent-reach`, `scrapling`), `ifixai` (this app has no AI agent), `gstack` (needs its own browser setup), `caveman` and `claude-mem` (they change how sessions work). Offensive security (`strix`, `obscura`) only with my go-ahead naming the target.
