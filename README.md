# expenseHub

JavaScript React app for tracking personal expenses with Supabase Auth, Postgres, Storage, and Edge Functions. Sign in with email and password to manage records on the Categories and Expenses pages. The feature API modules also provide receipt and report helpers.

The Expenses page searches titles and filters by category and date in Supabase. Sort by date or amount and use the matching count and page controls to browse 20 results at a time.

The Dashboard shows monthly spending in PKR, the transaction count, the largest expense, category totals, and the five most recent expenses in the selected month.

The Reports page downloads a CSV for an inclusive date range. Each export contains up to 500 of the signed-in user's expenses.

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
      generate-expense-report/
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
supabase secrets set APP_PUBLISHABLE_KEY=YOUR_PROJECT_PUBLISHABLE_KEY
supabase functions deploy generate-expense-report
```

The migrations create user-owned tables, enable row-level security, install the private receipt bucket, and add the monthly spending functions. The CSV Edge Function uses the signed-in user's token, so database row policies still apply to its queries. Supabase supplies the project URL at runtime. `APP_PUBLISHABLE_KEY` uses the same project key as the frontend. [Database migrations](https://supabase.com/docs/guides/local-development/database-migrations) · [Edge Function environment variables](https://supabase.com/docs/guides/functions/secrets)

## Feature APIs

| Module | What the starter provides |
| --- | --- |
| Categories | List, create, rename, and delete. Move or delete all expenses in a category before deleting it. |
| Expenses | List, create, edit, and delete. Pass `category_id`, `title`, `amount`, and `expense_date` (YYYY-MM-DD). `description` and `receipt_path` are optional. The amount is stored to two decimal places in one currency. |
| Receipts | Attach or replace from the expense form. Use **View receipt** to open a signed link valid for 60 seconds, or **Remove receipt** to detach the file. JPEG, PNG, and PDF files up to 5 MiB (5,242,880 bytes) are allowed. |
| Reports | `exportExpenseReport(start, end)` invokes the Edge Function and returns a CSV Blob. Select dates and click **Download CSV** on the Reports page. |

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

## CSV reports

`generate-expense-report` accepts a POST body with `start_date` and `end_date` as `YYYY-MM-DD` dates. The gateway verifies the JWT. The handler checks the user with `auth.getUser()` and forwards the caller's token to the Data API. The request body supplies only the date range.

The query orders by expense date and ID and requests at most 501 rows. The extra row detects an oversized report, and the exact count protects against a lower Data API limit silently trimming the CSV. Keep the Data API maximum at 501 or higher. Invalid dates return 400, unsigned requests return 401, and ranges matching more than 500 expenses return 413. A valid range with zero expenses downloads the header row.

The result includes `Title,Category,Amount,Date`. Quoting preserves commas, quotes, and newlines. A leading apostrophe neutralizes formula-like values in spreadsheets. The browser downloads the response as `expenses.csv` and releases the temporary object URL. [Invoking Edge Functions](https://supabase.com/docs/reference/javascript/functions-invoke)
