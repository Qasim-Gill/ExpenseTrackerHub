# expenseHub

JavaScript React app for tracking personal expenses with Supabase Auth, Postgres, Storage, and Edge Functions. Sign in with email and password to manage records on the Categories and Expenses pages. The feature API modules also provide receipt and report helpers.

The Expenses page searches titles and filters by category and date in Supabase. Sort by date or amount and use the matching count and page controls to browse 20 results at a time.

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
| Receipts | Upload using `session.user.id` and the saved expense ID, then save the returned object key as `receipt_path` on the expense. Pass that key to download or delete the receipt. PDF, JPEG, PNG, and WebP files up to 10 MiB are allowed. Delete receipts through Storage when removing an expense. |
| Reports | Pass a month such as `2026-12` to `getMonthlySpending` for counts and totals by category. `exportMonthlyExpenses` returns a CSV Blob for the UI to download. |

After connecting, use two accounts to check that the second account cannot read or change the first account's expense rows, open its receipt paths, or include its expenses in a CSV export.
