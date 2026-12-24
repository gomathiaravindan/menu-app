# Parvathi's Kitchen

Three small apps in one repository:

| Folder | What it is | Who uses it |
|---|---|---|
| `apps/backend` | NestJS API, Postgres + TypeORM, scheduled reminders and billing | both apps |
| `apps/admin` | React web app (Vite) | the kitchen admin |
| `apps/mobile` | React Native app (Expo) | customers |

## What each app does

**Admin (web)**
- **Dishes**: onboard dishes. Pick the meal time first, then the group it belongs to (breakfast and dinner: main dish, side dish; lunch: main dish (rice, special rice), curry, side dish), a name, a price and how it is priced: **per piece** (price × how many the customer asks for), **per set** (main dishes only, e.g. a pair of pooris: set price × how many sets, with 2 to 10 pieces in a set) or **fixed**. Tick "Ask customers how many" to make customers enter a count (always on for per-piece and per-set dishes). Lunch side dishes that are not per piece are asked **yes or no** instead: a customer who says no to a side dish does not pay for it. Hide a dish you no longer make.
- **Menu**: post or edit breakfast, lunch and dinner separately for tomorrow (the default) or any later weekday by ticking that meal's dishes. Today's dinner can still be posted until 6 PM; a meal locks once its answers close. A meal costs its fixed dishes plus each per-piece dish × the count the customer chose.
- **Votes**: pick a day and see every customer's answer for breakfast, lunch and dinner (✓ yes, ✗ no, – not voted), with each customer's counts (e.g. "Dosa 3, Vada 1") and a **Dishes to make** total per meal (lunch side dishes show as "Appalam 7 of 9"). A yes without its counts shows "count missing". **Send reminder** reminds only the customers who have not answered yet (while voting is open).
- **Month**: every day of a month with each meal's menu, yes/no counts and the total of each counted dish. Click a day to open it on the Menu tab.
- **Customers**: onboard a customer (name, 10-digit phone, first password, and the meals they subscribe to; all three by default), change a customer's meals with the ☕ 🍛 🍲 chips, reset a password, deactivate.
- **Bills**: every customer's bill for any month (a running total until it is final), plus the month's most valuable customers. Click a customer to see each day's meals and prices.
- **Reminders**: reminders the system sends you (see below), with an unread badge.

**Customer (mobile)**
- **Menu**: today's and upcoming days for the meals the customer subscribes to, with each meal's dishes and prices and Yes or No for each meal. Dishes that ask for a count have a − / + stepper, and lunch side dishes have Yes / No buttons; Yes stays off until every one is answered, and **Save changes** updates them later. Breakfast and lunch answers can change until 10 PM the night before, dinner until 6 PM on the day.
- **Reminders**: reminders from the kitchen system, plus a 9 PM reminder on the phone the evening before a meal day, only if the customer has not yet answered breakfast and lunch (or said yes without the counts), and a 5:30 PM reminder for a posted dinner they have not answered.
- **Bills**: the current month's running total, updated every day (tap for each day's meals, dishes and prices, e.g. "Dosa · 3 × ₹15 = ₹45"). On the last day of the month at 6 PM the final bill arrives as a summary with the total and a thank-you message.
- **Profile**: the customer's name, phone number and member-since date, **My meals** (turn breakfast, lunch or dinner on or off; at least one stays on; dropping a meal removes its answers for days still open for voting), a change-password form (current password, new password twice, at least 6 characters) and Log out. Name and phone are changed by the admin.

## Rules and their settings

- **Meal subscriptions**: customers see, answer and get reminded about only the meals they subscribe to. The Votes tab and Month counts list a customer only under their meals (plus any answer they gave before unsubscribing, which still counts for the bill).

All times are India time (Asia/Kolkata). Each can be changed with an environment variable on the backend.

Breakfast and lunch are posted the evening before the day they are for; dinner can be posted the evening before or on the day itself. Each weekday can have breakfast, lunch and dinner, each with its own price; a customer is charged for every meal they said yes to. There are no meals on Saturday and Sunday: menus cannot be posted for those days and no reminders go out the evening before.

| Rule | Default | Setting |
|---|---|---|
| Admin posts tomorrow's breakfast and lunch | 5 to 6 PM (not enforced) | none |
| Admin reminder if neither breakfast nor lunch is posted for tomorrow (weekdays) | 6:05 PM | `ADMIN_REMINDER_TIME` |
| Reminder to customers who have not answered tomorrow's breakfast and lunch | 9:00 PM | `CUSTOMER_REMINDER_TIME` |
| Voting closes for tomorrow's breakfast and lunch; admin gets their final count | 10:00 PM | `VOTE_CUTOFF_TIME` |
| Admin reminder if today's dinner is not posted (weekdays) | 4:30 PM | `ADMIN_DINNER_REMINDER_TIME` |
| Reminder to customers who have not answered today's dinner | 5:30 PM | `CUSTOMER_DINNER_REMINDER_TIME` |
| Voting closes for today's dinner; admin gets its final count | 6:00 PM | `DINNER_CUTOFF_TIME` |
| Bills are published (last day of the month) | 6:00 PM | `BILL_PUBLISH_TIME` |
| Price of a meal when the admin leaves it blank (after the last price used for that meal) | ₹100 | `DEFAULT_MEAL_PRICE` |

Times are `HH:MM`, 24-hour, India time. The text shown in the two apps mentions 10 PM, 6 PM and 5:30 PM, so update it if you change those times. A meal can no longer be posted, changed or removed once its voting closes.

- **Bill** = the sum of the price of every menu in the month the customer said Yes to.
- **Valuable customers** = top 10 by meals taken in the month, then by amount.
- Customers with no meals in a month get no bill.

## Running it locally

Needs Node 20+ and Docker (or any Postgres 14+).

```bash
cp .env.example .env            # then set POSTGRES_PASSWORD
docker compose up -d            # Postgres on localhost:5432
npm install                     # installs backend + admin

# Backend: put the settings from apps/backend/.env.example in your environment
# (or copy it to apps/backend/.env and edit it), then:
npm run backend                 # http://localhost:3000, API docs at http://localhost:3000/docs

npm run admin                   # http://localhost:5173

cd apps/mobile && npm install
EXPO_PUBLIC_API_URL=http://<your-computer-ip>:3000 npx expo start   # scan the QR code with Expo Go
```

On first start the backend creates the admin account from `ADMIN_PHONE` and `ADMIN_PASSWORD`. Log in to the admin app with those, add customers, and give each customer their phone number and first password.

`DB_SYNC=true` lets TypeORM create the tables automatically. That is fine for a first version; switch to migrations before you have real data you care about.

### Push notifications

Reminders are always stored and shown inside both apps. The customer phone also schedules its own 9 PM reminder. For server-sent pushes (for example "your bill is ready"), create an EAS project (`npx eas init`), which adds `extra.eas.projectId` to `apps/mobile/app.json`; the app then registers itself for pushes after login.

## Checks

```bash
cd apps/backend && npm run typecheck && npm test
cd apps/admin && npm run build
cd apps/mobile && npx tsc --noEmit
```
