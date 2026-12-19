# Dishes, per-item prices and counts — design

Date: 2026-12-14. Builds on `2026-12-14-meals-per-day-design.md`.

## Intent

Today a meal is free text with one price, and a customer only says yes or no. The kitchen needs to know **how many** of some dishes to make (dosas, idlis, chapatis, vadas…) and to **charge per piece** for some dishes. So:

- The admin sets up a list of dishes once, grouped per meal, each with a name, a price, a pricing kind and a count switch.
- Posting a meal means ticking dishes from that list.
- A customer who says **Yes** to a meal gets every dish posted for it and must enter a count for each dish that has counting on.
- The admin sees per-dish totals for each meal; bills charge fixed dishes once and per-piece dishes × count.

## Decisions (made with the user)

Approved by the user on 2026-12-14.

- **Whole meal, with counts:** Yes = every posted dish. Counts are required for every counted dish before Yes is saved. No = no counts.
- **Pricing kind is chosen per dish when it is set up:** *per piece* (price × count; counting always on) or *fixed* (charged once per Yes; counting optional, only to plan cooking).
- **Fixed dish groups:** Breakfast: Main dish, Side dish. Lunch: Main dish (rice — plain and special rices), Curry, Side dish. Dinner: Main dish, Side dish. A meal is the combination of the dishes ticked across its groups.
- **Adding a dish:** the admin picks the meal time first; the form then shows only that meal's groups.
- **Approach A:** relational tables (`dishes`, `menu_items`, `vote_counts`).

## Calls I made (the user can correct)

- A count may be 0 ("none of this one") but not blank. Upper limit 50 per dish.
- Price, pricing and count switch are **copied into the posted menu** when a dish is first ticked; later edits to the dish do not change already-posted menus or bills.
- Re-posting a meal keeps rows (and customers' counts) for dishes still ticked, removes unticked ones (with their counts), adds new ones.
- Dishes are **hidden**, never deleted, so old menus and bills keep their names.
- A customer who said Yes but is missing a count for a counted dish (added after they voted) counts as **not fully answered**: shown as "count missing" on the Votes tab and included in the 9 PM and manual reminders. Their Yes still stands; the bill charges the fixed part plus counts given.
- Old free-text menus (posted before this change) have no dishes: they keep showing their text and are billed at their stored price, as one fixed item.
- Same dish name in two meals (e.g. chutney at breakfast and dinner) = two dishes, one per meal.

## Data model

New entities (TypeORM, `synchronize`):

`dishes` — `id uuid`, `meal varchar (MealType)`, `group varchar` (see groups), `name varchar`, `price int` (rupees), `pricing varchar ('per_piece' | 'fixed')`, `countEnabled boolean` (forced true when per_piece), `active boolean default true`, `createdAt`.

`menu_items` — `id uuid`, `menuId` (FK menus, cascade delete), `dishId uuid nullable` (FK dishes, set null), `group`, `name`, `price int`, `pricing`, `countEnabled`, `position int`. Unique (`menuId`, `dishId`).

`vote_counts` — `id uuid`, `menuItemId` (FK menu_items, cascade delete), `userId` (FK users, cascade delete), `count int`. Unique (`menuItemId`, `userId`).

Existing `menus`: keep `items` (now a generated summary, e.g. "Dosa, Vada, Coconut chutney") and `price` (now **the sum of fixed-price items**, or the old price for legacy menus). This keeps the existing bill sum working: a Yes vote is charged `menu.price + Σ(per_piece item price × that customer's count)`.

Groups: `breakfast: main | side`, `lunch: main | curry | side`, `dinner: main | side`. Labels: Main dish, Curry, Side dish (lunch's main dish is shown as "Main dish (rice)").

## API

Admin dishes (`/admin/dishes`, admin only): `GET` (all, hidden included, ordered meal → group → name), `POST {meal, group, name, price, pricing, countEnabled}`, `PATCH /:id` (any field incl. `active`). Validation: group must belong to the meal; price ≥ 0; per_piece forces countEnabled = true.

Posting: `PUT /admin/menus/:date/:meal` body becomes `{ dishIds: string[] }` (at least one, all active dishes of that meal). Server snapshots as above and recomputes `menu.items` and `menu.price`. Past/weekend rules unchanged.

Day summary (`GET /admin/menus/:date/votes`): each meal adds `items: [{id, name, group, price, pricing, countEnabled, total}]` (`total` = sum of counts from active customers who said yes) and per-person counts: `yes: [{id, name, counts: {menuItemId: n}, missing: boolean}]`. `defaultPrices` is dropped.

Month view: each meal adds `items: [{name, total}]` for counted items.

Customer: `GET /me/menus` meals include `items` and `myCounts: {menuItemId: n}`. `PUT /me/menus/:menuId/vote` body `{ yes: boolean, counts?: {menuItemId: n} }`. Yes requires a count (0–50 integer) for every counted item of that meal → else 400 `Please enter how many you want for: Dosa, Vada`. No deletes that customer's counts for the meal.

Bills: `compute` charges `menu.price` per Yes plus per-piece × count. `details` lists per meal: `lines: [{name, count | null, unitPrice, amount}]` (fixed lines have `count: null`), meal `price` = sum of lines.

Reminders: `customersMissingAVote` also includes Yes voters with a missing count. Final count body per meal: `Breakfast: 12 yes · Dosa 46, Vada 12`.

## UI

Admin **Dishes tab** (new): per meal, per group, a table of dishes (name, price, per piece/fixed, count on/off, hidden) with edit/hide. The add form asks **Meal time** first; the Group choices then list only that meal's groups, followed by name, price, per piece/fixed and count. Per piece locks count on.

Admin **Menu tab**: each meal card replaces the textarea and price with grouped checkboxes of active dishes for that meal (showing "₹15 / piece · count" or "₹30 · fixed"), then Post/Update/Remove. If the meal has no dishes yet: "Add dishes on the Dishes tab first." Legacy menus show their text with a note that re-posting replaces it.

Admin **Votes tab**: under the table, per meal, dish totals ("Dosa 46 · Vada 12"); each customer cell shows ✓ plus their counts ("✓ Dosa 3, Vada 1"), or "✓ count missing" in amber.

Admin **Month tab**: meal cell adds counted dish totals.

Customer **Menu screen**: each meal lists its dishes by group with prices; counted dishes have a stepper (− count +) starting blank ("–"). Yes is disabled until every counted dish has a number; when already Yes and counts change, the button reads "Save counts". Shows the meal total for the counts entered.

Customer and admin **bill breakdown**: per meal, one line per dish ("Dosa 3 × ₹15 = ₹45", "Sambar ₹20").

## Non-goals

Choosing individual dishes (whole meal only); per-customer prices; stock limits; deleting dishes.

## Left to the builder

Component structure and styling consistent with existing pages; exact Swagger DTO shapes; ordering within groups (by name).
