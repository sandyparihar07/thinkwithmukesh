# Deploy ThinkWithM Website & Blog CMS on Vercel + Supabase

## 1. Create Supabase Project & Run Schema
1. Go to [supabase.com](https://supabase.com) and create a new free project.
2. Open **SQL Editor → New Query**.
3. Copy the entire contents of [`supabase/schema.sql`](supabase/schema.sql), paste it, and click **Run**.
   - This creates all tables (`users`, `sessions`, `categories`, `posts`, `media`, `settings`), indexes, the `increment_post_views` RPC function, enables **Row Level Security (RLS)** (no public DB access), creates the public **`blog-media`** Storage bucket, and seeds the 5 categories + 3 original Featured Guides.
4. Go to **Project Settings → API** and copy:
   - **Project URL** → `SUPABASE_URL`
   - **service_role (secret) key** → `SUPABASE_SERVICE_ROLE_KEY` *(keep strictly server-side — never expose in client HTML/JS)*

## 2. Push Project to GitHub & Import into Vercel
1. Push the contents of this folder (`thinkwithm-html/`) to a GitHub repository.
   - `.vercelignore` automatically excludes local SQLite files (`data/`, `uploads/`, `server.py`, `*.db`).
2. Go to [vercel.com](https://vercel.com) → **Add New → Project** → import the repository.
3. Keep settings simple:
   - **Framework Preset:** `Other`
   - **Build Command:** *(leave empty)*
   - **Output Directory:** `.` *(default)*
   - Vercel automatically installs `@supabase/supabase-js` from `package.json` and deploys `api/*.js` as serverless functions.

## 3. Set Environment Variables on Vercel
Go to **Project Settings → Environment Variables** and add these for **Production** (and Preview if desired):

| Variable | Value |
|---|---|
| `SUPABASE_URL` | Your Supabase Project URL (`https://xxxx.supabase.co`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Your Supabase `service_role` secret key |
| `SUPABASE_STORAGE_BUCKET` | `blog-media` |
| `TWM_ADMIN_USER` | `admin` *(or your preferred username)* |
| `TWM_ADMIN_PASS` | A strong password (**min 8 chars**) — used to create the initial admin user on first login |
| `CRON_SECRET` | A long random secret string (Vercel sends it to `/api/cron/publish`) |
| `SITE_URL` | `https://thinkwithm.com` |

## 4. Deploy & Verify
1. Click **Deploy** (or **Redeploy** after adding env vars).
2. Open:
   - `https://your-domain/index.html` — Homepage with live Knowledge Hub feed
   - `https://your-domain/insights` (or `/insights.html`) — Paginated Blog listing & filters
   - `https://your-domain/insights/<slug>` — SEO-rendered Article Reader page
   - `https://your-domain/insights/twm-admin` — Blog CMS Admin Studio
3. Sign in with `TWM_ADMIN_USER` / `TWM_ADMIN_PASS`. The admin user is created securely in Supabase `users` (PBKDF2-SHA256 hash) on your first login.
4. *(Optional)* If you created posts locally in SQLite, run **Export JSON Backup** from your local `/insights/twm-admin → Settings & Backup`, then **Import JSON Backup** on your Vercel `/insights/twm-admin`.

## Notes
- **Scheduled Posts:** Automatically promoted on **every** API/page read as soon as `scheduled_at` passes, plus a daily Vercel Cron (`/api/cron/publish`). (On Vercel Pro you can change `"schedule": "0 0 * * *"` in `vercel.json` to `"*/15 * * * *"`.)
- **Image Uploads:** Vercel serverless functions limit request payloads to ~4.5 MB, so keep uploaded blog images compressed under **~3 MB** (WebP/JPG recommended for fast SEO page speed too).
- **Local Development:** Your original `python3 server.py 8091` continues to work completely unchanged offline with SQLite!
