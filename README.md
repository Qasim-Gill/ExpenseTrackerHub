# expenseHub

expenseHub is a personal expense tracker built with **React, JavaScript, Vite, and Supabase**. Sign in to manage categories and expenses in PKR, attach private receipts, review monthly spending, and download CSV reports.

I built this project to practice using **Supabase Auth, Postgres, the Data API, row-level security, Storage, SQL functions, Edge Functions, and the Supabase CLI** together in one application.

## Features

| Area | What you can do |
| --- | --- |
| Account | Sign up or sign in with email and password, stay signed in across refreshes, and sign out. |
| Categories | Create, rename, and delete your own categories. A category stays in place while expenses reference it. |
| Expenses | Create, edit, and delete expenses. Search by title, filter by category or date range, and sort by date or amount. The list shows 20 rows at a time and the exact matching count. |
| Receipts | Attach, replace, preview, and remove one private receipt per expense. JPEG, PNG, and PDF files up to 5 MiB are supported. |
| Dashboard | Choose a month to see total spending, transaction count, the largest expense, a category chart, and the five most recent expenses. An empty month shows zero totals. |
| Reports | Pick an inclusive date range and download up to 500 matching expenses as `expenses.csv`. |

## How expenseHub uses Supabase

```mermaid
flowchart LR
  App["React app and Supabase JS"] --> Auth["Supabase Auth"]
  App --> API["Data API"]
  App --> Storage["Private receipts bucket"]
  App --> Edge["CSV Edge Function"]
  Edge --> API
  API --> DB["Postgres and row-level security"]
  Storage --> DB
```

| Supabase feature | Implementation |
| --- | --- |
| **Auth** | Uses `signUp()`, `signInWithPassword()`, `onAuthStateChange()`, and `signOut()`. The app prompts for email confirmation when the project requires it and shows the workspace after a session is available. Application rows reference the built-in `auth.users` table. |
| **Postgres** | Owns the `categories` and `expenses` tables, with generated UUIDs, foreign keys, indexes, and validation constraints. Amounts use `numeric(12,2)` and expense dates use `date`. A composite foreign key ensures an expense can reference only a category owned by the same user. |
| **Row-level security** | `categories_own` and `expenses_own` restrict CRUD to rows where `user_id = auth.uid()`. Postgres defaults the owner on inserts. The `USING` rules control access to existing rows and the `WITH CHECK` rules validate inserted or updated rows. |
| **Data API** | The Supabase JavaScript SDK runs CRUD and relationship queries. Expense search is debounced by 300 ms and uses `ilike` on titles. Date and category filters, stable sorting, exact counts, and page ranges all run in Supabase. |
| **Storage** | The private `receipts` bucket enforces file type and size limits. Separate policies on `storage.objects` control access to receipt files. Owners can generate a signed preview URL valid for 60 seconds. |
| **SQL functions and RPC** | The Dashboard invokes `get_expense_summary(start_date, end_date)` with `supabase.rpc()`. Postgres calculates the full month's totals and category breakdown. A separate query fetches the five newest expenses. The repo also includes the category-level `monthly_spending(month_start)` helper. Both functions use `SECURITY INVOKER` so the caller's RLS policies apply. |
| **Edge Functions** | The Reports page invokes `generate-expense-report` on Supabase's Deno-compatible Edge Runtime. It validates the caller, forwards the user's JWT to the Data API, and generates the CSV. |
| **CLI and configuration** | Versioned SQL files define the database setup. `supabase/config.toml` defines the current Storage settings and function entry points. The CLI applies migrations, syncs bucket settings, sets function environment variables, and deploys Edge Functions. |

### Private receipt workflow

Each expense stores one active `receipt_path` in the form `<user-uuid>/<expense-uuid>/<file-uuid>.<extension>`. The upload policy checks the user folder and verifies that the expense exists and belongs to the caller. The read and delete policies check the folder and the object's `owner_id`. Signed URLs grant temporary access to whoever holds the link. [Supabase Storage access control](https://supabase.com/docs/guides/storage/security/access-control)

Replacing a receipt uploads to a fresh key with `upsert: false`, updates the expense's key, and then removes the old object. Removing a receipt clears its key first. Deleting an expense removes the row before cleaning up its file. If a write response is ambiguous, the app rereads the row before deleting an object. Failed cleanup can be retried in the same browser tab, including after a refresh.

### CSV export workflow

The form sends `start_date` and `end_date` as `YYYY-MM-DD`. The SDK sends the project publishable key in `apikey` and the user's access token in `Authorization`. The gateway verifies the JWT and the handler resolves the user through `auth.getUser()`. The handler queries expenses using that same token, so Postgres still enforces RLS. [Supabase authorization headers](https://supabase.com/docs/guides/functions/auth-headers)

The function requests up to 501 rows and uses an exact count to detect oversized or incomplete results. Invalid dates return HTTP `400`, signed-out requests return `401`, and ranges with more than 500 expenses return `413`. It quotes commas, quotes, and newlines, and prefixes formula-like text with an apostrophe. The browser downloads `Title,Category,Amount,Date` as a CSV, with a header row for an empty range.

## Run locally

Use **Node.js 22.12+ or 24 LTS**, npm, and a hosted Supabase project. Run the commands from the repository root. The Supabase CLI is included as a development dependency.

### Configure Supabase

For a fresh Supabase project, enable the Email provider. If email confirmation is enabled, set the Auth **Site URL** to the URL where you will run Vite, typically `http://localhost:5173`. Copy the project URL and publishable key from Supabase's **Connect** dialog.

```bash
npm ci
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push --remote
npx supabase seed buckets --remote
npx supabase secrets set APP_PUBLISHABLE_KEY=YOUR_PROJECT_PUBLISHABLE_KEY
npx supabase functions deploy generate-expense-report --use-api
```

The initial migration creates the `receipts` bucket and its policies. `seed buckets --remote` applies the current settings from `supabase/config.toml`. The CSV function needs a Data API row limit of at least **501**. The repo declares **1,000** for local development, and the hosted project's **Max rows** setting controls the deployed Data API. [Supabase CLI and migrations](https://supabase.com/docs/guides/local-development/database-migrations)

### Start the frontend

Create `.env.local` from [`.env.example`](.env.example) and fill in the values for the same project. Both browser variables use public project configuration. Keep privileged keys and the database password outside Vite environment variables and Git.

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PROJECT_PUBLISHABLE_KEY
```

```bash
npm run dev
```

Open the local URL printed by Vite, create an account, and add a category before creating your first expense. Run `npm run build` to generate the production files in `dist/` and `npm run preview` to serve that build locally.

## Repository guide

| Path | What's there |
| --- | --- |
| [`src/features/`](src/features/) | Auth, categories, expenses, receipts, dashboard, and reports. |
| [`src/lib/supabase.js`](src/lib/supabase.js) | Shared Supabase client and SDK result handling. |
| [`supabase/config.toml`](supabase/config.toml) | Storage limits, Data API settings, and Edge Function configuration. |
| [`supabase/migrations/`](supabase/migrations/) | Four SQL migrations covering the expense tables and RLS, the private bucket and its policies, the monthly category helper, and the dashboard summary. |
| [`supabase/functions/generate-expense-report/`](supabase/functions/generate-expense-report/) | The date-range CSV endpoint used by Reports. |
| [`supabase/functions/_shared/`](supabase/functions/_shared/) | CSV escaping and date-range validation. |
| [`supabase/functions/export-expenses/`](supabase/functions/export-expenses/) | The scaffold's monthly CSV endpoint. |
| [`ExpenseHub_Supabase_Workbook.docx`](ExpenseHub_Supabase_Workbook.docx) | The workbook that guided the implementation. |

## Moving to another Supabase project

For a fresh project, the setup commands recreate the schema, policies, and empty bucket, then deploy the report endpoint. Use the destination project's publishable key in the browser and function configuration.

To move an existing installation, export and restore the expense data and Auth users, then transfer the receipt files through Storage or an S3-compatible tool. Preserve user and expense IDs, object keys, and Storage ownership so existing references and access policies continue to work. Test a migrated receipt with a normal user session before switching the frontend to the destination. [Supabase backup restore](https://supabase.com/docs/guides/platform/migrating-within-supabase/dashboard-restore) · [Storage ownership](https://supabase.com/docs/guides/storage/security/ownership)

## Verify with two accounts

Use separate browser profiles and synthetic records.

1. Create categories and expenses as account A. Account B's expense list, Dashboard totals, and CSV should reflect B's own records. Direct SDK attempts to read or change A's rows as B should return no rows or an error.
2. Upload a receipt as A, then preview, replace, and remove it. Storage should reject B's download and signed URL requests for A's receipt. Try an unsupported file type and a file larger than 5 MiB.
3. Switch the Dashboard to an empty month. Check that totals are zero and the chart and recent list show empty states.
4. Export a date range containing commas, quotes, newlines, and formula-like titles. Verify the CSV preserves the text as cells. A range with 500 rows downloads successfully, while 501 returns the range-limit message.
