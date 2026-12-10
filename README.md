# Lead Management System API
 
REST API for managing sales leads with role-based access (**Admin → Manager → BDE**).
Built with Node.js, Express 5, TypeScript, MongoDB (Mongoose) and Zod.
 
> Living doc: keep the **Status** and **Known issues** sections updated until the next commit/push.
 
---
 
## Table of contents
 
1. [Quick start](#quick-start)
2. [Environment variables](#environment-variables)
3. [Project structure](#project-structure)
4. [Roles and permissions](#roles-and-permissions)
5. [Frontend integration guide](#frontend-integration-guide)
6. [API reference](#api-reference)
7. [Data models](#data-models)
8. [Status / Known issues](#status--known-issues)
 
---
 
## Quick start
 
Requirements: Node.js 18+ and a running MongoDB instance.
 
```bash
npm install
cp .env.example .env     # or create .env using the table below
npm run dev              # tsx watch server.ts
```
 
The server prints `your site listen on http://localhost:<PORT>` once it is up.
On startup it connects to MongoDB and seeds the Admin account from the `ADMIN_*` env vars (skipped if it already exists).
 
| Script          | What it does                    |
| --------------- | ------------------------------- |
| `npm run dev`   | Run with hot reload (`tsx`)     |
| `npm run build` | `tsc` (see known issues)        |
 
---
 
## Environment variables
 
All of these are **required**; the app throws on startup if one is missing.
 
```env
PORT=5000
MONGOOSE_URL=mongodb://127.0.0.1:27017/leadmanagement
 
ACC_JWT_SEC=change_me_access_secret
ACC_JWT_SEC_EX=15m
REF_JWT_SEC=change_me_refresh_secret
REF_JWT_SEC_EX=7d
COOKIE_MAX_AGE=7
 
ADMIN_USERNAME=admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=ChangeMe123
 
FRONTEND_URL=http://localhost:5173
```
 
| Variable                          | Notes                                                                   |
| --------------------------------- | ----------------------------------------------------------------------- |
| `ACC_JWT_SEC_EX` / `REF_JWT_SEC_EX` | JWT expiry strings (`15m`, `1h`, `7d`)                                |
| `COOKIE_MAX_AGE`                  | Refresh cookie lifetime in **days**                                     |
| `FRONTEND_URL`                    | Added to the CORS allow-list (`http://localhost:5910` is always allowed) |
 
---
 
## Project structure
 
```
server.ts                 # entry point, app.listen
src/
  app.ts                  # express setup, CORS, route mounting, DB connect + admin seed
  config/                 # envConfig, dbConfig
  shared/                 # validator/controller middleware, error handler, helpers
  auth/                   # login, refresh, logout, auth + role middleware
  user/                   # user model, CRUD, dashboard, seed
  lead/                   # lead model, CRUD, assign, status flow
  leadlog/                # lead activity log (system + BDE notes)
  types/express.d.ts      # req.user / req.input typings
```
 
Each module follows the same pattern: `routes → centralVelidator (zod) → centralController → service`.
 
---
 
## Roles and permissions
 
| Action                              | Admin | Manager       | BDE            |
| ----------------------------------- | :---: | :-----------: | :------------: |
| Login / refresh / logout            |  ✅   | ✅            | ✅             |
| Create users (Manager/BDE)          |  ✅   | ❌            | ❌             |
| List / view users                   |  ✅ (all non-admin) | ✅ (own BDEs only) | ❌ |
| Update user (`active`)              |  ✅   | ✅ (own BDEs) | ❌             |
| Change user `role`                  |  ✅   | ❌            | ❌             |
| Assign a manager to a BDE           |  ✅   | ❌            | ❌             |
| Delete user                         |  ✅   | ❌            | ❌             |
| Own profile / dashboard             |  ✅   | ✅            | ✅             |
| Create lead                         |  ✅   | ✅            | ✅             |
| List / view leads                   |  all  | own (`managerId`) | own (`bdeId`) |
| Assign lead                         | to a **Manager** | to own **BDE** | ❌     |
| Edit lead details                   |  ❌   | ✅ (own)      | ✅ (own)       |
| Change lead status                  |  ❌   | ❌            | ✅ (own)       |
| Delete lead                         |  ✅   | ❌            | ❌             |
| Add BDE note to lead log            |  ❌   | ❌            | ✅ (own lead)  |
| View lead log                       |  ✅   | ✅ (own)      | ✅ (own)       |
 
**Lead status flow** (BDE only, enforced server-side):
 
```
New → Contacted → Qualified → Won
 ↓        ↓           ↓
Lost     Lost        Lost
```
`Won` and `Lost` are final.
 
---
 
## Frontend integration guide
 
### Base URL
 
```
http://localhost:<PORT>
```
 
Route prefixes: `/auth`, `/users`, `/lead`, `/leadLog` (note the casing).
 
### CORS
 
Allowed origins: `http://localhost:5910` and whatever `FRONTEND_URL` is set to.
`credentials: true` is enabled, so every request from the frontend **must** send credentials:
 
```js
// fetch
fetch(`${API}/auth/login`, { method: "POST", credentials: "include", ... })
 
// axios
axios.create({ baseURL: API, withCredentials: true })
```
 
### Auth flow
 
1. `POST /auth/login` → response has an **access token** (`token`) in the JSON body and sets a **refresh token** as an `HttpOnly` cookie named `RefreshToken`.
2. Send the access token on every protected request:
   ```
   Authorization: Bearer <token>
   ```
3. When a request returns **401** (expired access token comes back as `"jwt expired"`), call `POST /auth/refresh` (no body, cookie is sent automatically) → you get a new `token`, and the refresh cookie is rotated. Retry the original request.
4. If `/auth/refresh` also fails with 401, send the user to the login page.
5. `POST /auth/logout` (with access token) clears the cookie and invalidates the refresh token.
 
Keep the access token in memory (not localStorage). The refresh cookie is `HttpOnly`, so JS can't read it.
 
Cookie details to be aware of in dev: `Secure: true`, `SameSite=Strict`, `Path=/auth`.
So it is only sent to `/auth/*` endpoints, and Safari may refuse `Secure` cookies on plain `http://localhost` (Chrome/Firefox are fine).
 
### Response format
 
Success:
 
```json
{ "success": true, "message": "...", "...dataKey": {} }
```
 
Error (note: key is `status`, not `success`):
 
```json
{ "status": false, "message": "Invalid email or password" }
```
 
| Code | Meaning                                                    |
| ---- | ---------------------------------------------------------- |
| 400  | Validation failed (first Zod error message is returned) or bad request |
| 401  | Missing / invalid / expired token, bad credentials         |
| 403  | Role not allowed, or lead/user is not yours                |
| 404  | Not found (also used when a manager asks for someone else's BDE) |
| 409  | Duplicate user / lead                                      |
| 500  | Unexpected server error                                    |
 
### Conventions
 
- All IDs are MongoDB ObjectId strings. Invalid IDs → `400 "Invalid ID"`.
- Populated references come back as `{ "_id": "...", "username": "..." }` (or `null`).
- Passwords and refresh token hashes are never returned.
- Pagination query params: `page` (default `1`), `limit` (default `20`, max `100`). Paginated responses include `page`, `limit`, `totalPages` and a total count.
- Search (`search`, and lead `source`) is a case-insensitive "contains" match.
- Send real JSON booleans for `active` in `PATCH /users/:id` (see known issues).
 
---
 
## API reference
 
🔒 = needs `Authorization: Bearer <accessToken>`.
 
### Auth: `/auth`
 
| Method | URL             | Auth                        | Body                | Success response data |
| ------ | --------------- | --------------------------- | ------------------- | --------------------- |
| POST   | `/auth/login`   | –                           | `{ email, password }` (password ≥ 8 chars) | `token`, `userData` + refresh cookie |
| POST   | `/auth/refresh` | refresh cookie              | –                   | `token` + new refresh cookie |
| POST   | `/auth/logout`  | 🔒                          | –                   | `message` (cookie cleared) |
 
```bash
curl -i -X POST http://localhost:5000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"ChangeMe123"}'
```
 
### Users: `/users` 🔒
 
> Route order matters: `/profile` and `/dashboard` are matched before `/:id`.
 
| Method | URL                          | Roles          | Body / Query | Response data key |
| ------ | ---------------------------- | -------------- | ------------ | ----------------- |
| POST   | `/users/create`              | Admin          | `{ username (3–50), email, password (≥8), phone, role: "Manager" \| "BDE" }` | `newUserData` |
| GET    | `/users`                     | Admin, Manager | query: `page`, `limit`, `search`, `userRole` (Manager\|BDE), `sortBy` (username\|email\|role\|createdAt\|updatedAt, default `createdAt`), `sortOrder` (asc\|desc, default `desc`), `active` (`true`\|`false`), `managerId` (admin only: list that manager's BDEs) | `users`, `usersCount`, `page`, `limit`, `totalPages` |
| GET    | `/users/profile`             | All            | –            | `userData` |
| GET    | `/users/dashboard`           | All            | –            | `summary`, `recentLeads` (last 10), `recentActivities` (currently `[]`), `manager` (BDE only) |
| GET    | `/users/:id`                 | Admin, Manager | –            | `userData` |
| PATCH  | `/users/:id`                 | Admin, Manager | `{ role?, active? }` at least one. Managers can't send `role` | `updateUser` |
| PATCH  | `/users/:id/assignManager`   | Admin          | `{ managerId }` (target must be a BDE, manager must have role Manager) | `userData` |
| DELETE | `/users/:id`                 | Admin          | –            | `userId` |
 
Notes:
- Admin accounts never appear in user lists.
- Manager's `GET /users` only returns their own BDEs.
- Deactivating a user (`active: false`) clears their refresh token.
- Reassigning a BDE to a new manager sets `bdeId = null` on that BDE's open (not Won/Lost) leads.
- Dashboard `summary` keys depend on role:
  - Admin: `totalLeads`, `wonLeads`, `lostLeads`, `unassignedLeads`, `totalManagers`, `totalBDEs`
  - Manager: `totalLeads`, `wonLeads`, `lostLeads`, `unassignedLeads`, `totalBDEs`
  - BDE: `totalLeads`, `wonLeads`, `lostLeads`, `qualifiedLeads`, `contactedLeads`, `newLeads`
 
### Leads: `/lead` 🔒
 
| Method | URL                  | Roles            | Body / Query | Response data key |
| ------ | -------------------- | ---------------- | ------------ | ----------------- |
| POST   | `/lead`              | Admin, Manager, BDE | `{ name, phone, source, email?, company? }` | `newLeadData` |
| GET    | `/lead`              | All              | query: `page`, `limit`, `search` (name/email/phone/company), `status`, `source`, `managerId`, `bdeId` (both admin only), `sortBy` (name\|email\|phone\|company\|source\|status\|createdAt\|updatedAt), `sortOrder` (default `desc`) | `leadsData`, `leadsCount`, `page`, `limit`, `totalPages` |
| GET    | `/lead/:id`          | All              | –            | `leadData` |
| PATCH  | `/lead/:id/assign`   | Admin, Manager   | **exactly one of** `{ managerId }` (Admin) or `{ bdeId }` (Manager) | `leadData` |
| PATCH  | `/lead/:id/update`   | Manager, BDE     | any of `name` (3–100), `email`, `phone` (10–15), `company` (≤100), `source`. Unknown keys rejected | `updatedLeadData` |
| PATCH  | `/lead/:id/status`   | BDE              | `{ status: "New" \| "Contacted" \| "Qualified" \| "Won" \| "Lost" }` | `updatedLeadData` |
| DELETE | `/lead/:id`          | Admin            | –            | `leadId` |
 
Notes:
- Duplicate phone or email on create/update → `409`.
- Admin assigning a manager resets `bdeId` to `null`.
- Managers can only assign BDEs that belong to them, on leads that belong to them.
- Invalid status transitions → `400 "Cannot move from X to Y"`.
 
### Lead log: `/leadLog` 🔒
 
The log is the history of a lead. System entries are created automatically (create, update, assign/reassign, status change). BDEs add manual notes.
 
| Method | URL              | Roles                 | Body / Query | Response data key |
| ------ | ---------------- | --------------------- | ------------ | ----------------- |
| POST   | `/leadLog/:id`   | BDE (must own the lead) | `{ note }` (1–1000 chars) | `newLeadLog` |
| GET    | `/leadLog/:id`   | All (Manager/BDE must own the lead) | query: `page`, `limit`, `source` (`system`\|`BDE`), `sortOrder` | `leadLogs`, `logsCount`, `page`, `limit`, `totalPages` |
 
`:id` is the **lead** id.
System `action` values: `LEAD_CREATED`, `LEAD_UPDATED`, `MANAGER_ASSIGNED`, `BDE_ASSIGNED`, `MANAGER_REASSIGNED`, `BDE_REASSIGNED`, `STATUS_CHANGED`.
 
---
 
## Data models
 
**User**
```
username*, email*, phone*   (all unique)
password* (hashed, hidden), refreshTokenHash (hidden)
role: "Admin" | "Manager" | "BDE"   (default BDE)
managerId (→ User, for BDEs), lastUpdatedBy (→ User), active (default true)
createdAt, updatedAt
```
 
**Lead**
```
name*, phone*, source*, email, company
status: New | Contacted | Qualified | Won | Lost   (default New)
managerId (→ User | null), bdeId (→ User | null)
createdBy* (→ User), lastUpdatedBy (→ User)
createdAt, updatedAt
```
 
**LeadLog**
```
leadId* (→ Lead), source*: "system" | "BDE", performedBy (→ User)
system: action*, fromStatus, toStatus, previousAssignee, newAssignee
BDE:    note*
createdAt, updatedAt
```
 
---
 
## Status / Known issues
 
_Update this section before each commit/push._
 
**Done**
- Auth (access + refresh token with rotation), role guard
- User management, manager ↔ BDE assignment, role-based dashboard
- Lead CRUD, assignment, status flow, search/filter/pagination
- Lead log (system + BDE notes)
 
**Known issues / TODO**
- [ ] `seedAdmin` doesn't pass `phone`, but `phone` is required on User, so seeding fails on a fresh database.
- [ ] `createLeadService`: when a BDE creates a lead, `managerId` is set to the BDE's own id instead of the BDE's manager (`user.managerId`).
- [ ] `authenticate` doesn't check `active`, and login doesn't either, so a deactivated user can still log in / use a live access token.
- [ ] Lead log sort uses `createdBy` instead of `createdAt`, so `sortOrder` has no real effect.
- [ ] `errorHandler` has no `return` after each `res.json`, so it falls through to the 500 response (headers-already-sent noise in logs).
- [ ] `createHttpError("Unauthorized role", 4011)` in the dashboard service is a typo for `401`.
- [ ] `PATCH /users/:id` uses `z.coerce.boolean()`, so the string `"false"` becomes `true`. Send a real boolean for now.
- [ ] `deleteUserService` doesn't check for active leads yet; `deleteLeadService` doesn't clean up its logs.
- [ ] Delete the pasted JWTs in the comments at the bottom of `src/lead/lead.routes.ts` before pushing.
- [ ] No `tsconfig.json` in the repo, so `npm run build` doesn't produce a build yet.
- [ ] `recentActivities` in the dashboard is a placeholder (`[]`).
- [ ] Optional / later: follow-ups and reminders, pagination on dashboard lists.
 
**Unreleased changes**
- here also a activity task and follow up work is pending 
- a user delete and active diactive still not checks the pending or working leads so delete user at admin site still in pending 
