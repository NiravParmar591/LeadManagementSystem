# Lead Management System

A system to track potential customers (leads) from first contact until they're won or lost. Three roles: **Admin**, **Manager**, **BDE**.

---

## Roles

| Role | Purpose |
|------|---------|
| **BDE** | Works leads day to day: calls, emails, logs notes, updates status |
| **Manager** | Leads a team of BDEs: assigns leads, monitors team progress |
| **Admin** | Runs the system: manages users, imports leads, sees everything |

---

## Core Flow

1. A lead comes in (manual entry or CSV import)
2. A manager assigns it to a BDE
3. The BDE moves it through statuses: `New → Contacted → Qualified → Won / Lost`
4. Every call or note is logged as an activity on the lead
5. Managers and admins view reports on the results

---

## Schemas (3 core, 1 optional)

1. **User**: name, email, passwordHash, role (`admin | manager | bde`), managerId, isActive
2. **Lead**: name, phone, email, source, status, assignedTo, createdBy
3. **Activity**: leadId, userId, type, note, createdAt
4. *Optional* **RefreshToken**: only if using access + refresh token auth

Statuses and sources are enums, not separate collections.

---

## API Endpoints

### Auth

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/auth/login` | Returns tokens |
| POST | `/auth/refresh` | New access token |
| POST | `/auth/logout` | End session |

### Users (admin only)

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/users` | Create manager or BDE |
| GET | `/users` | List users |
| PATCH | `/users/:id` | Change role, manager, or active status |
| DELETE | `/users/:id` | Deactivate |

### Leads

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/leads` | Create (admin, manager) |
| GET | `/leads` | List, auto-filtered by role |
| GET | `/leads/:id` | One lead, with access check |
| PATCH | `/leads/:id` | BDE updates status; manager/admin edit details |
| PATCH | `/leads/:id/assign` | Manager/admin assigns to a BDE |
| DELETE | `/leads/:id` | Admin only |
| POST | `/leads/import` | CSV import (admin, optional for v1) |

### Activities

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/leads/:id/activities` | Log a call or note |
| GET | `/leads/:id/activities` | Lead history |

### Dashboard

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/dashboard/stats` | Counts by status and conversion rate, scoped by role |

---

## Request Flow (every protected route)

```
request → authenticate (verify JWT) → authorize (role check) → controller → service (role-based query filter) → DB → response
```

The role filter lives in the service layer, so controllers stay thin and access rules sit in one place.

**Visibility rule:**

- BDE: `assignedTo = me`
- Manager: leads where the assignee is on their team
- Admin: everything

---

## What Each User Can Do

Each role inherits the one below it, with a few exceptions.

### BDE

- Log in, log out, refresh the session
- View only leads assigned to them
- Open a lead's details and history
- Update the status of their own leads
- Edit basic info on their own leads (phone, email, notes)
- Log activities (call, email, meeting, note)
- View their own dashboard (lead counts, conversion rate)
- Update their own profile and password

### Manager

- Everything a BDE can do, across their whole team
- View all leads assigned to their BDEs
- Create new leads
- Assign a lead to a BDE on their team
- Reassign leads between BDEs
- Edit details on any team lead
- View activity history of any team lead
- View team dashboard (per-BDE performance, stale leads, conversion rate)
- View the list of BDEs on their team (read only)

### Admin

- Everything a manager can do, across all teams
- Create users (manager or BDE)
- Change a user's role or assign a BDE to a manager
- Deactivate or reactivate users
- View all users
- View all leads and all activities
- Delete leads
- Import leads in bulk (CSV)
- View global dashboard (all teams, all sources)

### Restrictions

- A BDE can't see or touch another BDE's leads
- A manager can't see another manager's team
- Only admins can change roles or delete anything
- Activities are not editable or deletable by anyone, so history stays trustworthy

---

## Permission Matrix

| Action | BDE | Manager | Admin |
|--------|:---:|:-------:|:-----:|
| Login / logout / refresh | ✅ | ✅ | ✅ |
| View own leads | ✅ | ✅ | ✅ |
| View team leads | ❌ | ✅ | ✅ |
| View all leads | ❌ | ❌ | ✅ |
| Create lead | ❌ | ✅ | ✅ |
| Update lead status | ✅ (own) | ✅ (team) | ✅ |
| Edit lead details | ✅ (basic, own) | ✅ (team) | ✅ |
| Assign / reassign lead | ❌ | ✅ (team) | ✅ |
| Delete lead | ❌ | ❌ | ✅ |
| Import leads (CSV) | ❌ | ❌ | ✅ |
| Log activity | ✅ (own) | ✅ (team) | ✅ |
| View activity history | ✅ (own) | ✅ (team) | ✅ |
| Manage users | ❌ | ❌ | ✅ |
| Dashboard | Own | Team | Global |

---

## v1 Scope

**In:** auth, lead CRUD, assignment, status + activity logging, basic dashboard.

**Out (for now):** automated lead scoring, email integrations, custom workflows.
