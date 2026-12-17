# Lead Management System API

REST API for managing sales leads across three roles: **Admin → Manager → BDE**.
Express 5, TypeScript, MongoDB (Mongoose), Zod, node-cron.

- [Setup](#setup)
- [Basics](#basics)
- URLs: [Auth](#auth) · [Users](#users) · [Leads](#leads) · [Follow-ups](#follow-ups) · [Tasks](#tasks) · [Lead logs](#lead-logs)
- [Known issues](#known-issues)

## Setup

```bash
npm install
npm run dev
```

Create a `.env` first. Every variable is required.

```env
PORT=5000
MONGOOSE_URL=mongodb://127.0.0.1:27017/leadmanagement
ACC_JWT_SEC=change_me_access
ACC_JWT_SEC_EX=15m
REF_JWT_SEC=change_me_refresh
REF_JWT_SEC_EX=7d
COOKIE_MAX_AGE=7          # days
ADMIN_USERNAME=admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=ChangeMe123
ADMIN_PHONE=9999999999
FRONTEND_URL=http://localhost:5173
```

The admin account is seeded on startup.

## Basics

**Base URL:** `http://localhost:<PORT>` (no `/api` prefix)

**Auth:** every route except login and refresh needs `Authorization: Bearer <accessToken>`.
The refresh token is an `httpOnly`, `secure` cookie named `RefreshToken`, scoped to `/auth`. From a browser, send requests to `/auth/*` with credentials included.

**CORS:** allows `FRONTEND_URL` and `http://localhost:5910`.

**Responses**

```json
{ "success": true, "message": "...", "...": "route-specific data" }
{ "status": false, "message": "what went wrong" }
```

Note that errors use `status`, not `success`.

Deactivated users get `403` on login and on every protected route.

**IDs:** `:id` means a different thing per route. The tables below name it (`:userId`, `:leadId`, ...).

**Pagination:** list routes take `page` (default 1) and `limit`.

## Auth

| Method | URL | Who | Body | Does |
|---|---|---|---|---|
| POST | `/auth/login` | Public | `email`, `password` (min 8) | Returns `token` and `userData`, sets cookie |
| POST | `/auth/refresh` | Refresh cookie | none | Returns a new `token`, rotates the cookie |
| POST | `/auth/logout` | Any role | none | Clears the refresh token and cookie |

## Users

| Method | URL | Who | Input | Does |
|---|---|---|---|---|
| POST | `/users/create` | Admin | `username` (3-50), `email`, `password` (min 8), `phone`, `role` (`Manager`/`BDE`) | Create a user |
| GET | `/users` | Admin, Manager | query below | List users. Managers see only their BDEs |
| GET | `/users/profile` | Any | none | Your own profile |
| GET | `/users/dashboard` | Any | none | Counts, 10 recent leads and tasks (varies by role) |
| GET | `/users/:userId` | Admin, Manager | none | One user |
| PATCH | `/users/:userId` | Admin, Manager | `role`, `active` (`"true"`/`"false"` as a string), at least one | Update a user. Managers can't change `role` |
| PATCH | `/users/:userId/assignManager` | Admin | `managerId` | Set a BDE's manager. Open leads are unassigned from the BDE |
| DELETE | `/users/:userId` | Admin | none | Delete a user |

`GET /users` query: `page`, `limit` (default 20, max 100), `search` (username, email, phone), `userRole`, `active` (`true`/`false`), `managerId` (Admin only), `sortBy` (`username`, `email`, `role`, `createdAt`, `updatedAt`), `sortOrder` (`asc`/`desc`).

## Leads

Status flow (`Won` and `Lost` are final):

```
New → Contacted → Qualified → Won
 └────────┴───────────┴─────→ Lost
```

| Method | URL | Who | Body | Does |
|---|---|---|---|---|
| POST | `/lead` | Any | `name`, `phone`, `source`, optional `email`, `company` | Create a lead |
| GET | `/lead` | Any | query below | List leads visible to you |
| GET | `/lead/:leadId` | Any | none | One lead |
| PATCH | `/lead/:leadId/assign` | Admin, Manager | **one of** `managerId` / `bdeId` | Admin assigns a manager. Manager assigns their own BDE |
| PATCH | `/lead/:leadId/update` | Manager, BDE | any of `name` (3-100), `email`, `phone` (10-15), `company`, `source` | Edit lead details |
| PATCH | `/lead/:leadId/status` | BDE | `status` | Move to the next status |
| DELETE | `/lead/:leadId` | Admin | none | Delete a lead |

Visibility: Admin sees all, Manager sees leads with their `managerId`, BDE sees leads with their `bdeId`.

`GET /lead` query: `page`, `limit` (default 20, max 100), `search` (name, email, phone, company), `status`, `source`, `managerId` / `bdeId` (Admin only; `bdeId` wins if both), `sortBy` (`name`, `email`, `phone`, `company`, `source`, `status`, `createdAt`, `updatedAt`), `sortOrder` (default `desc`). Sorted by `createdAt` if `sortBy` is omitted.

## Follow-ups

A follow-up is a BDE's scheduled reminder on a lead. Status: `PENDING` → `DONE` or `CANCELLED`.

| Method | URL | Who | Body | Does |
|---|---|---|---|---|
| POST | `/followup/lead/:leadId` | BDE | `title` (max 150), `note` (max 500), `scheduledAt` (future) | Add a follow-up to your open lead |
| GET | `/followup/lead/:leadId` | Any | none | Follow-ups of one lead, newest first |
| GET | `/followup` | Any | none | All follow-ups visible to you, soonest first |
| PATCH | `/followup/:followUpId/status` | BDE | `status` (`DONE`/`CANCELLED`) | Close it |
| PATCH | `/followup/:followUpId/update` | BDE | `title` and/or `note` | Edit text |
| PATCH | `/followup/:followUpId/reschedule` | BDE | `rescheduledAt` (future) | Change the time |

Only `PENDING` follow-ups can be changed.
Query for both GETs: `page`, `limit` (default 10, max 50), `status`, `isOverdue` (`true`/`false`). Unknown query params are rejected.

## Tasks

A task is work assigned to the BDE who currently owns a lead.

| Method | URL | Who | Body | Does |
|---|---|---|---|---|
| POST | `/tasks` | Admin, Manager | `leadId`, `assignedTo` (the lead's BDE), `title` (max 150), `deadline` (future), optional `note` (max 500) | Create a task |
| GET | `/tasks` | Any | none | Tasks visible to you |
| GET | `/tasks/:leadId` | Any | none | Tasks of one **lead** |
| PATCH | `/tasks/:taskId/status` | Assigned BDE | `status` (`DONE`/`CANCELLED`) | Close a task |
| PATCH | `/tasks/:taskId/update` | Creator | `title`, `deadline`, `note` (at least one) | Edit a pending task |
| DELETE | `/tasks/:taskId/delete` | Admin, or the creator | none | Delete a pending task |

Query for both GETs: `page`, `limit` (default 10, max 100), `status`, `search` (title), `overdue=true`. Sorted by deadline.

## Lead logs

The activity history of a lead: automatic `system` entries plus manual `BDE` notes.

| Method | URL | Who | Body | Does |
|---|---|---|---|---|
| POST | `/leadLog/:leadId` | The lead's BDE | `note` (max 1000) | Add a note |
| GET | `/leadLog/:leadId` | Any (own leads only, except Admin) | none | Read the history |

GET query: `page`, `limit` (default 20, max 100), `source` (`system`/`BDE`), `sortOrder` (default `desc`). Each entry includes a readable `message`.

Overdue flags on tasks and follow-ups are set by cron jobs every 5 minutes, so they can lag slightly.

## Known issues

- **Deleting a task** removes it, then fails while writing the log (`taskId` is missing), so the API returns an error.
- **Deleting a lead or user** leaves related records behind.