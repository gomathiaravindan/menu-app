# Breakfast, lunch and dinner — design

Date: 2026-12-14

## Intent

Today each day has one menu, one price and one yes/no vote. The kitchen actually serves up to three meals a day and wants to plan and charge for each one separately:

- The admin posts breakfast, lunch and dinner separately, each with its own items and price.
- Customers say yes or no to each meal separately.
- The admin sees yes / no / not voted per meal, and a month view of everything posted.
- A customer pays for every meal they said yes to, and bills show the total first with a day-by-day breakdown on tap.
- There are no meals on Saturday or Sunday.

## Goals

1. Per-meal menus: up to three per weekday (breakfast, lunch, dinner), each with items and price.
2. Per-meal yes/no voting in the customer app.
3. Admin per-meal vote counts for a day (yes / no / not voted with names).
4. Admin month view: every day of a month with each meal's items, price and yes/no counts.
5. Bills charge per meal voted yes. Admin and customer both see the total first and can open a day-wise breakdown (date, meal, items, price, day total).
6. No meals on weekends, enforced everywhere.
7. Existing menus and votes are kept (converted to lunch).

## Non-goals

- Different voting cutoffs per meal. All three meals close at **10 PM the night before** (`VOTE_CUTOFF_TIME`), as today.
- Holidays or other closed days beyond Saturday/Sunday.
- Configurable working days. Weekends are a fixed rule.
- Adding more meal types (snacks etc.), though approach A allows it later.

## Anti-goals

- The admin must not get a false "menu not posted" alarm because they deliberately skipped a meal.
- Customers must not be reminded to vote on nights before a weekend.
- A published (final) bill must never disagree with its own breakdown.
- No existing data in Supabase may be lost in the change.

## Constraints

- Backend: NestJS + TypeORM on Postgres (Supabase), `DB_SYNC=true` (schema via `synchronize`, no migrations yet).
- Admin: React + Vite. Customer: Expo / React Native.
- All dates and times are India time (`Asia/Kolkata`), dates as `YYYY-MM-DD` strings.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Add a meal type to `menus`: one row per date + meal. Votes unchanged (one per customer per menu row). | Smallest change; bills stay "sum of prices voted yes"; existing data converts by a column default. Day-level facts (final count sent) span up to three rows. |
| B | One `menus` row per day with breakfast/lunch/dinner item and price columns; three nullable answers per vote. | Every query branches three ways; adding a meal later is a schema change; "not answered" per meal is messy. |
| C | New `days` table with `meals` under it. | Cleanest if days grow their own settings (holidays, notes); bigger migration, no visible benefit now. |

The user picked **A**.

## Design

### Data model

`menus` (entity `Menu`):

- New column `meal`: `varchar`, one of `breakfast | lunch | dinner`, **NOT NULL, default `'lunch'`**. Keep the `MealType` enum in TypeScript; store as varchar (simpler than a Postgres enum under `synchronize`).
- Drop the unique constraint on `date` alone; add unique on `(date, meal)`.
- `items`, `price`, `finalCountSent`, `createdAt` unchanged (per row).

`votes`: unchanged. A vote still references one menu row, so it is per meal automatically.

`bills`: unchanged. `meals` now counts individual meals.

**Existing data:** with `synchronize`, adding the column with a default fills every existing row with `lunch`; votes keep pointing at the same rows, prices are kept. Before first start on Supabase, check there are no duplicate `date` rows (there cannot be, given the current unique constraint). *Builder: verify on a copy that `synchronize` drops the old unique-on-date constraint and creates the new composite one without dropping data; if it tries to recreate the table, write the change as a one-off SQL script instead and say so.*

### Weekends

- New helper `isWeekend(date: string): boolean` in `common/time.ts` (day of week from the `YYYY-MM-DD` string, UTC-based like `addDays`). Unit-tested.
- Posting or updating a menu for a Saturday/Sunday → `400 No meals on weekends`.
- The admin date picker shows "No meals on weekends" and disables the meal forms for those dates.
- Month view shows weekend rows greyed out as "Weekend".

### Rules that change

| Rule | Before | After |
|---|---|---|
| Admin reminder 6:05 PM | if tomorrow has no menu | if tomorrow is a weekday **and has no meal posted at all** |
| Customer reminder 9 PM (server) | customers who did not vote on tomorrow's menu | customers who have not answered **every** meal posted for tomorrow |
| Final count 10 PM | one line for the day | one message for the day, one line per meal: "Breakfast 12 · Lunch 14 · Dinner 9", with yes names per meal. Sent once per day: send if any of tomorrow's rows has `finalCountSent = false`, then mark all of them. |
| Phone's own 9 PM reminder | every day | Sunday to Thursday only (weekly triggers, one per weekday; cancel the old daily one and any previous weekly ones by identifier) |
| Default price when blank | last price for this date, else `DEFAULT_MEAL_PRICE` | existing price of this date+meal, else the most recent price posted for this meal type, else `DEFAULT_MEAL_PRICE` |
| Deleting a menu | any date | today or later only (same rule as posting), so final bills can never lose rows from their breakdown |

### Backend API

Admin (`/admin/menus`, admin only):

- `PUT /admin/menus/:date/:meal` body `{ items, price? }` → posts/updates one meal. Rejects past dates and weekends. `:meal` validated against the enum.
- `DELETE /admin/menus/:date/:meal` → removes one meal and its votes (today or later only).
- `GET /admin/menus/:date/votes` → `{ date, weekend, votingOpen, defaultPrices, meals: [{ menu, yes[], no[], notVoted[] }] }`, meals in breakfast/lunch/dinner order, only those posted. Empty `meals` instead of 404 when nothing is posted.
- `GET /admin/menus/month?month=YYYY-MM` (defaults to current month) → one entry per calendar day: `{ date, weekend, meals: [{ meal, menuId, items, price, yes, no, notVoted }] }` with counts only (names come from the day endpoint).
- The old `PUT/DELETE /admin/menus/:date` are removed (the admin app is the only client).

Customer (`/me`):

- `GET /me/menus` → upcoming days grouped: `[{ date, votingOpen, meals: [{ menu, myVote }] }]`, today onward, the next 5 days that have at least one meal.
- `PUT /me/menus/:menuId/vote` unchanged (a menu id is now one meal).
- `GET /me/bills` unchanged shape.
- `GET /me/bills/:month/details` → the breakdown below, for the caller.

Bills:

- `compute(month)` unchanged in logic: count and sum of prices of menu rows the customer voted yes on within the month. Now counts meals.
- New `details(userId, month)` → `{ month, meals, amount, days: [{ date, total, meals: [{ meal, items, price }] }] }`, only meals voted yes, days with none omitted, ordered by date then meal. Computed live from votes + menus. This always matches a published bill because past menus cannot be edited or deleted and votes for past days are closed.
- New `GET /admin/bills/:userId/details?month=YYYY-MM` → same shape, for the admin.

### Admin app

- **Menu tab:** date picker (Today / Tomorrow shortcuts as now) and three meal cards (Breakfast, Lunch, Dinner). Each card has items, price, **its own Save and Remove buttons**, and that meal's vote count (yes / no / not voted names, "N meals to prepare"). Remove asks for confirmation when the meal already has votes. Weekend dates show "No meals on weekends" instead of the cards. Price prefill: the meal's existing price, else the last price used for that meal type, else `DEFAULT_MEAL_PRICE`. The day votes response carries `defaultPrices: { breakfast, lunch, dinner }` for this.
- **New "Month" tab:** month switcher (◀ December 2026 ▶) and a table: one row per day, one column per meal showing items, price and ✓/✗ counts, "—" for a meal not posted, greyed "Weekend" rows. Clicking a day switches to the Menu tab on that date.
- **Bills tab:** the existing month table stays (total first). Clicking a customer's row opens their day-wise breakdown (date, meal, items, price, day total, month total). Works for both a running preview and a published month.

### Customer app

- **Menu screen:** one card per day with a row per posted meal: meal name, items, price, Yes/No buttons. Footer text: "You can change your answers until 10 PM the night before." Voting closed → buttons disabled and "Voting closed."
- **Bills screen:** each month card still shows the total first; tapping it opens the breakdown (same layout as the admin's).

### Docs

Update README: what each app does (per-meal menus, Month tab, bill breakdown), the weekend rule, the reminder rules table.

## Left to the builder

- Exact component structure and styling, consistent with the existing pages.
- Whether the admin breakdown opens inline, as a panel, or as a modal.
- How the customer app navigates to a bill breakdown (a simple in-screen detail view is enough; no navigation library is used today).
- Tests: unit tests for `isWeekend`; keep `npm run typecheck`, `npm test`, admin `npm run build` and mobile `npx tsc --noEmit` passing.
