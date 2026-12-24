# Same-day dinner and yes/no lunch side dishes: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dinner closes at 6 PM on its own day, with its own reminders. Lunch side dishes ask yes or no, and a no takes the side dish's price off the bill.

**Architecture:**
- Voting status becomes per meal through `isVotingOpen(date, meal, cutoffs)`.
- Side dish answers reuse `vote_counts` with a count of 0 or 1. Items are marked `choice` when a menu's dishes are loaded, from the meal, group and pricing.
- Reminders gain three dinner jobs, and the final count is marked per meal.

**Tech stack:** NestJS + TypeORM (Jest), React + Vite admin, Expo React Native app.

**Spec:** `docs/superpowers/specs/2026-12-23-dinner-same-day-and-lunch-sides-design.md`

## Global constraints

- **Times:** IST, set by these settings:
  - `VOTE_CUTOFF_TIME` 22:00
  - `DINNER_CUTOFF_TIME` 18:00
  - `ADMIN_REMINDER_TIME` 18:05
  - `ADMIN_DINNER_REMINDER_TIME` 16:30
  - `CUSTOMER_REMINDER_TIME` 21:00
  - `CUSTOMER_DINNER_REMINDER_TIME` 17:30
- **Open means `time < cutoff`:** dinner is open until 17:59 on its day.
- **Which dishes ask yes or no:** `meal === lunch && group === 'side' && !chargedByCount(pricing)`.
- **Missing side dish answer means charged.** Only a count of 0 removes the price.
- **Keep `MyDay.votingOpen`** as "any meal open", for older APKs.
- **No commits** unless the user asks. Don't touch `.env` and don't run DB writes outside the app's own code.

## Review focus

1. **A lunch side dish that already asks for a count (fixed price, count switch on):** it becomes yes or no,
   and a count above 1 counts as a missing answer. Test it in Task 2 (`missingCounts`).
2. **Existing lunch yes voters with no side dish answer:** they're billed in full and listed as missing for the reminder.
   Test in Task 2 (`mealCharge` without an answer).
3. **Posting today's breakfast:** refused with a clear message. Posting today's dinner before 6 PM works. Tests in Task 3.
4. **The 18:00 bill publish on the last day of the month, at the same moment dinner closes:** dinner closes at 18:00
   (`time < cutoff`), so the bill sees final answers. This is covered by the Task 1 boundary test.
5. **A customer who subscribes only to dinner:** the 9 PM phone alert skips days whose posted meals are all dinner.
   Task 6 handles it with logic only. There are no mobile tests.

---

### Task 1: Per-meal voting window

**Files:**
- Modify `apps/backend/src/common/time.ts`
- Test `apps/backend/src/common/time.spec.ts`

**Produces:**
- `interface VoteCutoffs { evening: string; dinner: string }`
- `isVotingOpen(menuDate: string, meal: MealType, cutoffs: VoteCutoffs, now?: Date): boolean`
- `closingText(meal: MealType, cutoffs: VoteCutoffs): string`, which returns "10:00 PM the night before" or "6:00 PM on the day".

- [ ] **Step 1:** Replace the old `isVotingOpen` test with these. The times are in UTC, and IST = UTC+5:30.
  - Breakfast on 2026-12-07:
    - open at `2026-12-06T16:00Z` (21:30 IST)
    - closed at `16:30Z` (22:00 IST)
    - closed on the day
  - Dinner on 2026-12-07:
    - open on 12-06 at 23:00 IST
    - open at `2026-12-07T12:29Z` (17:59 IST)
    - closed at `12:30Z` (18:00 IST)
  - Lunch 2 days ahead: open.
  - `closingText` gives both strings above.
- [ ] **Step 2:** Run `npx jest src/common/time.spec.ts`. Expect a failure: the signature doesn't match.
- [ ] **Step 3:** Implement. Dinner is open if `menuDate > today`, or if it's today and `time < dinner`. Other meals keep the old rule.
- [ ] **Step 4:** Run the same test again. Expect PASS. `npm run typecheck` is expected to fail at the call sites until Task 3.

### Task 2: Yes or no for lunch side dishes, in the rules

**Files:**
- Modify `apps/backend/src/dishes/rules.ts`
- Test `apps/backend/src/dishes/rules.spec.ts`

**Produces:**
- `isSideChoice(meal: MealType, item: { group: DishGroup; pricing: Pricing }): boolean`
- `withAnswers<T extends {group; pricing; countEnabled}>(meal, items: T[]): Array<T & { choice: boolean }>`
  - It sets `countEnabled = countEnabled || choice`, so a side dish choice is a required answer.
- `missingCounts`: an item with `choice` needs 0 or 1.
- `mealCharge(fixedPrice, items with choice?, counts)`: subtracts `price` for each choice item whose count is exactly 0.
- `billLines(items with choice?, counts)`: leaves out choice items whose count is 0.

- [ ] **Step 1:** Write these tests:
  - `isSideChoice`: true for a fixed lunch side; false for a per-piece lunch side, a dinner side and a lunch curry.
  - `withAnswers` marks a lunch side as choice and countEnabled.
  - `missingCounts`: 2 for a choice item counts as missing; 0 and 1 are valid.
  - `mealCharge(70, [main fixed 50, side choice 20], {side: 0})` = 50. With no answer, it's 70.
  - `billLines` drops a declined side dish.
- [ ] **Step 2:** Run `npx jest src/dishes/rules.spec.ts`. Expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run it again. Expect PASS.

### Task 3: Menus service, per meal

**Files:**
- Modify:
  - `menus/menus.service.ts`
  - `menus/menus.controller.ts` (DTOs)
  - `subscriptions/subscriptions.service.ts`
  - `reminders/admin-reminders.controller.ts`
- Test `menus/menus.service.spec.ts`

**Consumes:** Tasks 1 and 2.

**Produces:**
- `MenusService.cutoffs: VoteCutoffs`, read from `VOTE_CUTOFF_TIME` and `DINNER_CUTOFF_TIME`.
- `MenusService.isOpen(date, meal): boolean`
- `MenusService.closesAt(meal): string`
- `MealSummary.votingOpen`, `MealSummary.closesAt`
- `DaySummary.mealsOpen: Record<MealType, boolean>`. `DaySummary.votingOpen` means any meal is open.
- `MyMeal.votingOpen`, `MyMeal.closesAt`
- `ItemTotal.choice` and `MenuItemDto.choice`. Items run through `withAnswers(menu.meal, …)` whenever a menu's dishes are loaded.
- `upsert` and `remove` throw `` `${Label} for ${date} closed at ${closesAt}` `` when `!isOpen`. This runs after the past-date and weekend checks.
- `vote` throws `` `Voting for ${label} closed at ${closesAt}` ``.
- The remind endpoint is allowed when any posted meal is open.
- `clearOpenAnswers` uses the per-meal `isOpen`.

- [ ] **Step 1:** Write these tests:
  - Posting today's breakfast throws "closed at 10:00 PM the night before". Use `zonedParts().date` and skip when today is a weekend.
  - Posting dinner a week ahead reaches the dish lookup and throws "Tick at least one dish".
  - Move the existing "asks for at least one dish" date to `addDays(next(2), 7)`, so it never lands on a closed today.
- [ ] **Step 2:** Run `npx jest src/menus`. Expect FAIL.
- [ ] **Step 3:** Implement. Vote validation uses the decorated items, so side dish choices are required.
- [ ] **Step 4:** Run `npx jest` and `npm run typecheck`. Reminders may still fail to typecheck until Task 4.

### Task 4: Reminders and the bill deduction

**Files:**
- Modify:
  - `reminders/reminders.service.ts`
  - `reminders/messages.ts`
  - `bills/bills.service.ts`
- Test `reminders/messages.spec.ts`

**Produces:**
- `runDue` jobs:
  - 16:30: `remindAdminToPost(today, [dinner])`
  - 17:30: `remindCustomersToVote(today, [dinner])`
  - dinner cutoff: `sendFinalCount(today, [dinner])`
  - 18:05: `remindAdminToPost(tomorrow, [breakfast, lunch])`
  - 21:00: `remindCustomersToVote(tomorrow, [breakfast, lunch])`
  - evening cutoff: `sendFinalCount(tomorrow, [breakfast, lunch])`
- `remindCustomersToVote(date, only?: MealType[])` includes only open meals from `only`. With no `only` (the manual button), it covers all open meals.
- `sendFinalCount` marks `finalCountSent` with `{ date, meal: In(meals) }`.
- `voteReminderMessage(date, today, meals, deadline)`:
  - Title: "Are you eating today?", "Are you eating tomorrow?" or "Are you eating on Thu 17 Dec?"
  - Body: `${list}. Mark yes or no for each meal before ${deadline}.`
- `deadlineText(date, today, meals, cutoffs)` gives one of:
  - "6:00 PM today"
  - "10:00 PM tonight"
  - "10:00 PM on Wed 16 Dec"
  - "10:00 PM on Wed 16 Dec (dinner: 6:00 PM on the day)"
- Bills `compute` subtracts `SUM(mi.price)` over `vote_counts` with count 0 on lunch side dishes that aren't per-piece or per-set, and only on yes votes. `details` passes the items through `withAnswers(r.meal, …)`.

- [ ] **Step 1:** Update the message tests for the new signature. Add:
  - a "today" title test
  - `deadlineText` cases for dinner today, tomorrow's breakfast and lunch, and a mixed later day
- [ ] **Step 2:** Run `npx jest src/reminders`. Expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npx jest` and `npm run typecheck`. Expect all PASS and a clean typecheck.

### Task 5: Admin pages

**Files:**
- Modify:
  - `apps/admin/src/api.ts`
  - `pages/MenuPage.tsx`
  - `pages/VotesPage.tsx`
  - `pages/DishesPage.tsx`

**Consumes:** the Task 3 DTOs.

- [ ] **Step 1:** Update the types: `MealSummary.votingOpen`, `closesAt`, `DaySummary.mealsOpen`, `MenuItem.choice`.
- [ ] **Step 2:** On the Menu page, each card gets `readOnly = isPast || !day.mealsOpen[meal]`. A locked card shows a closed note: "<Meal> closed at <closesAt>". Remove the day-level note.
- [ ] **Step 3:** On the Votes page:
  - The remind bar text names both cutoffs.
  - "Dishes to make" shows choice items as "Appalam 7 of 9".
- [ ] **Step 4:** On the Dishes page, a lunch side dish that isn't per-piece or per-set shows "Asks yes/no" instead of the count switch.
- [ ] **Step 5:** Run `npx tsc --noEmit -p . && npm run build` in `apps/admin`. Expect success.

### Task 6: Mobile app

**Files:**
- Modify:
  - `apps/mobile/src/api.ts`
  - `src/screens/MenuScreen.tsx`
  - `src/notifications.ts`

- [ ] **Step 1:** In `api.ts`:
  - Add `MyMeal.votingOpen`, `closesAt` and `MenuItem.choice`.
  - `mealTotal` subtracts choice items with a count of 0.
  - `missingCounts` is unchanged, since the server sets `countEnabled` on choice items.
- [ ] **Step 2:** In `MenuScreen`:
  - Each `MealCard` gets `open={meal.votingOpen}` and per-meal closed copy using `closesAt`.
  - Choice items show a Yes/No pill pair, setting the count to 1 or 0, instead of the stepper.
  - The day footer text names both cutoffs.
- [ ] **Step 3:** In `notifications.ts`:
  - The 9 PM alert uses `allAnsweredExceptDinner`. It skips days whose posted meals are all dinner.
  - Add `dinner-reminder-<date>` at 17:30 for each posted, unanswered dinner within `EVENINGS_AHEAD` days.
  - Clear the old ones by prefix on each sync.
- [ ] **Step 4:** Run `npx tsc --noEmit -p .` in `apps/mobile`. Expect success.

### Task 7: Settings and docs

- [ ] Add the three dinner settings to `apps/backend/.env.example` (if present), `render.yaml` and the README's reminder and voting sections. Describe the side dish answers in the README.
- [ ] Run the final checks:
  - backend `npm run typecheck && npx jest`
  - admin build
  - mobile tsc
