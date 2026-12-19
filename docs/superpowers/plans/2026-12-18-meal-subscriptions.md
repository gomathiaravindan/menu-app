# Meal subscriptions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Customers subscribe to breakfast/lunch/dinner; the app shows and asks only about subscribed meals.

**Architecture:** A `meals` list column on `users` (default all three). A small pure rules module validates
a meal list; one service changes a customer's meals and clears their open answers for dropped meals. Menu
queries filter by subscription so the Votes tab, Month counts and reminders follow automatically.

**Tech Stack:** NestJS + TypeORM (synchronize) on Postgres/Supabase, React admin, Expo app.

**Spec:** `docs/superpowers/specs/2026-12-18-meal-subscriptions-design.md`

## Global Constraints
- Column `users.meals`, TypeORM `simple-array`, default `breakfast,lunch,dinner`.
- At least one meal: 400 `Choose at least one meal`.
- Voting on an unsubscribed meal: 403 `You are not subscribed to <meal>` (meal in lower case, e.g. `breakfast`).
- Unsubscribing deletes that customer's votes and vote_counts for the dropped meals on days still open for voting only.
- No commits (the user has not asked for them).

## Review Focus
- Customer drops a meal they already said Yes to for tomorrow (still open): answer and counts gone, not billed.
- Customer drops a meal for today (closed): answer kept, still billed.
- Meal list with duplicates or wrong order (`['dinner','lunch','lunch']`): stored as `lunch,dinner`.
- Admin Votes tab: a lunch-only customer never appears under breakfast/dinner, nor in their "not voted".
- Phone 9 PM alert for a lunch-only customer is skipped once lunch is answered (follows from server filtering).

---

### Task 1: Rules, column and subscription service (backend)

**Files:**
- Create: `apps/backend/src/subscriptions/rules.ts`, `apps/backend/src/subscriptions/rules.spec.ts`,
  `apps/backend/src/subscriptions/subscriptions.service.ts`
- Modify: `apps/backend/src/entities/user.entity.ts`, `apps/backend/src/app.module.ts`

**Interfaces — Produces:**
- `ALL_MEALS: MealType[]` (MEAL_ORDER)
- `normalizeMeals(meals: string[]): MealType[]` — dedupes, keeps MEAL_ORDER, throws `Error('Choose at least one meal')` when empty, `Error('Unknown meal: x')` on others.
- `subscribes(user: { meals: MealType[] }, meal: MealType): boolean`
- `SubscriptionsService.set(userId: string, meals: string[]): Promise<MealType[]>` — saves; deletes open votes/counts for dropped meals; maps rule errors to 400.

- [ ] Step 1: tests `normalizeMeals` (order + dedupe, empty throws, unknown throws) and `subscribes`.
- [ ] Step 2: run `npx jest src/subscriptions` → FAIL (module missing).
- [ ] Step 3: implement rules, `User.meals` column, service; register service in `app.module.ts`.
- [ ] Step 4: run `npx jest src/subscriptions` → PASS; `npm run typecheck` clean.

### Task 2: Menus, votes and endpoints follow subscriptions (backend)

**Files:** `menus/menus.service.ts`, `menus/menus.service.spec.ts`, `me/me.controller.ts`, `customers/customers.controller.ts`

**Interfaces — Consumes:** Task 1. **Produces:**
- `GET /me/profile` adds `meals: MealType[]`; `PUT /me/meals {meals}` → `{meals}`.
- Admin `CustomerDto.meals`; `CreateCustomerDto.meals?` (default all); `UpdateCustomerDto.meals?`.
- `upcomingFor` only returns subscribed meals and drops days left empty.
- `daySummary`: yes/no/notVoted per meal only from customers subscribed to it. `month`: same for counts.
- `vote` → 403 when not subscribed.

- [ ] Step 1: test in `menus.service.spec.ts`: vote on a breakfast menu by a lunch-only user rejects with `You are not subscribed to breakfast` (fake `menus.findOne` + `users.findOne`, everything else untouchable).
- [ ] Step 2: run it → FAIL.
- [ ] Step 3: implement service filtering, vote check, endpoints, DTOs (validate `meals` with `IsArray`, `ArrayMinSize(1)`, `IsIn(MEAL_ORDER, {each:true})`).
- [ ] Step 4: `npx jest` all pass; `npm run typecheck` clean; live backend `/docs` 200 and shows `/me/meals`.

### Task 3: Admin Customers tab

**Files:** `apps/admin/src/api.ts`, `apps/admin/src/pages/CustomersPage.tsx`, `apps/admin/src/styles.css`

- Customer type gets `meals`; onboarding form has three meal toggles (all on by default); each customer row shows meal chips (☕ 🍛 🍲) that toggle and save immediately; the last chip on cannot be turned off.
- [ ] Verify: `npx tsc --noEmit -p .` and `npm run build` pass.

### Task 4: Customer app Profile

**Files:** `apps/mobile/src/api.ts`, `apps/mobile/src/screens/ProfileScreen.tsx`, `apps/mobile/src/styles.ts`

- `Profile.meals`; `api.setMeals(meals)`; Profile card "My meals" with three toggles, saved on tap, last one locked on, a note that dropping a meal clears answers for days still open. Menu tab already reflects it on next load (server-filtered).
- [ ] Verify: `npx tsc --noEmit -p .` passes.

### Task 5: Docs and full checks
- README: subscriptions in Customers, Profile and Menu sections.
- [ ] Backend typecheck + jest, admin build, mobile tsc, live backend restarted cleanly against Supabase.
