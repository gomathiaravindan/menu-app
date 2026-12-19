# Breakfast, lunch and dinner — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split each weekday's menu into breakfast, lunch and dinner with per-meal prices, votes, counts and itemised bills; no meals on weekends.

**Architecture:** Approach A from the spec — `menus` gets a `meal` column (unique with `date`); votes and bills keep referencing menu rows. Backend gains per-meal admin endpoints, a month view, grouped customer menus and bill breakdowns; admin and mobile UIs follow.

**Tech Stack:** NestJS + TypeORM (Postgres), React + Vite, Expo / React Native, Jest.

**Spec:** `docs/superpowers/specs/2026-12-14-meals-per-day-design.md`

## Global Constraints

- Meal types, in this order everywhere: `breakfast`, `lunch`, `dinner`. Labels: Breakfast, Lunch, Dinner.
- All meals close at `VOTE_CUTOFF_TIME` (default 22:00 IST) the night before.
- Weekend = Saturday or Sunday of the `YYYY-MM-DD` date. Error text: `No meals on weekends`.
- Existing menus become `lunch` (column default `'lunch'`); no data loss.
- Checks that must pass: backend `npm run typecheck && npm test`, admin `npm run build`, mobile `npx tsc --noEmit`.

## Review Focus

1. Upgrading the live Supabase DB with `synchronize` — existing rows must survive and become lunch (Task 1 verifies against a scratch Postgres copy of the schema before touching Supabase).
2. A day where only some meals are posted — the 9 PM reminder must only consider posted meals; the 6:05 PM reminder must stay silent (Task 3).
3. Deleting a past meal would silently change a published bill's breakdown — delete is rejected for dates before today, same as posting (Task 2).
4. Posting on a weekend via the API directly, not just the UI (Task 2 test).
5. A customer with zero yes votes opening a breakdown — returns empty `days`, total 0, not an error (Task 3).

---

### Task 1: Meal type, weekend helper, entity change

**Files:** Modify `apps/backend/src/common/time.ts`, `common/time.spec.ts`, `entities/menu.entity.ts`, `entities/index.ts`.

**Produces:**
- `isWeekend(date: string): boolean` in `common/time.ts`.
- `enum MealType { Breakfast = 'breakfast', Lunch = 'lunch', Dinner = 'dinner' }` and `MEAL_ORDER: MealType[]` exported from `entities/menu.entity.ts` (re-exported via `entities/index.ts`).
- `Menu.meal: MealType` — `@Column({ type: 'varchar', default: MealType.Lunch })`; entity-level `@Unique(['date', 'meal'])`; remove `unique: true` from `date`.

- [ ] Test: `isWeekend('2026-12-19')` and `isWeekend('2026-12-20')` true; `isWeekend('2026-12-14')` and `isWeekend('2026-12-18')` false. Run `npm test` → fails, implement, passes.
- [ ] Entity change; `npm run typecheck` passes.
- [ ] Verify the schema change on a scratch DB: start backend against a throwaway Postgres with the old schema + a sample menu/vote, restart with the new entity, confirm row has `meal = 'lunch'` and vote intact. If no scratch DB is available, inspect the SQL `synchronize` would run (`dataSource.driver.createSchemaBuilder().log()`) and confirm it is `ALTER TABLE ... ADD`/`DROP CONSTRAINT`/`ADD CONSTRAINT` only (no `DROP TABLE`, no column drop).

### Task 2: Menus service and controllers per meal

**Files:** Modify `apps/backend/src/menus/menus.service.ts`, `menus/menus.controller.ts`, `me/me.controller.ts`, `common/pipes.ts`.

**Consumes:** Task 1.
**Produces (service):**
- `upsert(date, meal, items, price?) : Promise<Menu>` — rejects past (`Cannot post a menu for a past date`) and weekend dates; price = existing row price → `lastPrice(meal)` → `defaultPrice`.
- `remove(date, meal): Promise<void>` — rejects past dates (`Cannot delete a menu for a past date`), 404 if none.
- `defaultPrices(): Promise<Record<MealType, number>>` — latest posted price per meal, else `defaultPrice`.
- `findForDate(date): Promise<Menu[]>` sorted by `MEAL_ORDER`.
- `daySummary(date): Promise<DaySummary>` where `DaySummary = { date, weekend, votingOpen, defaultPrices, meals: MealSummary[] }`, `MealSummary = { menu, yes, no, notVoted }` (Person lists).
- `month(month): Promise<MonthDay[]>`, `MonthDay = { date, weekend, meals: { meal, menuId, items, price, yes, no, notVoted }[] }` (counts), every calendar day of the month.
- `upcomingFor(userId): Promise<MyDay[]>`, `MyDay = { date, votingOpen, meals: { menu, myVote }[] }` — today onward, first 5 dates having a menu.
- `vote(userId, menuId, yes): Promise<{ menu, votingOpen, myVote }>` unchanged.
- `ParseMealPipe` in `common/pipes.ts` (400 `meal must be breakfast, lunch or dinner`).

**Routes:** `PUT|DELETE /admin/menus/:date/:meal`, `GET /admin/menus/:date/votes`, `GET /admin/menus/month?month=` (declare before `:date` routes), `GET /me/menus` returns `MyDay[]`. Remove old `PUT|DELETE /admin/menus/:date` and `GET /admin/menus` list. Swagger DTOs updated to match.

- [ ] Implement; `npm run typecheck` passes.
- [ ] Manual check via Swagger/curl against the running backend: weekend PUT → 400 `No meals on weekends`; past DELETE → 400.

### Task 3: Bills breakdown and reminders

**Files:** Modify `apps/backend/src/bills/bills.service.ts`, `bills/admin-bills.controller.ts`, `me/me.controller.ts`, `reminders/reminders.service.ts`.

**Produces:**
- `BillsService.details(userId, month): Promise<BillDetails>`, `BillDetails = { month, meals, amount, days: { date, total, meals: { meal, items, price }[] }[] }` — yes votes only, ordered by date then `MEAL_ORDER`; empty `days` when none.
- `GET /admin/bills/:userId/details?month=` (UUID pipe, month defaults to current), `GET /me/bills/:month/details` (`ParseMonthPipe`).
- Reminders: admin 6:05 PM fires only if tomorrow is not a weekend and `findForDate(tomorrow)` is empty. Customer 9 PM: notify active customers missing a vote on any posted meal for tomorrow; body lists the meals. Final count: one message, title `Final count for <date>: <total> meals`, body one line per meal `Breakfast: 12 yes (names)`; send if any row has `finalCountSent = false`, then mark all rows.

- [ ] Implement; `npm run typecheck && npm test` pass.

### Task 4: Admin app

**Files:** Modify `apps/admin/src/api.ts`, `App.tsx`, `pages/MenuPage.tsx`, `pages/BillsPage.tsx`, `styles.css`. Create `pages/MonthPage.tsx`, `pages/BillDetails.tsx`.

**Consumes:** Task 2–3 routes and shapes (mirror the types in `api.ts`).

- MenuPage: date picker + Today/Tomorrow; weekend → "No meals on weekends"; three meal cards each with items, price (prefill from existing menu or `defaultPrices[meal]`), Save, Remove (confirm when votes exist), yes/no/not voted names and "N meals to prepare". Voting open/closed note once for the day.
- MonthPage: ◀ month ▶, table day × meal (items, ₹price, ✓yes ✗no), "—" when not posted, greyed "Weekend" rows; clicking a day calls `onOpenDay(date)` which switches App to Menu tab at that date (MenuPage takes optional `initialDate`).
- BillsPage: clicking a row toggles `BillDetails` for that customer/month (total first, then days with meals and day totals).
- Tabs: `['Menu', 'Month', 'Customers', 'Bills', 'Reminders']`.

- [ ] `npm run build` in `apps/admin` passes.

### Task 5: Customer app

**Files:** Modify `apps/mobile/src/api.ts`, `screens/MenuScreen.tsx`, `screens/BillsScreen.tsx`, `notifications.ts`, `styles.ts`.

- MenuScreen: one card per `MyDay`; a row per meal with label, items, price, Yes/No; footer text as in spec.
- BillsScreen: tapping a month shows its breakdown (in-screen detail with a "Back" link), total first.
- notifications: cancel old `DAILY_REMINDER_ID`, schedule WEEKLY triggers for weekdays 1–5 (Sunday–Thursday in Expo's 1 = Sunday numbering) at 21:00 with ids `vote-reminder-<weekday>`; body "Mark yes or no for tomorrow's meals before 10 PM."

- [ ] `npx tsc --noEmit` in `apps/mobile` passes.

### Task 6: Docs and full check

- [ ] README: per-meal menus, Month tab, bill breakdown, weekend rule, reminder table rows.
- [ ] Run all four checks from Global Constraints.
- [ ] Start backend against Supabase; confirm in Table Editor that `menus.meal` exists and old rows read `lunch`.
