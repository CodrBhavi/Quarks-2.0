# Authentication, database and project persistence

QUARKS keeps its existing C++/WebAssembly simulation in the browser. Supabase
supplies account management and PostgreSQL storage around it. Public pages,
learning material, the Lab page and public circuits need no account.

## Architecture

| Layer | Responsibility |
| --- | --- |
| Supabase Auth | Registration, sign-in, sign-out, session restore, password storage |
| PostgreSQL (`public.profiles`) | Display name, email, timestamps for each auth user |
| PostgreSQL (`public.projects`) | One canonical circuit per project plus generated OpenQASM and Python sources |
| PostgreSQL (`public.experiments`) | Simulation history metadata (engine, shots, elapsed time) |
| Browser | Circuit editing and every simulation, through the existing WASM engine |
| Row Level Security | The only access control for private projects and experiment history |

The canonical circuit state is the editor circuit. On save it is converted to the
engine circuit (`Circuit` in `src/features/circuit/types.ts`), validated, stored
as JSON, and both sources are generated from that same state. No second
simulator exists and no result arrays are uploaded.

The browser uses only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. The
service-role key is never referenced by frontend code.

## Local Supabase setup

1. Install Docker Desktop and the Supabase CLI.
2. From the repository root:

   ```bash
   supabase init          # creates supabase/config.toml, keeps our migrations
   supabase start         # starts local Postgres, Auth, REST and Studio
   supabase db reset      # applies supabase/migrations/*.sql
   ```

3. `supabase status` prints the local API URL and the anon key.
4. Copy `frontend/.env.example` to `frontend/.env.local` and fill in those two
   values:

   ```bash
   VITE_SUPABASE_URL=http://127.0.0.1:54321
   VITE_SUPABASE_ANON_KEY=<local anon key from supabase status>
   ```

5. Restart the dev server: `npm.cmd run dev` in `frontend/`.
6. Open <http://127.0.0.1:5173/signin> and create an account. For a local
   project, confirmation email is delivered to Mailpit at
   <http://127.0.0.1:54324>.

Never commit `frontend/.env.local`. The root `.gitignore` already excludes it.

### Hosted project (only if you choose to use one)

Create a Supabase project, run the migration in the SQL editor, and put that
project's URL and anon key in `frontend/.env.local`. Do not deploy this
repository from this change.

## Migration

`supabase/migrations/20261219120000_init_auth_projects.sql` creates:

- `profiles` with `id uuid references auth.users`, `display_name`, `email`,
  `created_at`, `updated_at`, plus a trigger that fills a profile for each new
  auth user.
- `projects` with owner, name, description, `circuit_ir jsonb`, `qasm_source`,
  `python_source`, `editing_mode`, `qubit_count`, `classical_bit_count`,
  `visibility`, timestamps.
- `experiments` with user, project, circuit snapshot, execution configuration,
  result metadata and execution timestamp.
- RLS policies:
  - projects: select when `visibility = 'public'` or `owner_id = auth.uid()`;
    insert/update/delete only for the owner.
  - experiments: read and delete only your own rows; insert only for your own
    project.
  - profiles: read and update only your own row.
- `save_project_content(...)`, a `security invoker` function that inserts with
  `owner_id = auth.uid()` and updates only rows the caller owns. It never
  changes description or visibility, so a save cannot unpublish a project.

Public users (`anon`) receive `select` on projects only. They cannot insert,
update or delete anything.

## Frontend integration

| File | Change |
| --- | --- |
| `src/lib/supabase/client.ts` | Reads the public env values; returns `null` when they are absent |
| `src/services/auth/AuthProvider.tsx` | Session state, sign-in, sign-up, sign-out |
| `src/services/auth/pendingAction.ts` | Keeps the requested destination across sign-in |
| `src/pages/SignInPage.tsx` | Integrated sign-in and registration page (no modal) |
| `src/components/auth/RequireAuth.tsx` | Guards the `/editor` workspace |
| `src/services/projects/supabaseProjectRepository.ts` | Profiles, projects, experiments queries |
| `src/App.tsx` | Auth provider, `/signin` route, guarded actions, project restore |
| `src/components/layout/AppShell.tsx` | "Sign in" label / account chip |
| `src/pages/EditorPage.tsx` | Autosave, manual save and experiment history |
| `src/pages/SavedCircuitsPage.tsx` | Private projects when signed in, public gallery otherwise |
| `src/pages/SettingsPage.tsx` | Account card and sign-out |

### Protected actions

The workspace route, Start Experimenting, example circuits, opening a saved
circuit, importing `.qasm`, editing, running, exporting, saving, deleting and
changing visibility all require a session. A guest is sent to `/signin` with the
requested URL; after success the app continues to that URL. The draft stays in
`localStorage`, so unsaved edits survive the sign-in detour.

### Still public

Home, Learn, About, policies, the Advanced Lab page and the public circuit list
load without a session.

## Tests

```bash
cd frontend
npm.cmd run typecheck
npm.cmd test
```

The new tests cover auth continuation safety and the Supabase repository
contract against a mocked client. RLS behaviour itself requires a running local
Supabase instance (Docker + Supabase CLI), which is not installed on this
machine; see "Limitations" below.

## Limitations and next steps

- No local Supabase instance was available here (no Docker, no Supabase CLI), so
  the SQL policies were reviewed but not executed against a live database.
- The `.py` import mentioned in the task is not supported by the existing app;
  only `.qasm` import exists and it is now protected.
- Experiment history is stored but has no browsing screen yet.
- Autosave saves the draft circuit even before a manual Save; the first save
  also creates the project row.
- Offline editing is not supported; the editor needs a session and network
  access to Supabase.
