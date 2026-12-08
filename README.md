# Al-Haqiqa News Platform

A news CMS where every article goes through a signed editorial workflow before it reaches the public. Journalists write and submit, editors approve and publish, administrators manage users. Access rules are enforced in the database with Postgres Row Level Security, not just in the UI.

Group project for **STTKC3033 Secure Software Development**, School of Computing, Universiti Utara Malaysia (semester A251, Dec 2025 – Jan 2026). Scaffolded with Lovable, backed by Supabase. See [Team](#team).

![Home page](docs/screenshots/home.png)

> Screenshots use sample data. The original Supabase project has been shut down, so the old deployment ([final-secure-software.vercel.app](https://final-secure-software.vercel.app)) no longer loads articles. See [Running it again](#running-it-again).

## Features

**Public portal**
- Latest six published articles on the home page, full article view at `/article/:id`
- Only `published` articles are readable without logging in (enforced by RLS)

**Journalist** (default role for every new signup)
- Write articles with title, category, summary, featured image URL and body
- Save as draft, edit, delete drafts
- Submit for review, which attaches a submission signature
- Track articles by status: Drafts / Pending / Approved / Published
- See the editor's rejection reason and resubmit

**Editor**
- Review queue of pending articles
- Approve & sign, reject with a reason, publish approved articles
- Delete published articles, browse article history with signatures

**Administrator**
- List all users with role counts
- Change a user's role, activate or deactivate accounts
- Settings page (notification toggles are UI only, not wired up)

**Editor + Administrator**
- Audit log of every article and user action, with search and filter by action type
- Editors only see editorial actions; admins see everything

## Article workflow

```mermaid
stateDiagram-v2
    [*] --> draft: journalist creates
    draft --> pending_review: submit + submission signature
    pending_review --> approved: editor approves + approval signature
    pending_review --> rejected: editor rejects with reason
    rejected --> pending_review: journalist edits and resubmits
    approved --> published: editor publishes
    published --> [*]: editor deletes
```

Every transition writes a row to `audit_logs`.

## Screenshots

| Journalist dashboard | My articles |
|---|---|
| ![](docs/screenshots/journalist-dashboard.png) | ![](docs/screenshots/my-articles.png) |
| **Write article** | **Editor review queue** |
| ![](docs/screenshots/editor-new-article.png) | ![](docs/screenshots/review-queue.png) |
| **User management** | **Audit logs** |
| ![](docs/screenshots/user-management.png) | ![](docs/screenshots/audit-logs.png) |
| **Login / sign up** | **Article page** |
| ![](docs/screenshots/auth.png) | ![](docs/screenshots/article.png) |

## Security design

| Concern | How it's handled |
|---|---|
| Privilege escalation | Roles live in a separate `user_roles` table that only admins can write. Users can't set their own role through their profile. |
| Authorization | RLS policies on every table. Role checks go through `has_role()`, a `SECURITY DEFINER` function with a fixed `search_path`. The React route guards (`ProtectedRoute`) are for UX; the database is the real gate. |
| Workflow integrity | Journalists can only move their own articles between `draft`, `rejected` and `pending_review`. Only editors can approve or publish. |
| SQL injection | No raw SQL from the client. All queries go through the Supabase client (PostgREST), which parameterizes input. |
| XSS | Article content is rendered as plain text by React (no `dangerouslySetInnerHTML`). |
| Input validation | Zod schemas on login, signup (8+ char password, matching confirm) and the article form. |
| Tamper evidence | `article_signatures` and `audit_logs` have no UPDATE or DELETE policies, so rows can't be changed or removed from the client. |
| Auth | Supabase Auth with email/password, session persistence and password reset by email. |

## Tech stack

- React 18, TypeScript, Vite
- Tailwind CSS, shadcn/ui (Radix), lucide icons
- TanStack Query, React Router, React Hook Form, Zod
- Supabase: Postgres, Auth, Row Level Security

## Project structure

```
src/
  pages/
    Index.tsx, ArticleView.tsx, Auth.tsx, Dashboard.tsx   public pages + role-based dashboard
    journalist/   MyArticles, ArticleEditor, EditArticle
    editor/       ReviewQueue
    admin/        UserManagement, AdminSettings
    shared/       AuditLogs
  contexts/AuthContext.tsx     session, profile and role
  components/auth/ProtectedRoute.tsx
  components/layout/DashboardLayout.tsx   role-aware nav bar
  lib/audit.ts                 writes audit_logs / security_events
  lib/signatures.ts            SHA-256 signature generation
  integrations/supabase/       client + generated DB types
supabase/migrations/           schema, RLS policies, triggers
```

### Database

| Table | Purpose |
|---|---|
| `profiles` | Name, avatar, bio. Created by trigger on signup. |
| `user_roles` | `journalist` / `editor` / `administrator`, with `is_active` flag. Signup trigger assigns `journalist`. |
| `articles` | Content plus `workflow_state`, timestamps for each stage, `rejection_reason`, `approved_by`. |
| `article_signatures` | One `submission` and one `approval` signature per article. Insert-only. |
| `audit_logs` | Who did what, to which resource, with JSON details. Insert-only. |
| `security_events` | Security event log, admin-readable. Not used by the UI yet. |
| `cms_settings` | Key/value settings. Not used by the UI yet. |

## Running it again

Requires Node 18+ and a Supabase project.

```bash
git clone https://github.com/akiffirfan/al-haqiqa-news-project.git
cd al-haqiqa-news-project
npm install
cp .env.example .env      # fill in your Supabase URL and anon/publishable key
```

Apply the schema to your Supabase project, either with the CLI:

```bash
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

or by running each file in `supabase/migrations/` in order in the SQL editor.

Then:

```bash
npm run dev               # http://localhost:8080
```

Every signup becomes a journalist. To get an editor or admin, sign up, then run in the SQL editor:

```sql
update public.user_roles set role = 'administrator'
where user_id = (select id from auth.users where email = 'you@example.com');
```

After that, the admin can change other users' roles from **User Management**.

## Known limitations

- **Signatures are demo-grade.** They're a truncated SHA-256 of article ID, user ID, timestamp and a random nonce. Verification only checks the format, and the hash doesn't cover the article content, so it doesn't prove the text is unchanged.
- **"Verified" badge** on public articles is static; it shows on every published article.
- **Audit log shows "System"** as the user on every entry, because the query doesn't join `profiles`.
- **Audit Logs has no nav link**; open `/dashboard/audit` directly.
- **Admin Settings** toggles don't save anything.
- `get_user_role()` can be called for any user ID, so anyone signed in can look up another user's role.
- `supabase/config.toml` still points to the original Lovable project ID, not the one in `.env`.
- The `.env` file was committed in early history. It only held the Supabase URL and publishable (client-side) key, which are meant to be public, and that project no longer exists. It's now untracked; use `.env.example`.

## Team

| Name | GitHub |
|---|---|
| Muhammad Akiff Irfan bin Zulkarnain | [@akiffirfan](https://github.com/akiffirfan) |
| Muhammad Sharin bin Yasin | [@Muhdsharin](https://github.com/Muhdsharin) |
| Muhammad Zaim bin Zainuddin | [@zashu04](https://github.com/zashu04) |
| Muhammad Azerul bin Azaman | [@azerul04](https://github.com/azerul04) |

Lecturer: Dr. Bakr Salim Abdullah Ba-Quttayyan

The assignment was to build the **Secure CMS and Publishing** module of the Al-Haqiqa case study and test it against common attack inputs (SQL injection, XSS, CSRF, auth bypass, session handling and others).

## Changelog

- **Dec 2026** – README rewrite. Stopped tracking `.env`, added `.env.example`, removed the unused `bun.lockb`, renamed the package. Added migration `20261208000000_harden_insert_policies.sql`, which removes two open INSERT policies that let anyone with the anon key write forged `audit_logs` and `security_events` rows.
- **Jan 2026** – Final coursework submission.
