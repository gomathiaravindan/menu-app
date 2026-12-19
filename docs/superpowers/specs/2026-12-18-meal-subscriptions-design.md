# Meal subscriptions — short design

## Why
Customers only take some meals (e.g. lunch only). The app should show each customer only the meals they
subscribe to, so they are not asked about meals they never eat.

## What it does
- Each customer subscribes to any of breakfast, lunch, dinner (at least one).
- The customer app shows only subscribed meals. A day with none of their meals posted is not shown.
- The customer still says Yes or No every day for each subscribed meal (subscribing is not an automatic yes).
- Customers change their meals on the Profile tab; the admin can set them on the Customers tab
  (when onboarding and later).

## Approaches
1. **A list of meals on each customer** — `users.meals`, default all three. **Picked**: smallest change,
   no join, covers the need; no subscription history (not needed: bills use Yes answers).
2. A subscriptions table (customer × meal) — room for start/end dates later; more code for nothing today.
3. Three yes/no columns — every rule checks three fields; a new meal time means a new column.

## Rules (decided)
- New column `users.meals` (text list), default `breakfast,lunch,dinner`, so existing customers lose nothing.
- A customer must keep at least one meal (400 "Choose at least one meal").
- Votes tab, Month counts and the "not voted" number count only customers subscribed to that meal.
- Reminders (9 PM server reminder, Send reminder, count-missing nudges, phone-local 9 PM alert) only
  consider subscribed meals — they follow from "not voted" above and the app's own filtered list.
- Voting on a meal you are not subscribed to is refused (403 "You are not subscribed to <meal>").

## Calls made by Claude (correct if wrong)
- Unsubscribing removes that customer's answers (and counts) for that meal on days still open for voting,
  so they are not billed for a meal they can no longer see. Past and closed days stay, so bills never change.
- Re-subscribing does not bring answers back: they answer again.

## Not in scope
- Start/end dates or pausing a subscription, per-weekday subscriptions, subscription pricing.
