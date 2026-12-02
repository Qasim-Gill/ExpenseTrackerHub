# expenseHub

JavaScript React app for tracking personal expenses with Supabase Auth, Postgres, Storage, and Edge Functions. Sign in with email and password to manage records on the Categories and Expenses pages. The feature API modules also provide receipt and report helpers.

The Expenses page searches titles and filters by category and date in Supabase. Sort by date or amount and use the matching count and page controls to browse 20 results at a time.

The Dashboard shows monthly spending in PKR, the transaction count, the largest expense, category totals, and the five most recent expenses in the selected month.

## Project layout

```text
expenseHub/
  .env.example
  index.html
  src/
    App.jsx
    main.jsx
    styles.css
    lib/
      supabase.js
    features/
      auth/           # Sign-up, sign-in, and session state
      categories/     # Category CRUD
      dashboard/      # Monthly summary and recent expenses
      expenses/       # Expense CRUD
      receipts/       # Private receipt uploads and downloads
      reports/        # Monthly spending and CSV export
  supabase/
    config.toml
    migrations/       # Tables, row policies, private bucket, and report function
    functions/
      export-expenses/
        index.js
```

## Run the frontend

Use Node.js 22.12+ or Node.js 24 LTS. From the project folder in PowerShell, run:

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

With empty environment values, the app displays the setup screen. To connect it, copy your Project URL and publishable key from the Supabase Connect dialog into `.env.local`, then restart Vite. Keep service-role and secret keys out of the frontend. If email confirmation is enabled, set your Supabase Auth Site URL to the Vite URL for local development. [Supabase Auth for React](https://supabase.com/docs/guides/auth/quickstarts/react)

## Set up the backend

Create a Supabase project and install the Supabase CLI. Run these commands from the repository root and replace `YOUR_PROJECT_REF` with your project's reference:

```powershell
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
supabase functions deploy export-expenses
```

The migrations create user-owned tables, enable row-level security, install the private receipt bucket, and add the monthly spending function. The CSV Edge Function uses the signed-in user's token, so database row policies still apply to its queries. Supabase supplies the function's environment variables. [Database migrations](https://supabase.com/docs/guides/local-development/database-migrations) · [Edge Function environment variables](https://supabase.com/docs/guides/functions/secrets)

## Feature APIs

| Module | What the starter provides |
| --- | --- |
| Categories | List, create, rename, and delete. Move or delete all expenses in a category before deleting it. |
| Expenses | List, create, edit, and delete. Pass `category_id`, `title`, `amount`, and `expense_date` (YYYY-MM-DD). `description` and `receipt_path` are optional. The amount is stored to two decimal places in one currency. |
| Receipts | Attach or replace from the expense form. Use **View receipt** to open a signed link valid for 60 seconds, or **Remove receipt** to detach the file. JPEG, PNG, and PDF files up to 5 MiB (5,242,880 bytes) are allowed. |
| Reports | Pass a month such as `2026-12` to `getMonthlySpending` for counts and totals by category. `exportMonthlyExpenses` returns a CSV Blob for the UI to download. |

After connecting, use two accounts to check that the second account cannot read or change the first account's expense rows, open its receipt paths, or include its expenses in a CSV export.

## Private receipt storage

The `receipts` bucket is private. The database stores the object key in `receipt_path` using the form `<user-uuid>/<expense-uuid>/<random-uuid>.<extension>`. Storage sets `owner_id` from the uploader's session. Browser file validation gives immediate feedback, and the bucket enforces the same size and MIME limits for direct uploads.

The original migration installs the bucket and its object policies. `supabase/config.toml` declares the current bucket settings. Use `npx supabase seed buckets --remote` with the linked project to apply them through Storage, or check them in **Storage → receipts → Edit bucket**. [Supabase bucket configuration](https://supabase.com/docs/guides/local-development/database-migrations)

| Policy on `storage.objects` | What it checks |
| --- | --- |
| INSERT | `WITH CHECK` validates the new object. The first folder must match `auth.uid()`, and the second must identify an expense that belongs to that user. |
| SELECT | `USING` limits listing, downloads, and signed URL creation to the caller's folder and objects they own. |
| DELETE | `USING` applies the same ownership checks to removal. |

Every policy applies to authenticated users in the `receipts` bucket. Uploads create a new UUID key with `upsert: false`, so they need only INSERT permission. A signed link grants access to anyone who has it until it expires. Test with two normal user sessions because elevated credentials bypass these policies. [Supabase Storage access control](https://supabase.com/docs/guides/storage/security/access-control)

The expense row holds one active receipt key. To replace a receipt, the app uploads a new object, switches the row to the new key, and then removes the old object. Removing a receipt clears the row's key first. Deleting an expense removes its row first. If a cleanup request fails, **Retry receipt cleanup** remains available in the same browser tab after a refresh. The retry checks the row again before deleting a file.

## Dashboard and database function

React sends the first and last dates of the selected month to `get_expense_summary` through `supabase.rpc()`. PostgreSQL computes the sum, count, maximum, and category totals. A separate query returns up to five rows from the same date range. Both calls use the signed-in session. The summary function runs with `SECURITY INVOKER`, so existing row-level security applies. [Supabase database functions](https://supabase.com/docs/guides/database/functions)
