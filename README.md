# React + TypeScript + Vite

## Supabase

The application reads published places and reviews from Supabase. Signed-in users can submit reviews and place suggestions, save favorites, reply to reviews, and report content. Their account page reads their activity and saved places. Review and place publication are moderated from the admin page.

The project URL and anonymous key are read from `.env` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Apply `supabase/migrations/202612020001_initial_schema.sql` in the Supabase SQL Editor before using the app; it creates the tables, row-level security policies, profile trigger, and initial places.

To grant an account moderator access, run this once in the SQL Editor after that account has registered, replacing the email:

```sql
update public.profiles p
set role = 'admin'
from auth.users u
where p.id = u.id and u.email = 'admin@example.com';
```

The browser uses only the Supabase anonymous key. Never put a service-role key in a `VITE_` variable.

## Vercel deployment

`vercel.json` routes application paths back to the Vite single-page app. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the Vercel project environment before deploying, then apply the Supabase migration to the intended database. The `.env` file is ignored by Git; `.env.example` lists the required variable names without values.

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
