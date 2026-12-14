# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Record your plan here before editing code.

- Presentation tier decision: Keep route-specific components in `octofit-tracker/frontend/src/components`, use the shared API client for fetch and URL behavior, and render accessible loading, empty, success, and error states.
- Logic tier decision: Keep HTTP request/response handling in `octofit-tracker/backend/src/routes/api.ts` and data validation and aggregation in `octofit-tracker/backend/src/services/octofitService.ts`. Never leak Mongoose cast errors as 500 responses.
- Data tier decision: Keep required fields and reference types in Mongoose schemas, use upsert-based seed fixtures, preserve unrelated records, and reconcile demo membership changes during seeding.
- Activity tracking approach: Validate and convert `userId` and `teamId` before querying; require existing user and team records, type and positive minutes, then store `points` and `occurredAt` as computed activity data.
- Team management approach: Validate a required name and mascot at the model and route levels, default members to an empty array, accept existing member IDs when creating a team, and return team/member IDs to the API.
- Leaderboard approach: Aggregate activity `points` by team, sort totals descending, assign a 1-based rank, and return `teamName`, `totalPoints`, and `rank`.
- Workout suggestions approach: Resolve the user by email, infer a focus from the user's fitness goal or recent activity, select matching workout fixtures, and include a reason that explains the recommendation.

## Test plan

Record the commands you run and what each failure means.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`
  - Result: Passes all 5 cases, including Mongoose validation and seed idempotency.
- API command: `npm run test:api --prefix octofit-tracker/backend`
  - Result: Passes all 4 cases for activities, teams, leaderboard, and workout suggestions.
- Frontend command: `npm test --prefix octofit-tracker/frontend`
  - Result: Passes all 15 presentation cases, including loading, empty, success, error, and seeded-user workout requests.
- Backend build command: `npm run build --prefix octofit-tracker/backend`
  - Result: Passes. This checks TypeScript only and does not validate data or API behavior.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`
  - Result: Passes. This checks TypeScript and Vite bundling but does not establish contract-test behavior.
