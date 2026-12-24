# Same-day dinner and yes/no lunch side dishes — design

Date: 2026-12-23 · Status: approved in conversation ("yes that's right")

## Why

- **Dinner:** the kitchen decides dinner during the day. Breakfast and lunch must be known the night
  before, but dinner can be posted and answered on the day itself, closing early enough to cook.
- **Lunch side dishes:** not every customer wants the side dish. Asking lets the kitchen make the right
  number and charge only those who take it.

## What the owner decided

**Timing**
- Breakfast and lunch: posted and answered by **10 PM the night before** (unchanged). Today's
  breakfast and lunch can no longer be posted.
- Dinner: answered until **6 PM on its own day**, even when posted earlier. If today's dinner isn't posted by
  **4:30 PM**, admins get a reminder. At **5:30 PM**, customers who haven't answered get one.

**Lunch side dishes**
- After saying yes to lunch, a customer answers **Yes/No for each side dish**. A lunch yes is
  incomplete until every side dish is answered, the same rule as counts.
- Saying **no** to a side dish **takes its price off** that lunch. The bill shows a side dish only when
  the customer said yes to it.

## My calls, as proposed and accepted

1. A meal **locks** for posting, editing and deleting once its voting closes. This includes tomorrow's
   breakfast and lunch after 10 PM tonight.
2. The evening jobs cover **breakfast and lunch only**:
   - 6:05 PM: admin reminder, if neither breakfast nor lunch is posted for tomorrow.
   - 9 PM: customer reminder.
   - 10 PM: final count.

   Dinner gets its own jobs: 4:30 PM admin reminder, 5:30 PM customer reminder, and the **6 PM final
   count** to admins.
3. The phone schedules its own **5:30 PM dinner alert** for a posted, unanswered dinner. The 9 PM alert
   now looks at breakfast and lunch only.
4. Settings, with defaults:
   - `DINNER_CUTOFF_TIME=18:00`
   - `ADMIN_DINNER_REMINDER_TIME=16:30`
   - `CUSTOMER_DINNER_REMINDER_TIME=17:30`
5. The final count is marked as sent **per meal**, not per date, because the two cutoffs differ.

## Approaches considered

**Storing the side dish answer**
- **A count of 1 or 0 in `vote_counts` (chosen).** The existing count machinery already handles it:
  required answers, clearing on No, totals for the kitchen, reminders for missing answers. Only the
  limit (max 1), the bill deduction and the toggle UI are new.
- **A new table of side dish answers.** It's cleaner on paper, but duplicates all of the count logic.

**Which items ask yes/no**
- **Derived, not stored (chosen):** lunch, side group, and not per-piece or per-set. Lunch menus that are already
  posted start asking too. Customers who already said yes are reminded, as for a missing count.
- A new column copied when the menu is posted would miss menus that are already open.

## Behaviour details

- **Where yes/no applies:** lunch side dishes that aren't per-piece or per-set. A per-piece side dish
  keeps its stepper, where a count of 0 already means none. The admin "count" switch doesn't apply to
  these dishes.
- **Missing answers count as yes:** a side dish with no answer is billed, so existing and past bills don't change.
  Only an explicit 0 removes the price.
- **Per-meal voting status in the API:**
  - Each meal reports `votingOpen` and `closesAt`, e.g. "10:00 PM the night before" or "6:00 PM on the day".
  - The day keeps `votingOpen`, which is true if any meal is open, so older app builds still work.
  - The admin day view adds `mealsOpen` per meal type, which also covers meals not yet posted.
- **Manual "Send reminder":** allowed while any posted meal of the date is open. It covers only the meals
  still open.

## Left to the builder

Exact copy in the app and admin pages, styling of the Yes/No side dish toggle, and test layout.
