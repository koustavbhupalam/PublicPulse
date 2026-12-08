# Public Pulse

A centralized platform for monitoring and rating public services:
**Report → Rate → Track → Escalate → Resolve.**

Citizens report issues (with photo and map pin) and rate services. The **Public Pulse Engine** routes every complaint by **location, department and severity** to the responsible officer, and escalates it when the SLA is missed. Authorities update and resolve complaints. Admins manage users, routing rules and services, and everyone can see live performance analytics.

| Layer | Tech |
|---|---|
| Frontend | React 18 (Vite), React Router, Tailwind CSS v4, Recharts, React-Leaflet (OpenStreetMap), lucide-react |
| Backend | Node.js, Express 5, JWT auth, Multer uploads |
| Database | Supabase Postgres (`pg`, plain SQL, row-level security on every table); PGlite for tests and offline mode |
| Services | Leaflet/OSM maps, local image storage, in-app notifications, SLA escalation job |

## Run it

Prerequisites: Node 22.9+ and a Supabase project (the free tier is enough).

```bash
npm run install:all                 # installs root, server and client
cp .env.example server/.env        # then set DATABASE_URL and JWT_SECRET
npm run db:check --prefix server    # optional: confirms Supabase is reachable, lists tables
npm run seed                        # creates the tables and loads the demo city (clears Public Pulse tables)
npm run dev                         # API http://localhost:5000 + web http://localhost:5173
```

`DATABASE_URL` comes from Supabase: **Connect → Session pooler → URI**, with your database password filled in. The API creates its tables on start (`server/db/schema.sql`), so no manual SQL is needed. Tables have row-level security enabled with no policies, so the public Supabase API (publishable key) cannot read them; only the Express server can.

**Offline fallback** (no Supabase or no internet): `npm run build`, then `npm run demo --prefix server`, then open http://localhost:5000. This mode runs the same SQL on an in-process Postgres (PGlite), seeded on start, and resets on every restart.

Tests: `npm test`. These are 18 offline API, routing and database tests that run on an in-process Postgres (PGlite).

### Demo accounts (password `Pulse@123`)

| Role | Email | Notes |
|---|---|---|
| Citizen | `citizen@pulse.dev` | Aarav, Hazratganj |
| Authority | `roads.officer@pulse.dev` | Roads Officer, whole district |
| Authority | `roads.gomti@pulse.dev` | Roads Officer, Gomti Nagar ward only |
| Escalation | `sdm@pulse.dev` | SDM / DM |
| Authority | `health.officer@pulse.dev`, `municipal.officer@pulse.dev`, … | one per department |
| Admin | `admin@pulse.dev` | |

The login page has one-click demo buttons.

## Demo script (about 5 minutes)

1. **Landing page.** Show the problem and the solution, the three sides, the engine and the 10 service categories with live counts.
2. **Transparency.** Show the KPIs (complaints, resolution rate, average resolution time, average rating), complaints by service, the hotspot map and the best and worst rated services.
3. **Citizen.** Log in as `citizen@pulse.dev`, then open *Report issue*:
   - Pick Roads and Pothole.
   - Add a title and a photo, and set severity High.
   - Click the map near Alambagh.
   - Submit. A toast shows the complaint code and that it was routed to the Roads Officer. The detail page shows the 5-step lifecycle and the timeline.
4. **Location factor.** Report another pothole pinned in Gomti Nagar. It goes to the ward officer, Neha Srivastava.
5. **Authority.** Log in as `roads.officer@pulse.dev`, open the inbox and the new complaint, click *Start work* and then *Mark resolved* with a note.
6. **Citizen again.** The bell shows the notifications. Rate the resolution, then go to *Rate services* and give a service stars and a review.
7. **Admin.** Log in as `admin@pulse.dev`:
   - Open *Routing rules* to show the slide-7 hierarchy. *Test a route* shows Mid-day meal → Education → MDM Officer → District Authority.
   - Edit an SLA.
   - Open *Users* and create an officer.
   - *Overview* has *Run SLA escalation*. Overdue complaints jump to the escalation authority, for example SDM / DM.
8. **Severity factor.** Submit a **Critical** complaint as the citizen. It is escalated straight away (badge *Escalated L1*).

Tip: the background escalation job runs every 60 s. To trigger escalation by hand during the demo, set `ESCALATION_INTERVAL_MS=3600000` in `server/.env`.

## How routing works

`server/src/services/routingEngine.js`:

1. **Department.** It finds the active `RoutingRule` for the category. A rule for the same sub-type or a narrower jurisdiction (ward > district > state) wins.
2. **Location.** It picks the authority whose designation equals the rule's `primaryRole` and whose jurisdiction covers the complaint. A ward-level officer beats a district-level one, and ties go to the officer with the fewest open complaints.
3. **Severity.** It sets `slaDueAt` from the rule's SLA hours. Critical complaints also notify the `escalationRole` immediately.
4. **Escalation.** `escalationJob.js` escalates open complaints whose SLA has passed. It assigns the escalation authority, adds a timeline entry, notifies everyone involved and starts a new SLA window. There are at most 2 levels.

Every step is written to `ComplaintUpdate`, which is the audit trail shown as the timeline.

## API (all under `/api`)

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register` (citizens only), `POST /auth/login`, `GET /auth/me` |
| Complaints | `POST /complaints` (multipart, routes immediately), `GET /complaints` (scoped by role, with filters), `GET /complaints/:id` (with timeline), `PATCH /:id/status`, `PATCH /:id/assign`, `POST /:id/escalate`, `POST /:id/feedback` |
| Services and ratings | `GET/POST/PATCH/DELETE /services`, `POST /ratings` (one per citizen per service) |
| Routing | `GET/POST/PATCH/DELETE /routing-rules`, `POST /routing-rules/preview` |
| Users | `GET/POST/PATCH /users` (admin) |
| Analytics | `GET /analytics/overview` (public), `GET /analytics/mine`, `POST /analytics/run-escalation` |
| Other | `GET /notifications`, `PATCH /notifications/read-all`, `GET /meta`, `GET /health` |

## Data model

The model follows the deck's entities: **Users** (citizen, authority or admin, with designation and jurisdiction), **Services**, **Ratings**, **Complaints**, **RoutingRules** (category → department → jurisdiction → officer → escalation) and **ComplaintUpdates** (status history). It also has **Notifications** and a **Counter** that generates codes like `PP-2026-0001`.

## Project layout

The project follows the [vibe-kit](https://github.com/IshanRaj-wins/vibe-kit) harness:
- `CLAUDE.md` and `AGENTS.md`: workflow and coding rules
- `docs/` and `docs/agent/`: plan, acceptance criteria, progress, decisions and handoff
- `.claude/`: hooks, skills and agents
- `scripts/gate.mjs` and CI

The app itself is in `server/` and `client/`. The original deck is in `pitch/`.

## Future scope (from the deck)

GPS auto-capture, AI categorisation and priority, image analysis (potholes, garbage), SMS and email notifications, a mobile app, and cross-area analytics over time.
