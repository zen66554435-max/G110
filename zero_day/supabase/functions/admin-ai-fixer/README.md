# ZERO DAY Admin AI Fixer — server setup

The admin panel component is integrated into `src/pages/Admin.tsx`. The Edge Function source is at `supabase/functions/admin-ai-fixer/index.ts`.

## Required server secrets

Set these in the Supabase project's Edge Function secrets (never in Vite variables or browser code):

- `OPENAI_API_KEY`: API key for the configured OpenAI model.
- `ZERO_DAY_GITHUB_TOKEN`: a fine-grained GitHub token restricted to `zen66554435-max/G110`, with repository **Contents: Read and write** and **Metadata: Read-only**.

Supabase provides `SUPABASE_URL` and `SUPABASE_ANON_KEY` to Edge Functions. Do not expose any of these values in the frontend.

## Deploy the function to an isolated Supabase development project

Do not deploy this function to the production Supabase project during preview testing. Link the Supabase CLI to a separate development project, set the two secrets there, then run:

```sh
supabase functions deploy admin-ai-fixer --project-ref YOUR_DEVELOPMENT_PROJECT_REF
```

The function requires a valid Supabase JWT and independently checks `has_role(..., 'admin')` on every request.

## Workflow and safety boundaries

1. Admin submits a problem description.
2. The function reads a bounded set of repository source files and asks the model for a diagnosis and proposed complete-file patches.
3. The UI shows the diagnosis, patch previews, tests to run, and risk.
4. Only after the admin clicks the apply button does the function create an `ai-fix/*` branch and write the allowlisted source files there.
5. The function does not merge, deploy production, run arbitrary shell commands, read private messages, modify database migrations, or change secrets/workflows/deployment settings.

A successful Cloudflare Pages preview build is not proof that the Edge Function is deployed or that AI/GitHub credentials are configured. Complete an end-to-end test in the isolated Supabase development project before considering this feature ready for production.
