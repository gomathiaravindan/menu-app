# Dishes, per-item prices and counts — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admin-managed dish list with per-piece/fixed prices and count switches; meals posted by ticking dishes; customers give required counts on Yes; counts totalled for the admin and charged on bills.

**Architecture:** Approach A — new `dishes`, `menu_items` (snapshot of a dish on a posted meal), `vote_counts` tables. `menus.price` becomes the fixed-price sum so a Yes is charged `menu.price + Σ per-piece price × count`. Pure helpers hold the rules (groups, count validation, charges) and are unit-tested.

**Tech Stack:** NestJS + TypeORM (Postgres/Supabase, `synchronize`), React + Vite admin, Expo React Native app, Jest.

**Spec:** `docs/superpowers/specs/2026-12-14-dishes-and-counts-design.md`

## Global Constraints

- Groups: breakfast `main | side`; lunch `main | curry | side`; dinner `main | side`. Labels "Main dish", "Curry", "Side dish"; lunch main shown as "Main dish (rice)".
- Pricing: `per_piece` (price × count, countEnabled forced true) or `fixed` (charged once per Yes).
- Counts: integers 0–50, required for every counted item when saying Yes. Error text: `Please enter how many you want for: <names>`.
- Posted menus snapshot name/price/pricing/countEnabled; dish edits never change posted menus or bills.
- Dishes are hidden (`active=false`), never deleted.
- Checks: backend `npm run typecheck && npm test`; admin `npm run build`; mobile `npx tsc --noEmit`.

## Review Focus

1. Re-posting a meal after customers answered — kept dishes must keep their counts (Task 3).
2. A counted dish added after a customer said Yes — that customer must show "count missing" and be in reminders (Task 4 test).
3. Legacy text menus (no menu_items) — still listed, voted and billed at their stored price (Task 3/4).
4. Customer says No after giving counts — counts removed, bill not charged (Task 3).
5. A hidden dish already on a posted menu — still shown and billed from the snapshot (Task 3).

---

### Task 1: Entities and pure rules

**Files:** Create `apps/backend/src/entities/dish.entity.ts`, `entities/menu-item.entity.ts`, `entities/vote-count.entity.ts`, `apps/backend/src/dishes/rules.ts`, `dishes/rules.spec.ts`. Modify `entities/index.ts`, `app.module.ts` (entities list).

**Produces:**
- `enum Pricing { PerPiece = 'per_piece', Fixed = 'fixed' }`; `type DishGroup = 'main' | 'curry' | 'side'`.
- `groupsFor(meal: MealType): DishGroup[]`; `GROUP_LABEL(meal, group): string`.
- `missingCounts(items: {id,name,countEnabled}[], counts: Record<string, number>): string[]` (names with no valid 0–50 integer).
- `mealCharge(fixedPrice: number, items: {id,pricing,price}[], counts: Record<string, number>): number`.
- `billLines(items: {id,name,pricing,price,countEnabled}[], counts): {name, count: number|null, unitPrice, amount}[]` — fixed → `{count:null, amount:price}` (count shown only if… fixed lines never multiply), per piece → price × count.

- [ ] Tests: groupsFor lunch → `['main','curry','side']`, breakfast → `['main','side']`; missingCounts flags blank, -1, 51, 2.5, accepts 0; mealCharge(30, [{pp ₹15},{fixed ₹20}], {pp:3}) = 30+45 = 75 (fixed items already in fixedPrice); billLines produces "Dosa 3 × 15 = 45" and fixed "Sambar 20". Run → fail; implement; pass.
- [ ] Entities per spec; `npm run typecheck`.

### Task 2: Dishes API

**Files:** Create `apps/backend/src/dishes/dishes.service.ts`, `dishes/dishes.controller.ts`. Modify `app.module.ts`.

`GET /admin/dishes`, `POST /admin/dishes`, `PATCH /admin/dishes/:id`. Validation: group ∈ groupsFor(meal) (400 `That group is not part of <meal>`), price int ≥ 0, name 1–60 chars; per_piece forces countEnabled true.

- [ ] Test (service, DB-free): creating with lunch + group `curry` passes validation, breakfast + `curry` throws. Implement; typecheck.

### Task 3: Posting, summaries, customer votes with counts

**Files:** Modify `menus/menus.service.ts`, `menus/menus.controller.ts`, `me/me.controller.ts`.

- `upsert(date, meal, dishIds)`: past/weekend rules; dishes must be active and of that meal; keep existing items whose dishId still ticked, delete others, insert new snapshots; `menu.items` = names joined by ", "; `menu.price` = sum of fixed items.
- `daySummary`: meals carry `items` (with `total`) and `yes` people with `counts` and `missing`.
- `month`: meals carry `items: {name,total}[]` for counted items.
- `upcomingFor`: meals carry `items` and `myCounts`.
- `vote(userId, menuId, yes, counts?)`: Yes → `missingCounts` must be empty, upsert vote_counts for counted items; No → delete that user's counts for the meal's items.
- [ ] typecheck; jest green.

### Task 4: Bills and reminders

**Files:** Modify `bills/bills.service.ts`, `bills/details.ts`, `bills/bill-details.dto.ts`, `reminders/messages.ts`, `reminders/messages.spec.ts`, `reminders/reminders.service.ts`.

- compute: Σ over Yes votes of `menu.price` + Σ per-piece `price × count`; meals = number of Yes votes.
- details: each meal has `lines` (Task 1 `billLines`; legacy menu → one fixed line with menu.items/price) and `price` = Σ amounts.
- `customersMissingAVote` includes yes people with `missing`; `finalCountMessage` appends counted totals: `Breakfast: 2 yes (A, B) · Dosa 6, Vada 2`.
- [ ] Update/extend message tests first (missing count → reminded; totals line); then code; jest green.

### Task 5: Admin UI

**Files:** Modify `apps/admin/src/api.ts`, `App.tsx`, `pages/MenuPage.tsx`, `pages/VotesPage.tsx`, `pages/MonthPage.tsx`, `pages/BillDetails.tsx`, `styles.css`. Create `pages/DishesPage.tsx`.

- Dishes tab (after Menu): add form — Meal time select first, then Group select limited to that meal, name, price, Per piece / Fixed, Ask for count (locked on for per piece); list per meal/group with edit and hide/show.
- Menu tab meal cards: grouped checkboxes of active dishes; legacy text note; Post/Update/Remove.
- Votes tab: cells "✓ Dosa 3, Vada 1" / "✓ count missing"; per-meal dish totals row.
- Month tab: counted totals under each meal.
- Bill details: per meal dish lines.
- [ ] `npm run build`.

### Task 6: Customer app

**Files:** Modify `apps/mobile/src/api.ts`, `screens/MenuScreen.tsx`, `screens/BillsScreen.tsx`, `styles.ts`.

- Dishes per group with prices; steppers for counted dishes starting blank; Yes disabled until all counted dishes have a number; "Save counts" when already Yes and counts changed; meal total shown.
- Bill breakdown lines per dish.
- [ ] `npx tsc --noEmit`.

### Task 7: Docs and full check

- [ ] README: Dishes tab, counts, pricing kinds.
- [ ] All checks from Global Constraints; backend restarts cleanly against Supabase (new tables created, old menus intact).
