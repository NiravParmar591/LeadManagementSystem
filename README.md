# Lead Management System API

REST API for managing sales leads across three roles: **Admin → Manager → BDE**.
Express 5, TypeScript, MongoDB (Mongoose), Zod, node-cron.

- [Setup](#setup)
- [How it works](#how-it-works)
- [Basics](#basics)
- URLs: [Auth](#auth) · [Users](#users) · [Leads](#leads) · [Follow-ups](#follow-ups) · [Tasks](#tasks) · [Lead logs](#lead-logs)
- [Deleting users and leads](#deleting-users-and-leads)
- [Known issues](#known-issues)

## Setup

You need Node.js and a running MongoDB.

```bash
npm install
npm run dev     # tsx watch server.ts
```

Create a `.env` first. Every variable is required, the app throws on startup if one is missing.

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

The admin account is seeded on startup (once). It is the only way to get an Admin, there is no route that creates one.

## How it works

- **Admin** creates Managers and BDEs, assigns leads to Managers, and sees everything.
- **Manager** owns leads that carry their `managerId`, assigns them to their own BDEs, creates tasks for those BDEs.
- **BDE** works the leads assigned to them: moves status, writes notes, schedules follow-ups, completes tasks.

A lead holds `managerId` and `bdeId`. Both can be `null`:

| Who creates the lead | `managerId` | `bdeId` |
|---|---|---|
| Admin | `null` | `null` |
| Manager | themselves | `null` |
| BDE | their manager (or `null`) | themselves |

**Closed leads are read-only.** Once a lead is `Won` or `Lost` (or deleted), it can't be edited, assigned, deleted, or get new notes, tasks or follow-ups (`409`).

Every important change is written to the lead's history automatically, see [Lead logs](#lead-logs).

```
src/
  app.ts, server.ts        app setup, crons, listen
  config/                  env + db
  features/<name>/         routes, validator (Zod), service, model per feature
                           auth · user · lead · leadlog · tasks · followup · shared
```

## Basics

**Base URL:** `http://localhost:<PORT>` (no `/api` prefix)

**Auth:** every route except login and refresh needs `Authorization: Bearer <accessToken>`.
The refresh token is an `httpOnly`, `secure`, `sameSite=strict` cookie named `RefreshToken`, scoped to path `/auth`. From a browser, send requests to `/auth/*` with credentials included.
When an access token expires the API answers `401`. Call `POST /auth/refresh` and retry.

**CORS:** allows `FRONTEND_URL` and `http://localhost:5910`, with credentials.

**Responses**

```json
{ "success": true, "message": "...", "...": "route-specific data" }
{ "status": false, "message": "what went wrong" }
```

Errors use `status`, not `success`. Validation errors return `400` with the first problem only. Other codes: `401` not logged in / bad token, `403` not allowed, `404` not found, `409` conflict (duplicate or closed record).

Deactivated users get `403` on login and on every protected route.

**IDs:** every `:id` in a URL must be a valid Mongo ObjectId. The tables below name what it is (`:userId`, `:leadId`, ...).

**Pagination:** list routes take `page` (default 1) and `limit`, and return a `pagination` object. Its keys differ a bit per feature, they're listed in each section.

**Dates:** send ISO strings (`2026-12-25T10:00:00Z`). Dates you create must be in the future (task `deadline`, follow-up `scheduledAt` and `rescheduledAt`).

## Auth

| Method | URL | Who | Body | Does |
|---|---|---|---|---|
| POST | `/auth/login` | Public | `email`, `password` (min 8) | Returns `token` and `userData`, sets cookie |
| POST | `/auth/refresh` | Refresh cookie | none | Returns a new `token`, rotates the cookie |
| POST | `/auth/logout` | Any role | none | Clears the refresh token and cookie |

An invalid or reused refresh token invalidates the stored one, so the user has to log in again.

## Users

| Method | URL | Who | Input | Does |
|---|---|---|---|---|
| POST | `/users/create` | Admin | `username` (3-50), `email`, `password` (min 8), `phone` (10 digits), `role` (`Manager`/`BDE`) | Create a user. Returns `newUserData`. `409` if username, email or phone exists |
| GET | `/users` | Admin, Manager | query below | List users (`users`, `pagination`). Managers see only their own BDEs. Admins are never listed |
| GET | `/users/profile` | Any | none | Your own profile (`userData`) |
| PATCH | `/users/updateProfile` | Any | `username`, `email`, `phone`, at least one | Edit your own profile (`updatedProfile`) |
| GET | `/users/dashboard` | Any | none | Counts and recent items, varies by role (below) |
| GET | `/users/:userId` | Admin, Manager | none | One user (`userData`). Managers only get their own BDEs |
| PATCH | `/users/:userId` | Admin, Manager | `role` (`Manager`/`BDE`), `active` (`"true"`/`"false"` as a string), at least one | Update a user (`updateUser`). Managers can only toggle `active` on their own BDEs |
| PATCH | `/users/:userId/assignManager` | Admin | `managerId` | Set a BDE's manager (`userData`). Their open leads under the old manager get `bdeId = null` and stay with the old manager. Won/Lost leads stay as they are |
| DELETE | `/users/:userId/delete` | Admin | optional `reassignToId` | Soft delete. See [Deleting users and leads](#deleting-users-and-leads) |

`GET /users` query: `page`, `limit` (default 20, max 100), `search` (username, email, phone), `userRole` (`Manager`/`BDE`), `active` (`true`/`false`), `managerId` (Admin only, also limits to BDEs), `sortBy` (`username`, `email`, `role`, `createdAt`, `updatedAt`), `sortOrder` (`asc`/`desc`, default `desc`).
Pagination keys: `usersCount`, `page`, `limit`, `totalPages`.

User objects never include the password or the refresh token. `managerId` and `lastUpdatedBy` come back populated as `{ _id, username }`.

**Dashboard** (`GET /users/dashboard`) returns `summary`, `recentLeads` (latest 10), `recentTasks` (latest 10):

| Role | `summary` keys | Scope |
|---|---|---|
| Admin | `totalLeads`, `wonLeads`, `lostLeads`, `unassignedLeads`, `totalManagers`, `totalBDEs` | everything |
| Manager | `totalLeads`, `wonLeads`, `lostLeads`, `unassignedLeads`, `totalBDEs` | their leads and BDEs |
| BDE | `totalLeads`, `wonLeads`, `lostLeads`, `qualifiedLeads`, `contactedLeads`, `newLeads` | their leads. Also returns `manager` (`username`, `email`) |

`unassignedLeads` means no manager or no BDE for Admin, and no BDE for Manager.

## Leads

Status flow (`Won` and `Lost` are final, only a BDE can move a lead):

```
New → Contacted → Qualified → Won
 └────────┴───────────┴─────→ Lost
```

| Method | URL | Who | Body | Does |
|---|---|---|---|---|
| POST | `/lead` | Any | `name`, `phone`, `source`, optional `email`, `company` | Create a lead (`newLeadData`) |
| GET | `/lead` | Any | query below | List leads visible to you (`leadsData`, `pagination`) |
| GET | `/lead/:leadId` | Any | none | One lead (`leadData`) |
| PATCH | `/lead/:leadId/assign` | Admin, Manager | **exactly one of** `managerId` / `bdeId` | Admin assigns a manager (clears the BDE). Manager assigns one of their own BDEs (`leadData`) |
| PATCH | `/lead/:leadId/update` | Manager, BDE | any of `name` (3-100), `email`, `phone` (10-15), `company` (max 100), `source` | Edit lead details on your own leads (`updatedLeadData`) |
| PATCH | `/lead/:leadId/status` | Assigned BDE | `status` | Move to an allowed next status (`updatedLeadData`) |
| DELETE | `/lead/:leadId` | Admin, the lead's Manager | none | Soft delete an open lead |

Rules:

- Duplicates are checked by **phone or email**, names can repeat. A duplicate returns `409`. Soft-deleted leads still count, so a deleted lead's phone or email can't be reused.
- Visibility: Admin sees all, Manager sees leads with their `managerId`, BDE sees leads with their `bdeId`. Deleted leads are never returned.
- A manager can only assign to a BDE who reports to them. Admin can't assign a BDE directly.
- Admin can't edit lead details (`/update` is Manager and BDE only), and status is BDE only.
- Same status as now, or a move not in the flow above, returns `400`.

`GET /lead` query: `page`, `limit` (default 20, max 100), `search` (name, email, phone, company), `status`, `source`, `managerId` / `bdeId` (Admin only, `bdeId` wins if both), `sortBy` (`name`, `email`, `phone`, `company`, `source`, `status`, `createdAt`, `updatedAt`), `sortOrder` (default `desc`).
Pagination keys: `page`, `limit`, `leadsCount`, `totalPages`.

A lead has `managerId`, `bdeId`, `createdBy`, `lastUpdatedBy` populated as `{ _id, username }`.

## Follow-ups

A follow-up is a BDE's scheduled reminder on a lead. Only the BDE who owns the lead creates and changes them, Admin and Manager can only view. Status: `PENDING` → `DONE` or `CANCELLED`.

| Method | URL | Who | Body | Does |
|---|---|---|---|---|
| POST | `/followup/lead/:leadId` | BDE | `title` (max 150), `note` (1-500), `scheduledAt` (future). No extra fields | Add a follow-up to your open lead (`newFollowUpData`) |
| GET | `/followup/lead/:leadId` | Any | none | Follow-ups of one lead, newest first (`followUps`) |
| GET | `/followup` | Any | none | All follow-ups visible to you, soonest first (`followUps`) |
| PATCH | `/followup/:followUpId/status` | BDE | `status` (`DONE`/`CANCELLED`) | Close it (`followUpData`) |
| PATCH | `/followup/:followUpId/update` | BDE | `title` and/or `note` | Edit text (`updatedFollowupData`) |
| PATCH | `/followup/:followUpId/reschedule` | BDE | `rescheduledAt` (future) | Change the time (`updatedFollowupData`) |

- Only `PENDING` follow-ups can be changed (`409` otherwise). Overdue ones can still be rescheduled, which clears the overdue flag.
- Query for both GETs: `page`, `limit` (default 10, max 50), `status`, `isOverdue` (`true`/`false`). Unknown query params are rejected with `400`.
- Visibility on `GET /followup`: Admin all, Manager their leads, BDE their leads.
- Pagination keys: `page`, `limit`, `followUpsCount`, `totalPage` (singular).

## Tasks

A task is work assigned to the BDE who currently owns a lead. Managers create them, the BDE completes them. Status: `PENDING` → `DONE` or `CANCELLED`.

| Method | URL | Who | Body | Does |
|---|---|---|---|---|
| POST | `/tasks` | Admin, Manager | `leadId`, `assignedTo` (must be the lead's current BDE), `title` (max 150), `deadline` (future), optional `note` (max 500) | Create a task (`taskData`). Managers only on their own leads |
| GET | `/tasks` | Any | none | Tasks visible to you (`tasks`) |
| GET | `/tasks/:leadId` | Any | none | Tasks of one **lead**. Managers and BDEs only for their own leads |
| PATCH | `/tasks/:taskId/status` | The assigned BDE | `status` (`DONE`/`CANCELLED`) | Close a task (`taskData`) |
| PATCH | `/tasks/:taskId/update` | The creator | `title`, `deadline`, `note` (at least one) | Edit a pending task (`taskData`) |
| DELETE | `/tasks/:taskId/delete` | The Manager who created it | none | Hard delete a pending task |

- Visibility on `GET /tasks`: Admin all, Manager tasks of their own team on their leads, BDE their own tasks. Tasks on deleted leads are hidden.
- Only `PENDING` tasks can be changed or deleted (`409` otherwise), and only while the lead is open.
- Query for both GETs: `page`, `limit` (default 10, max 100), `status`, `search` (title), `overdue` (`true`/`false`). Sorted by deadline, soonest first.
- Pagination keys: `page`, `limit`, `totalTasks`, `totalPages`.
- Changing the `deadline` resets the overdue flag. The new deadline must be in the future.

## Lead logs

The activity history of a lead: automatic `system` entries plus manual `BDE` notes.

| Method | URL | Who | Body | Does |
|---|---|---|---|---|
| POST | `/leadLog/:leadId` | The lead's BDE | `note` (1-1000) | Add a note to an open lead (`newLeadLog`) |
| GET | `/leadLog/:leadId` | Any (own leads only, except Admin) | none | Read the history (`leadLogs`) |

GET query: `page`, `limit` (default 20, max 100), `source` (`system`/`BDE`), `sortOrder` (default `desc`). Pagination keys: `page`, `limit`, `totalPages`, `logsCount`.

Each entry has a ready-to-show `message`, for example `Riya changed lead status from New to Contacted`. For `BDE` entries the message is the note.

System `action` values:

| Group | Actions |
|---|---|
| Lead | `LEAD_CREATED`, `LEAD_UPDATED`, `LEAD_DELETED`, `MANAGER_ASSIGNED`, `MANAGER_REASSIGNED`, `BDE_ASSIGNED`, `BDE_REASSIGNED`, `STATUS_CHANGED` |
| Task | `TASK_CREATED`, `TASK_UPDATED`, `TASK_STATUS_CHANGED`, `TASK_DELETED` |
| Follow-up | `FOLLOWUP_CREATED`, `FOLLOWUP_UPDATED`, `FOLLOWUP_STATUS_CHANGED`, `FOLLOWUP_RESCHEDULED` |

Entries can carry `fromLeadStatus` / `toLeadStatus`, `previousAssignee` / `newAssignee`, `fromTaskStatus` / `toTaskStatus`, `fromFollowUpStatus` / `toFollowUpStatus`, plus populated `taskId` and `followUpId` (`title` only). A deleted task's title is kept in `note`.

Logs of a deleted lead return `404`.

**Overdue flags** on tasks and follow-ups are set by cron jobs that run every 5 minutes, so they can lag slightly. Closed and deleted leads are skipped.

## Deleting users and leads

Both are **soft deletes**: the record stays in the database with `isDeleted: true` and a `deletedAt`. There is no restore route.

**Lead** (`DELETE /lead/:leadId`): Admin, or the Manager who owns it. Only open leads. Writes a `LEAD_DELETED` log.

**User** (`DELETE /users/:userId/delete`, Admin only, optional body `{ "reassignToId": "<userId>" }`):

| Deleting | Needs `reassignToId` when | What happens |
|---|---|---|
| BDE | they have open leads | Open leads move to the target BDE. Target must be another BDE under the **same manager** |
| Manager | they have open leads or any BDEs | Open leads and their BDEs move to the target Manager |
| Anyone, nothing to move | never | Just deleted |

If it's needed and missing or invalid, the API returns `400` and deletes nothing. Won/Lost leads are not moved.

An Admin can't be deleted (`403`). A deleted user is logged out, can't log in, and their old tokens stop working. They no longer appear in user lists, the dashboard, or as a pick for manager or BDE. Their username, email and phone stay taken, so they can't be reused for a new user.

## Known issues

- **Tasks don't follow a lead.** When a lead moves to another BDE (user delete, `assignManager`, or a manager reassigning), its open tasks stay assigned to the old BDE, and only the assigned BDE can close them.
- **No notifications yet.** `reminderSent` (tasks) and `reminderSentAt` (follow-ups) exist on the models, but nothing sends reminders. The crons only set `isOverdue`.
- Deleting a user or lead doesn't clean up their tasks, follow-ups or logs. They are just hidden behind the deleted lead.