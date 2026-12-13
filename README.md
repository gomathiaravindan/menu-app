# Daily Menu

Three small apps in one repository:

| Folder | What it is | Who uses it |
|---|---|---|
| `apps/backend` | NestJS API, Postgres + TypeORM, scheduled reminders and billing | both apps |
| `apps/admin` | React web app (Vite) | the kitchen admin |
| `apps/mobile` | React Native app (Expo) | customers |

## What each app does

**Admin (web)**
- **Menu**: post or edit the menu for tomorrow (the default) or any later day, with a price per meal. See the live vote count (yes / no / not voted) and the number of meals to prepare.
- **Customers**: onboard a customer (name, 10-digit phone, first password), reset a password, deactivate.
- **Bills**: every customer's bill for any month (a running total until it is final), plus the month's most valuable customers.
- **Reminders**: reminders the system sends you (see below), with an unread badge.

**Customer (mobile)**
- **Menu**: today's and upcoming menus, tap Yes or No. Answers can change until 10 PM the night before.
- **Reminders**: reminders from the kitchen system, plus a daily 9 PM reminder on the phone.
- **Bills**: one bill per month, shown from the last day of the month at 6 PM.

## Rules and their settings

All times are India time (Asia/Kolkata). Each can be changed with an environment variable on the backend.

Menus are posted the evening before the day they are for.

| Rule | Default | Setting |
|---|---|---|
| Admin posts tomorrow's menu | 5 to 6 PM (not enforced) | none |
| Admin reminder if tomorrow's menu is not posted | 6:05 PM | `ADMIN_REMINDER_TIME` |
| Reminder to customers who have not voted for tomorrow | 9:00 PM | `CUSTOMER_REMINDER_TIME` |
| Voting closes for tomorrow's menu | 10:00 PM | `VOTE_CUTOFF_TIME` |
| Admin gets the final count to plan cooking | 10:00 PM | `VOTE_CUTOFF_TIME` |
| Bills are published (last day of the month) | 6:00 PM | `BILL_PUBLISH_TIME` |
| Price of a meal when the admin leaves it blank | ₹100 | `DEFAULT_MEAL_PRICE` |

Times are `HH:MM`, 24-hour, India time. The text shown in the two apps mentions 10 PM, so update it if you change the cutoff.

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
