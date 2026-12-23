#!/usr/bin/env python3
"""
ThinkWithM Static Website + Full Blog CMS Backend Server
Zero external dependencies (Python 3 stdlib + SQLite3).

Routes:
  - Website pages:      /, /index.html, /about.html, /insights.html, ...
  - Article reader:     /insights/<slug>  (injects SEO meta tags + JSON-LD server-side)
  - CMS Admin backend:  /insights/twm-admin  (and /insights/twm-admin/)
  - Public Read API:    /api/posts, /api/posts/<slug>, /api/categories, /api/tags, /api/settings/public
  - Admin Auth API:     /api/auth/login, /api/auth/logout, /api/auth/me
  - Admin CRUD API:     /api/admin/*
"""

from __future__ import annotations

import base64
import datetime as dt
import hashlib
import hmac
import html as html_mod
import http.cookies
import http.server
import json
import math
import mimetypes
import os
import re
import secrets
import sqlite3
import sys
import threading
import time
import urllib.parse
import uuid
from email.parser import BytesParser
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
UPLOADS_DIR = BASE_DIR / "uploads"
DB_PATH = DATA_DIR / "thinkwithm_cms.db"

SESSION_COOKIE = "twm_admin_session"
SESSION_TTL_HOURS = 24 * 7  # 7 days
MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB

ALLOWED_IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"}
ALLOWED_STATUSES = {"draft", "scheduled", "published"}
ALLOWED_ROBOTS = {
    "index, follow",
    "noindex, follow",
    "index, nofollow",
    "noindex, nofollow",
}

DEFAULT_ADMIN_USER = os.environ.get("TWM_ADMIN_USER", "admin")
DEFAULT_ADMIN_PASS = os.environ.get("TWM_ADMIN_PASS", "ThinkWithM@2026")

_db_lock = threading.Lock()


def utc_now() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0)


def utc_now_iso() -> str:
    return utc_now().strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_iso_to_utc(value: str | None) -> str | None:
    if not value or not str(value).strip():
        return None
    raw = str(value).strip()
    try:
        if raw.endswith("Z"):
            parsed = dt.datetime.fromisoformat(raw[:-1] + "+00:00")
        else:
            parsed = dt.datetime.fromisoformat(raw)
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=dt.timezone.utc)
        return parsed.astimezone(dt.timezone.utc).replace(microsecond=0).strftime("%Y-%m-%dT%H:%M:%SZ")
    except ValueError:
        return None


def slugify(text: str) -> str:
    text = (text or "").lower().strip()
    text = re.sub(r"[^a-z0-9\s-]", "", text)
    text = re.sub(r"[\s_-]+", "-", text)
    text = text.strip("-")
    return text or f"post-{secrets.token_hex(3)}"


def strip_html(content: str) -> str:
    text = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", content or "", flags=re.I | re.S)
    text = re.sub(r"<[^>]+>", " ", text)
    return re.sub(r"\s+", " ", html_mod.unescape(text)).strip()


def estimate_read_time(content_html: str) -> str:
    words = len(strip_html(content_html).split())
    minutes = max(1, math.ceil(words / 200))
    return f"{minutes} min read"


def sanitize_rich_html(raw_html: str) -> str:
    """Strip executable script/object/inline event handlers while keeping rich article HTML."""
    s = raw_html or ""
    s = re.sub(r"<\s*(script|style|iframe|object|embed|form|meta|link)[^>]*>.*?<\s*/\s*\1\s*>", "", s, flags=re.I | re.S)
    s = re.sub(r"<\s*(script|style|meta|link|object|embed)[^>]*/?\s*>", "", s, flags=re.I)
    s = re.sub(r"\s+on[a-z]+\s*=\s*(\"[^\"]*\"|'[^']*'|[^\s>]+)", "", s, flags=re.I)
    s = re.sub(r'(href|src)\s*=\s*(["\'])\s*javascript:[^"\']*\2', r'\1="#"', s, flags=re.I)
    s = re.sub(r'(href|src)\s*=\s*(["\'])\s*vbscript:[^"\']*\2', r'\1="#"', s, flags=re.I)
    return s.strip()


def hash_password(password: str, salt: bytes | None = None) -> str:
    if salt is None:
        salt = secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 150_000)
    return f"pbkdf2_sha256$150000${base64.b64encode(salt).decode()}${base64.b64encode(dk).decode()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algo, iters_s, salt_b64, dk_b64 = stored_hash.split("$", 3)
        if algo != "pbkdf2_sha256":
            return False
        salt = base64.b64decode(salt_b64)
        expected = base64.b64decode(dk_b64)
        computed = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, int(iters_s))
        return hmac.compare_digest(computed, expected)
    except Exception:
        return False


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    return conn


def init_db() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)

    with _db_lock:
        conn = get_conn()
        try:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT UNIQUE NOT NULL,
                    display_name TEXT NOT NULL,
                    role TEXT NOT NULL DEFAULT 'admin',
                    password_hash TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS sessions (
                    token TEXT PRIMARY KEY,
                    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    expires_at TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS categories (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT UNIQUE NOT NULL,
                    slug TEXT UNIQUE NOT NULL,
                    description TEXT DEFAULT '',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS posts (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    title TEXT NOT NULL,
                    slug TEXT UNIQUE NOT NULL,
                    excerpt TEXT DEFAULT '',
                    content_html TEXT DEFAULT '',
                    status TEXT NOT NULL DEFAULT 'draft',
                    scheduled_at TEXT,
                    published_at TEXT,
                    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
                    tags_json TEXT NOT NULL DEFAULT '[]',
                    takeaways_json TEXT NOT NULL DEFAULT '[]',
                    author TEXT NOT NULL DEFAULT 'Mukesh Singh Chouhan',
                    read_time TEXT NOT NULL DEFAULT '1 min read',
                    featured_image TEXT DEFAULT '',
                    featured_image_alt TEXT DEFAULT '',
                    is_featured INTEGER NOT NULL DEFAULT 0,
                    allow_comments INTEGER NOT NULL DEFAULT 1,
                    seo_title TEXT DEFAULT '',
                    seo_description TEXT DEFAULT '',
                    seo_keywords TEXT DEFAULT '',
                    canonical_url TEXT DEFAULT '',
                    og_image TEXT DEFAULT '',
                    robots TEXT NOT NULL DEFAULT 'index, follow',
                    views INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS media (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    filename TEXT UNIQUE NOT NULL,
                    original_name TEXT NOT NULL,
                    mime_type TEXT NOT NULL,
                    size_bytes INTEGER NOT NULL,
                    url TEXT NOT NULL,
                    alt_text TEXT DEFAULT '',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS settings (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_posts_status_pub ON posts(status, published_at DESC);
                CREATE INDEX IF NOT EXISTS idx_posts_scheduled ON posts(status, scheduled_at);
                """
            )

            now = utc_now_iso()

            # Default admin user
            user_count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
            if user_count == 0:
                conn.execute(
                    "INSERT INTO users (username, display_name, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
                    (DEFAULT_ADMIN_USER, "ThinkWithM Admin", "admin", hash_password(DEFAULT_ADMIN_PASS), now),
                )

            # Default settings
            default_settings = {
                "blog_title": "Knowledge Hub & Batti Sir's Gyaan",
                "blog_tagline": "Practical Marketing Wisdom & Guides",
                "posts_per_page": "6",
                "default_author": "Mukesh Singh Chouhan",
                "site_url": "https://thinkwithm.com",
            }
            for k, v in default_settings.items():
                conn.execute("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)", (k, v))

            # Seed categories and the 3 original Featured Guides if DB is empty
            cat_count = conn.execute("SELECT COUNT(*) FROM categories").fetchone()[0]
            if cat_count == 0:
                seed_cats = [
                    ("Business Strategy", "business-strategy", "Growth clarity, positioning, funnels, and ROI frameworks."),
                    ("Career & Learning", "career-learning", "Practical roadmaps for students, graduates, and marketers."),
                    ("AI & Analytics", "ai-analytics", "Responsible AI workflows, GA4 tracking, and measurement."),
                    ("SEO & Content", "seo-content", "Technical SEO, intent clustering, and organic authority."),
                    ("Paid Ads & PPC", "paid-ads-ppc", "Google Ads, Meta Ads, and conversion-focused acquisition."),
                ]
                for name, slug, desc in seed_cats:
                    conn.execute(
                        "INSERT OR IGNORE INTO categories (name, slug, description, created_at) VALUES (?, ?, ?, ?)",
                        (name, slug, desc, now),
                    )

            post_count = conn.execute("SELECT COUNT(*) FROM posts").fetchone()[0]
            if post_count == 0:
                cat_map = {r["slug"]: r["id"] for r in conn.execute("SELECT id, slug FROM categories").fetchall()}
                seed_posts = [
                    {
                        "title": "Why Most Small Business Marketing Fails Before the First Ad Runs",
                        "slug": "why-small-business-marketing-fails-before-first-ad",
                        "excerpt": "Before choosing between Google Ads or Instagram Reels, every business needs clarity on three fundamentals: positioning, offer structure and follow-up speed.",
                        "category_id": cat_map.get("business-strategy"),
                        "tags": ["Strategy", "Small Business", "Paid Ads", "Positioning"],
                        "takeaways": [
                            "Why channel-first thinking wastes early budget",
                            "How to diagnose whether you have a traffic problem or a conversion problem",
                            "A 15-minute self-audit checklist for business owners",
                        ],
                        "is_featured": 1,
                        "read_time": "6 min read",
                        "published_at": "2026-12-10T09:00:00Z",
                        "seo_title": "Why Small Business Marketing Fails Before the First Ad Runs | ThinkWithM",
                        "seo_description": "Learn the 3 fundamentals—positioning, offer structure, and follow-up speed—every small business must fix before spending on Google or Instagram ads.",
                        "seo_keywords": "small business marketing, ad spend, marketing strategy, lead generation",
                        "content_html": """
<p>Most business owners start digital marketing with a channel question: <em>“Should we run Instagram Reels or Google Ads?”</em> That is usually the third question—not the first. When campaigns underperform, the platform rarely deserves the blame.</p>
<h2>1. Channel-First Thinking Wastes Early Budget</h2>
<p>Amplifying a vague message simply brings the wrong visitors faster. Before investing a single rupee in paid acquisition, answer two plain questions:</p>
<ul>
  <li>Who is your highest-value buyer, and what urgent problem are they trying to solve?</li>
  <li>Why should they choose you over the three competitors they opened in other tabs?</li>
</ul>
<h2>2. Diagnose Traffic vs. Conversion Problems</h2>
<p>Open your analytics and lead inbox side by side. If people click your ads and leave within seconds, you have a <strong>landing-page clarity problem</strong>. If leads enquire but never buy, you have an <strong>offer or follow-up speed problem</strong>.</p>
<blockquote>“Socho mat, Batti jalao! Fix the leaky bucket before pouring more water into it.” — Batti Sir</blockquote>
<h2>3. The 15-Minute Pre-Ad Self-Audit</h2>
<ol>
  <li>Can a first-time visitor understand what you sell within 5 seconds on mobile?</li>
  <li>Is your primary call-to-action obvious above the fold with zero competing clutter?</li>
  <li>Do you respond to new enquiries within 15 minutes during business hours?</li>
  <li>Is GA4 conversion tracking verifying real form submissions and WhatsApp clicks?</li>
</ol>
<p>When these fundamentals align, every marketing channel becomes dramatically more profitable—and far easier to scale.</p>
""".strip(),
                    },
                    {
                        "title": "The Practical Digital Marketing Roadmap for Fresh Graduates in India",
                        "slug": "practical-digital-marketing-roadmap-fresh-graduates-india",
                        "excerpt": "How to move beyond passive video tutorials and build proof-of-work projects that hiring managers genuinely respect.",
                        "category_id": cat_map.get("career-learning"),
                        "tags": ["Career", "Students", "Digital Marketing", "Portfolio"],
                        "takeaways": [
                            "Core T-shaped skills every modern marketer needs",
                            "How to build a sandbox website and run real experiments",
                            "Preparing for practical case-study interviews",
                        ],
                        "is_featured": 1,
                        "read_time": "5 min read",
                        "published_at": "2026-12-14T09:00:00Z",
                        "seo_title": "Digital Marketing Roadmap for Fresh Graduates in India | ThinkWithM",
                        "seo_description": "A step-by-step practical guide for fresh graduates in India to build live digital marketing proof-of-work projects and land high-growth roles.",
                        "seo_keywords": "digital marketing career India, fresh graduates, digital marketing portfolio, SEO training",
                        "content_html": """
<p>Every year thousands of graduates collect digital marketing certificates—yet struggle in interviews when asked one simple question: <em>“Show me something you built and measured.”</em></p>
<h2>Build T-Shaped Foundations First</h2>
<p>Rather than dabbling randomly in twenty tools, develop working literacy across four core pillars and go deep into one:</p>
<ul>
  <li><strong>Search Intent &amp; SEO:</strong> Keyword research, on-page structure, and technical health.</li>
  <li><strong>Performance Marketing:</strong> Search campaign structure, ad copy testing, and CPL economics.</li>
  <li><strong>Content &amp; Positioning:</strong> Writing clear, buyer-focused copy for landing pages and social feeds.</li>
  <li><strong>Analytics (GA4):</strong> Setting up events, funnels, and readable weekly dashboards.</li>
</ul>
<h2>Create a Live Sandbox Project</h2>
<p>Pick a niche you care about, launch a clean website or blog, publish five genuinely helpful guides, connect Google Search Console and GA4, and track your real impressions over 60 days.</p>
<blockquote>“Certificates sit in folders; live projects win interviews.” — Batti Sir</blockquote>
<h2>Walk Into Interviews with Case Notes</h2>
<p>Document your hypothesis, what you changed, what worked, and what failed. Hiring managers value honest analytical thinking far more than memorised buzzwords.</p>
""".strip(),
                    },
                    {
                        "title": "Using AI Responsibly in SEO and Content Without Losing Brand Trust",
                        "slug": "using-ai-responsibly-in-seo-content-brand-trust",
                        "excerpt": "Search engines reward genuine expertise and helpfulness. Here is how to pair AI research workflows with human experience.",
                        "category_id": cat_map.get("ai-analytics"),
                        "tags": ["AI", "SEO", "Content Strategy", "Google Analytics"],
                        "takeaways": [
                            "Where AI accelerates research and structuring",
                            "Why generic AI copy hurts conversion rates",
                            "Adding first-hand insights that differentiate your brand",
                        ],
                        "is_featured": 1,
                        "read_time": "7 min read",
                        "published_at": "2026-12-18T09:00:00Z",
                        "seo_title": "Using AI Responsibly in SEO & Content Strategy | ThinkWithM",
                        "seo_description": "Discover how to combine AI research speed with first-hand human expertise to grow organic SEO visibility without sacrificing brand trust.",
                        "seo_keywords": "AI in SEO, AI content marketing, brand trust, E-E-A-T, organic growth",
                        "content_html": """
<p>AI tools have made publishing fast—which also means the internet is flooding with interchangeable articles that say nothing new. Readers skim right past them, and search engines increasingly filter them out.</p>
<h2>Where AI Shines as a Co-Pilot</h2>
<p>Use AI to accelerate the structural heavy lifting rather than replace your perspective:</p>
<ul>
  <li>Clustering buyer-intent keywords into clean topic hubs</li>
  <li>Auditing competitor outlines for missing customer questions</li>
  <li>Checking draft clarity, tone consistency, and FAQ completeness</li>
  <li>Summarising GA4 anomalies and campaign CSV exports</li>
</ul>
<h2>Why Generic AI Copy Hurts Conversion</h2>
<p>Real buyers look for proof that you have actually solved their problem. Phrases like <em>“in today’s fast-paced digital landscape”</em> signal filler—not mastery.</p>
<h2>Add the Human Layer Every Time</h2>
<ol>
  <li>Include one real example, objection, or anonymised audit observation per section.</li>
  <li>Share specific trade-offs: when a tactic works and when it should be skipped.</li>
  <li>Verify every statistic, tool setting, and recommendation before hitting publish.</li>
</ol>
<p>Pair AI speed with authentic practitioner insight and your content will both rank sustainably and convert readers into enquiries.</p>
""".strip(),
                    },
                ]
                for p in seed_posts:
                    conn.execute(
                        """
                        INSERT INTO posts (
                            title, slug, excerpt, content_html, status, scheduled_at, published_at,
                            category_id, tags_json, takeaways_json, author, read_time,
                            featured_image, featured_image_alt, is_featured, allow_comments,
                            seo_title, seo_description, seo_keywords, canonical_url, og_image,
                            robots, views, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, 'published', NULL, ?, ?, ?, ?, 'Mukesh Singh Chouhan', ?,
                                  '', '', ?, 1, ?, ?, ?, '', '', 'index, follow', 0, ?, ?)
                        """,
                        (
                            p["title"],
                            p["slug"],
                            p["excerpt"],
                            p["content_html"],
                            p["published_at"],
                            p["category_id"],
                            json.dumps(p["tags"]),
                            json.dumps(p["takeaways"]),
                            p["read_time"],
                            p["is_featured"],
                            p["seo_title"],
                            p["seo_description"],
                            p["seo_keywords"],
                            p["published_at"],
                            now,
                        ),
                    )
            conn.commit()
        finally:
            conn.close()


_last_promote_at = 0.0
_PROMOTE_TTL_SECS = 60.0


def promote_scheduled_posts(conn: sqlite3.Connection | None = None, force: bool = False) -> int:
    """Auto-publish any scheduled posts whose scheduled_at timestamp has passed."""
    global _last_promote_at
    now_ts = time.monotonic()
    if not force and (now_ts - _last_promote_at) < _PROMOTE_TTL_SECS:
        return 0
    _last_promote_at = now_ts

    now = utc_now_iso()
    owns_conn = conn is None
    if owns_conn:
        conn = get_conn()
    try:
        cur = conn.execute(
            """
            UPDATE posts
            SET status = 'published',
                published_at = COALESCE(scheduled_at, ?),
                updated_at = ?
            WHERE status = 'scheduled'
              AND scheduled_at IS NOT NULL
              AND scheduled_at <= ?
            """,
            (now, now, now),
        )
        if owns_conn:
            conn.commit()
        return cur.rowcount
    finally:
        if owns_conn:
            conn.close()


def scheduler_loop() -> None:
    while True:
        try:
            with _db_lock:
                promote_scheduled_posts()
        except Exception as exc:
            print(f"[scheduler] error: {exc}", file=sys.stderr)
        time.sleep(15)


def row_to_post(row: sqlite3.Row, include_content: bool = True) -> dict:
    try:
        tags = json.loads(row["tags_json"] or "[]")
    except Exception:
        tags = []
    try:
        takeaways = json.loads(row["takeaways_json"] or "[]")
    except Exception:
        takeaways = []
    keys = row.keys()
    data = {
        "id": row["id"],
        "title": row["title"],
        "slug": row["slug"],
        "excerpt": row["excerpt"] or "",
        "status": row["status"],
        "scheduled_at": row["scheduled_at"],
        "published_at": row["published_at"],
        "category_id": row["category_id"],
        "category_name": row["category_name"] if "category_name" in keys and row["category_name"] else "Uncategorised",
        "category_slug": row["category_slug"] if "category_slug" in keys and row["category_slug"] else "uncategorised",
        "tags": tags,
        "takeaways": takeaways,
        "author": row["author"],
        "read_time": row["read_time"],
        "featured_image": row["featured_image"] or "",
        "featured_image_alt": row["featured_image_alt"] or "",
        "is_featured": bool(row["is_featured"]),
        "allow_comments": bool(row["allow_comments"]),
        "seo_title": row["seo_title"] or "",
        "seo_description": row["seo_description"] or "",
        "seo_keywords": row["seo_keywords"] or "",
        "canonical_url": row["canonical_url"] or "",
        "og_image": row["og_image"] or "",
        "robots": row["robots"] or "index, follow",
        "views": row["views"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }
    if include_content:
        data["content_html"] = row["content_html"] or ""
    return data


def unique_slug(conn: sqlite3.Connection, base_slug: str, exclude_id: int | None = None) -> str:
    candidate = slugify(base_slug)
    suffix = 1
    while True:
        if exclude_id is None:
            row = conn.execute("SELECT id FROM posts WHERE slug = ?", (candidate,)).fetchone()
        else:
            row = conn.execute("SELECT id FROM posts WHERE slug = ? AND id != ?", (candidate, exclude_id)).fetchone()
        if not row:
            return candidate
        suffix += 1
        candidate = f"{slugify(base_slug)}-{suffix}"


def get_settings_dict(conn: sqlite3.Connection) -> dict:
    return {r["key"]: r["value"] for r in conn.execute("SELECT key, value FROM settings").fetchall()}


def normalize_list(value) -> list[str]:
    if isinstance(value, str):
        items = [x.strip() for x in value.split(",")]
    elif isinstance(value, list):
        items = [str(x).strip() for x in value]
    else:
        items = []
    seen = set()
    out = []
    for item in items:
        if item and item.lower() not in seen:
            seen.add(item.lower())
            out.append(item)
    return out


class CMSHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def log_message(self, format: str, *args) -> None:
        sys.stdout.write("%s - [%s] %s\n" % (self.address_string(), self.log_date_time_string(), format % args))
        sys.stdout.flush()

    def send_json(self, payload: dict | list, status: int = 200, extra_headers: dict | None = None) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def send_html(self, html_str: str, status: int = 200) -> None:
        body = html_str.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_body_bytes(self) -> bytes:
        length = int(self.headers.get("Content-Length", 0) or 0)
        if length > MAX_UPLOAD_BYTES + 2 * 1024 * 1024:
            raise ValueError("Payload too large (max 10 MB upload).")
        return self.rfile.read(length) if length > 0 else b""

    def read_json(self) -> dict:
        raw = self.read_body_bytes()
        if not raw:
            return {}
        return json.loads(raw.decode("utf-8"))

    def get_session_token(self) -> str | None:
        cookie_hdr = self.headers.get("Cookie", "")
        if not cookie_hdr:
            return None
        jar = http.cookies.SimpleCookie()
        try:
            jar.load(cookie_hdr)
        except Exception:
            return None
        morsel = jar.get(SESSION_COOKIE)
        return morsel.value if morsel else None

    def get_current_user(self, conn: sqlite3.Connection) -> dict | None:
        token = self.get_session_token()
        if not token:
            return None
        now = utc_now_iso()
        row = conn.execute(
            """
            SELECT u.id, u.username, u.display_name, u.role
            FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token = ? AND s.expires_at > ?
            """,
            (token, now),
        ).fetchone()
        return dict(row) if row else None

    def require_admin(self, conn: sqlite3.Connection) -> dict | None:
        user = self.get_current_user(conn)
        if not user:
            self.send_json({"error": "Authentication required."}, status=401)
            return None
        return user

    def parse_query(self) -> tuple[str, dict[str, str]]:
        parsed = urllib.parse.urlparse(self.path)
        qs = urllib.parse.parse_qs(parsed.query)
        flat = {k: v[0] for k, v in qs.items() if v}
        return urllib.parse.unquote(parsed.path), flat

    # ------------------------------------------------------------------
    # HTTP Method Dispatchers
    # ------------------------------------------------------------------
    def do_GET(self) -> None:
        path, qs = self.parse_query()

        # Security: block direct access to DB, data dir, or Python source
        if path.startswith("/data/") or path == "/data" or path.endswith(".py") or path.endswith(".db"):
            self.send_json({"error": "Forbidden"}, status=403)
            return

        if path.startswith("/api/"):
            self.handle_api_get(path, qs)
            return

        # Redirect /index.html -> /
        if path == "/index.html":
            self.send_response(301)
            self.send_header("Location", "/")
            self.end_headers()
            return

        # Clean /insights & /insights/ listing route
        if path in ("/insights", "/insights/"):
            insights_file = BASE_DIR / "insights.html"
            if insights_file.is_file():
                self.send_html(insights_file.read_text(encoding="utf-8"))
                return

        # Redirect /insights/twm-admin -> /insights/twm-admin/ so relative assets resolve properly
        if path == "/insights/twm-admin":
            self.send_response(302)
            self.send_header("Location", "/insights/twm-admin/")
            self.end_headers()
            return

        if path in ("/insights/twm-admin/", "/insights/twm-admin/index.html"):
            admin_file = BASE_DIR / "insights" / "twm-admin" / "index.html"
            if admin_file.is_file():
                self.send_html(admin_file.read_text(encoding="utf-8"))
                return

        # Legacy 301 redirects from /blog/* -> /insights/*
        if path in ("/blog/twm-admin", "/blog/twm-admin/", "/blog/twm-admin/index.html"):
            self.send_response(301)
            self.send_header("Location", "/insights/twm-admin/")
            self.end_headers()
            return

        if path.startswith("/blog/"):
            slug = path[len("/blog/"):].strip("/")
            if slug and "/" not in slug:
                self.send_response(301)
                self.send_header("Location", f"/insights/{urllib.parse.quote(slug)}")
                self.end_headers()
                return

        # Serve uploaded media strictly from uploads/
        if path.startswith("/uploads/"):
            fname = Path(path).name
            target = (UPLOADS_DIR / fname).resolve()
            if target.parent == UPLOADS_DIR.resolve() and target.is_file():
                mime, _ = mimetypes.guess_type(str(target))
                data = target.read_bytes()
                self.send_response(200)
                self.send_header("Content-Type", mime or "application/octet-stream")
                self.send_header("Content-Length", str(len(data)))
                self.send_header("Cache-Control", "public, max-age=86400")
                self.end_headers()
                self.wfile.write(data)
                return
            self.send_json({"error": "Media file not found"}, status=404)
            return

        # Dynamic SEO-friendly insights article route: /insights/<slug>
        if path.startswith("/insights/") and not path.startswith("/insights/twm-admin/"):
            slug = path[len("/insights/"):].strip("/")
            if slug and "/" not in slug and not (BASE_DIR / path.lstrip("/")).is_file():
                self.serve_blog_post_page(slug)
                return

        # Fallback for /blog-post.html?slug=...
        if path == "/blog-post.html" and qs.get("slug"):
            self.serve_blog_post_page(qs["slug"])
            return

        super().do_GET()

    def do_POST(self) -> None:
        path, qs = self.parse_query()
        if path.startswith("/api/"):
            self.handle_api_post(path, qs)
            return
        self.send_json({"error": "Not found"}, status=404)

    def do_PUT(self) -> None:
        path, qs = self.parse_query()
        if path.startswith("/api/"):
            self.handle_api_put(path, qs)
            return
        self.send_json({"error": "Not found"}, status=404)

    def do_PATCH(self) -> None:
        path, qs = self.parse_query()
        if path.startswith("/api/"):
            self.handle_api_patch(path, qs)
            return
        self.send_json({"error": "Not found"}, status=404)

    def do_DELETE(self) -> None:
        path, qs = self.parse_query()
        if path.startswith("/api/"):
            self.handle_api_delete(path, qs)
            return
        self.send_json({"error": "Not found"}, status=404)

    # ------------------------------------------------------------------
    # Server-Side SEO Injection for Article Reader Page
    # ------------------------------------------------------------------
    def serve_blog_post_page(self, slug: str) -> None:
        template_path = BASE_DIR / "blog-post.html"
        if not template_path.is_file():
            self.send_html("<h1>blog-post.html missing</h1>", status=500)
            return
        html_str = template_path.read_text(encoding="utf-8")

        with _db_lock:
            conn = get_conn()
            try:
                promote_scheduled_posts(conn)
                conn.commit()
                row = conn.execute(
                    """
                    SELECT p.*, c.name AS category_name, c.slug AS category_slug
                    FROM posts p
                    LEFT JOIN categories c ON c.id = p.category_id
                    WHERE p.slug = ? AND p.status = 'published'
                    """,
                    (slug,),
                ).fetchone()
                settings = get_settings_dict(conn)
            finally:
                conn.close()

        if row:
            post = row_to_post(row, include_content=False)
            site_url = settings.get("site_url", "https://thinkwithm.com").rstrip("/")
            seo_title = post["seo_title"] or f"{post['title']} — ThinkWithM"
            seo_desc = post["seo_description"] or post["excerpt"] or ""
            og_img = post["og_image"] or post["featured_image"] or ""
            if og_img and og_img.startswith("/"):
                og_img_abs = f"{site_url}{og_img}"
            else:
                og_img_abs = og_img
            canonical = post["canonical_url"] or f"{site_url}/insights/{post['slug']}"
            ld_json = {
                "@context": "https://schema.org",
                "@type": "BlogPosting",
                "headline": post["title"],
                "description": seo_desc,
                "author": {"@type": "Person", "name": post["author"]},
                "datePublished": post["published_at"] or post["created_at"],
                "dateModified": post["updated_at"],
                "mainEntityOfPage": canonical,
                "publisher": {"@type": "Organization", "name": "ThinkWithM"},
            }
            if og_img_abs:
                ld_json["image"] = og_img_abs
            seo_block = "\n".join(
                [
                    f'<title>{html_mod.escape(seo_title)}</title>',
                    f'<meta name="description" content="{html_mod.escape(seo_desc)}" />',
                    f'<meta name="keywords" content="{html_mod.escape(post["seo_keywords"])}" />',
                    f'<meta name="robots" content="{html_mod.escape(post["robots"])}" />',
                    f'<link rel="canonical" href="{html_mod.escape(canonical)}" />',
                    f'<meta property="og:type" content="article" />',
                    f'<meta property="og:title" content="{html_mod.escape(seo_title)}" />',
                    f'<meta property="og:description" content="{html_mod.escape(seo_desc)}" />',
                    f'<meta property="og:url" content="{html_mod.escape(canonical)}" />',
                    f'<meta property="og:image" content="{html_mod.escape(og_img_abs)}" />' if og_img_abs else "",
                    f'<meta name="twitter:card" content="summary_large_image" />',
                    f'<script type="application/ld+json">{json.dumps(ld_json, ensure_ascii=False)}</script>',
                    f'<script>window.__TWM_INITIAL_SLUG__ = {json.dumps(slug)};</script>',
                ]
            )
            html_str = html_str.replace("<!-- TWM_SEO_META -->", seo_block)
            self.send_html(html_str, status=200)
        else:
            seo_block = (
                '<title>Article Not Found — ThinkWithM</title>'
                '<meta name="robots" content="noindex, nofollow" />'
                f'<script>window.__TWM_INITIAL_SLUG__ = {json.dumps(slug)};</script>'
            )
            html_str = html_str.replace("<!-- TWM_SEO_META -->", seo_block)
            self.send_html(html_str, status=404)

    # ------------------------------------------------------------------
    # Public & Admin GET API Handlers
    # ------------------------------------------------------------------
    def handle_api_get(self, path: str, qs: dict[str, str]) -> None:
        with _db_lock:
            conn = get_conn()
            try:
                if promote_scheduled_posts(conn):
                    conn.commit()

                # Auth status
                if path == "/api/auth/me":
                    user = self.get_current_user(conn)
                    self.send_json({"authenticated": bool(user), "user": user})
                    return

                # Public settings
                if path == "/api/settings/public":
                    st = get_settings_dict(conn)
                    self.send_json(
                        {
                            "blog_title": st.get("blog_title", "Knowledge Hub & Batti Sir's Gyaan"),
                            "blog_tagline": st.get("blog_tagline", "Practical Marketing Wisdom & Guides"),
                            "posts_per_page": int(st.get("posts_per_page", "6") or 6),
                            "default_author": st.get("default_author", "Mukesh Singh Chouhan"),
                        }
                    )
                    return

                # Public categories with published post counts
                if path == "/api/categories":
                    rows = conn.execute(
                        """
                        SELECT c.id, c.name, c.slug, c.description,
                               COUNT(p.id) AS post_count
                        FROM categories c
                        LEFT JOIN posts p ON p.category_id = c.id AND p.status = 'published'
                        GROUP BY c.id
                        ORDER BY c.name ASC
                        """
                    ).fetchall()
                    self.send_json({"categories": [dict(r) for r in rows]})
                    return

                # Public tags with published post counts
                if path == "/api/tags":
                    rows = conn.execute("SELECT tags_json FROM posts WHERE status = 'published'").fetchall()
                    counts: dict[str, int] = {}
                    for r in rows:
                        for t in json.loads(r["tags_json"] or "[]"):
                            counts[t] = counts.get(t, 0) + 1
                    tags = [{"name": k, "count": v} for k, v in sorted(counts.items(), key=lambda x: (-x[1], x[0].lower()))]
                    self.send_json({"tags": tags})
                    return

                # Public paginated published posts
                if path == "/api/posts":
                    st = get_settings_dict(conn)
                    default_limit = max(1, min(50, int(st.get("posts_per_page", "6") or 6)))
                    page = max(1, int(qs.get("page", "1") or 1))
                    limit = max(1, min(50, int(qs.get("limit", str(default_limit)) or default_limit)))
                    category = qs.get("category", "").strip()
                    tag = qs.get("tag", "").strip()
                    search = qs.get("q", "").strip()
                    sort = qs.get("sort", "newest").strip()

                    where = ["p.status = 'published'"]
                    params: list = []
                    if category and category != "all":
                        where.append("c.slug = ?")
                        params.append(category)
                    if search:
                        where.append("(p.title LIKE ? OR p.excerpt LIKE ? OR p.tags_json LIKE ?)")
                        like = f"%{search}%"
                        params.extend([like, like, like])
                    if tag:
                        where.append("LOWER(p.tags_json) LIKE ?")
                        params.append(f'%"{tag.lower()}"%')

                    order_map = {
                        "newest": "COALESCE(p.published_at, p.created_at) DESC, p.id DESC",
                        "oldest": "COALESCE(p.published_at, p.created_at) ASC, p.id ASC",
                        "popular": "p.views DESC, COALESCE(p.published_at, p.created_at) DESC",
                        "title": "p.title ASC",
                        "featured": "p.is_featured DESC, COALESCE(p.published_at, p.created_at) DESC, p.id DESC",
                    }
                    order_sql = order_map.get(sort, order_map["newest"])
                    where_sql = " AND ".join(where)

                    total = conn.execute(
                        f"SELECT COUNT(*) FROM posts p LEFT JOIN categories c ON c.id = p.category_id WHERE {where_sql}",
                        params,
                    ).fetchone()[0]
                    total_pages = max(1, math.ceil(total / limit))
                    if page > total_pages:
                        page = total_pages
                    offset = (page - 1) * limit

                    rows = conn.execute(
                        f"""
                        SELECT p.*, c.name AS category_name, c.slug AS category_slug
                        FROM posts p
                        LEFT JOIN categories c ON c.id = p.category_id
                        WHERE {where_sql}
                        ORDER BY {order_sql}
                        LIMIT ? OFFSET ?
                        """,
                        params + [limit, offset],
                    ).fetchall()
                    self.send_json(
                        {
                            "posts": [row_to_post(r, include_content=False) for r in rows],
                            "pagination": {
                                "page": page,
                                "limit": limit,
                                "total": total,
                                "total_pages": total_pages,
                                "has_prev": page > 1,
                                "has_next": page < total_pages,
                            },
                        }
                    )
                    return

                # Public single published post by slug
                if path.startswith("/api/posts/"):
                    slug = path[len("/api/posts/"):].strip("/")
                    row = conn.execute(
                        """
                        SELECT p.*, c.name AS category_name, c.slug AS category_slug
                        FROM posts p
                        LEFT JOIN categories c ON c.id = p.category_id
                        WHERE p.slug = ? AND p.status = 'published'
                        """,
                        (slug,),
                    ).fetchone()
                    if not row:
                        self.send_json({"error": "Post not found."}, status=404)
                        return
                    if qs.get("track", "1") != "0":
                        conn.execute("UPDATE posts SET views = views + 1 WHERE id = ?", (row["id"],))
                        conn.commit()
                        row = conn.execute(
                            """
                            SELECT p.*, c.name AS category_name, c.slug AS category_slug
                            FROM posts p
                            LEFT JOIN categories c ON c.id = p.category_id
                            WHERE p.id = ?
                            """,
                            (row["id"],),
                        ).fetchone()
                    post = row_to_post(row, include_content=True)
                    related_rows = conn.execute(
                        """
                        SELECT p.*, c.name AS category_name, c.slug AS category_slug
                        FROM posts p
                        LEFT JOIN categories c ON c.id = p.category_id
                        WHERE p.status = 'published' AND p.id != ?
                        ORDER BY (CASE WHEN p.category_id = ? THEN 0 ELSE 1 END), COALESCE(p.published_at, p.created_at) DESC
                        LIMIT 3
                        """,
                        (row["id"], row["category_id"]),
                    ).fetchall()
                    self.send_json(
                        {
                            "post": post,
                            "related": [row_to_post(r, include_content=False) for r in related_rows],
                        }
                    )
                    return

                # ---------------- ADMIN GET ENDPOINTS ----------------
                if path.startswith("/api/admin/"):
                    if not self.require_admin(conn):
                        return

                    if path == "/api/admin/dashboard":
                        total = conn.execute("SELECT COUNT(*) FROM posts").fetchone()[0]
                        published = conn.execute("SELECT COUNT(*) FROM posts WHERE status = 'published'").fetchone()[0]
                        scheduled = conn.execute("SELECT COUNT(*) FROM posts WHERE status = 'scheduled'").fetchone()[0]
                        drafts = conn.execute("SELECT COUNT(*) FROM posts WHERE status = 'draft'").fetchone()[0]
                        views = conn.execute("SELECT COALESCE(SUM(views), 0) FROM posts").fetchone()[0]
                        cat_count = conn.execute("SELECT COUNT(*) FROM categories").fetchone()[0]
                        media_count = conn.execute("SELECT COUNT(*) FROM media").fetchone()[0]

                        upcoming_rows = conn.execute(
                            """
                            SELECT p.*, c.name AS category_name, c.slug AS category_slug
                            FROM posts p
                            LEFT JOIN categories c ON c.id = p.category_id
                            WHERE p.status = 'scheduled'
                            ORDER BY p.scheduled_at ASC
                            LIMIT 6
                            """
                        ).fetchall()
                        recent_rows = conn.execute(
                            """
                            SELECT p.*, c.name AS category_name, c.slug AS category_slug
                            FROM posts p
                            LEFT JOIN categories c ON c.id = p.category_id
                            ORDER BY p.updated_at DESC, p.id DESC
                            LIMIT 6
                            """
                        ).fetchall()
                        by_cat = conn.execute(
                            """
                            SELECT c.name, c.slug, COUNT(p.id) AS count
                            FROM categories c
                            LEFT JOIN posts p ON p.category_id = c.id
                            GROUP BY c.id
                            ORDER BY count DESC, c.name ASC
                            """
                        ).fetchall()
                        self.send_json(
                            {
                                "stats": {
                                    "total_posts": total,
                                    "published": published,
                                    "scheduled": scheduled,
                                    "drafts": drafts,
                                    "total_views": views,
                                    "categories": cat_count,
                                    "media": media_count,
                                },
                                "upcoming_scheduled": [row_to_post(r, include_content=False) for r in upcoming_rows],
                                "recent_posts": [row_to_post(r, include_content=False) for r in recent_rows],
                                "by_category": [dict(r) for r in by_cat],
                            }
                        )
                        return

                    if path == "/api/admin/posts":
                        page = max(1, int(qs.get("page", "1") or 1))
                        limit = max(1, min(100, int(qs.get("limit", "10") or 10)))
                        status = qs.get("status", "all").strip()
                        category = qs.get("category", "").strip()
                        tag = qs.get("tag", "").strip()
                        search = qs.get("q", "").strip()
                        sort = qs.get("sort", "updated").strip()

                        where = ["1=1"]
                        params = []
                        if status in ALLOWED_STATUSES:
                            where.append("p.status = ?")
                            params.append(status)
                        if category and category != "all":
                            where.append("c.slug = ?")
                            params.append(category)
                        if tag:
                            where.append("LOWER(p.tags_json) LIKE ?")
                            params.append(f'%"{tag.lower()}"%')
                        if search:
                            where.append("(p.title LIKE ? OR p.slug LIKE ? OR p.excerpt LIKE ? OR p.tags_json LIKE ?)")
                            like = f"%{search}%"
                            params.extend([like, like, like, like])

                        order_map = {
                            "updated": "p.updated_at DESC, p.id DESC",
                            "newest": "COALESCE(p.published_at, p.scheduled_at, p.created_at) DESC, p.id DESC",
                            "scheduled": "COALESCE(p.scheduled_at, '9999') ASC",
                            "views": "p.views DESC",
                            "title": "p.title ASC",
                        }
                        order_sql = order_map.get(sort, order_map["updated"])
                        where_sql = " AND ".join(where)

                        total = conn.execute(
                            f"SELECT COUNT(*) FROM posts p LEFT JOIN categories c ON c.id = p.category_id WHERE {where_sql}",
                            params,
                        ).fetchone()[0]
                        total_pages = max(1, math.ceil(total / limit))
                        if page > total_pages:
                            page = total_pages
                        offset = (page - 1) * limit

                        rows = conn.execute(
                            f"""
                            SELECT p.*, c.name AS category_name, c.slug AS category_slug
                            FROM posts p
                            LEFT JOIN categories c ON c.id = p.category_id
                            WHERE {where_sql}
                            ORDER BY {order_sql}
                            LIMIT ? OFFSET ?
                            """,
                            params + [limit, offset],
                        ).fetchall()
                        counts_row = conn.execute(
                            """
                            SELECT
                                COUNT(*) AS all_count,
                                SUM(CASE WHEN status='published' THEN 1 ELSE 0 END) AS published,
                                SUM(CASE WHEN status='scheduled' THEN 1 ELSE 0 END) AS scheduled,
                                SUM(CASE WHEN status='draft' THEN 1 ELSE 0 END) AS draft
                            FROM posts
                            """
                        ).fetchone()
                        self.send_json(
                            {
                                "posts": [row_to_post(r, include_content=False) for r in rows],
                                "counts": {
                                    "all": counts_row["all_count"] or 0,
                                    "published": counts_row["published"] or 0,
                                    "scheduled": counts_row["scheduled"] or 0,
                                    "draft": counts_row["draft"] or 0,
                                },
                                "pagination": {
                                    "page": page,
                                    "limit": limit,
                                    "total": total,
                                    "total_pages": total_pages,
                                    "has_prev": page > 1,
                                    "has_next": page < total_pages,
                                },
                            }
                        )
                        return

                    if re.fullmatch(r"/api/admin/posts/\d+", path):
                        post_id = int(path.rsplit("/", 1)[1])
                        row = conn.execute(
                            """
                            SELECT p.*, c.name AS category_name, c.slug AS category_slug
                            FROM posts p
                            LEFT JOIN categories c ON c.id = p.category_id
                            WHERE p.id = ?
                            """,
                            (post_id,),
                        ).fetchone()
                        if not row:
                            self.send_json({"error": "Post not found."}, status=404)
                            return
                        self.send_json({"post": row_to_post(row, include_content=True)})
                        return

                    if path == "/api/admin/categories":
                        rows = conn.execute(
                            """
                            SELECT c.*, COUNT(p.id) AS post_count
                            FROM categories c
                            LEFT JOIN posts p ON p.category_id = c.id
                            GROUP BY c.id
                            ORDER BY c.name ASC
                            """
                        ).fetchall()
                        self.send_json({"categories": [dict(r) for r in rows]})
                        return

                    if path == "/api/admin/tags":
                        rows = conn.execute("SELECT id, status, tags_json FROM posts").fetchall()
                        stats_map: dict[str, dict] = {}
                        for r in rows:
                            for t in json.loads(r["tags_json"] or "[]"):
                                entry = stats_map.setdefault(
                                    t, {"name": t, "total": 0, "published": 0, "scheduled": 0, "draft": 0}
                                )
                                entry["total"] += 1
                                if r["status"] in ("published", "scheduled", "draft"):
                                    entry[r["status"]] += 1
                        tags = sorted(stats_map.values(), key=lambda x: (-x["total"], x["name"].lower()))
                        self.send_json({"tags": tags})
                        return

                    if path == "/api/admin/media":
                        search = qs.get("q", "").strip()
                        if search:
                            rows = conn.execute(
                                "SELECT * FROM media WHERE original_name LIKE ? OR alt_text LIKE ? ORDER BY created_at DESC, id DESC",
                                (f"%{search}%", f"%{search}%"),
                            ).fetchall()
                        else:
                            rows = conn.execute("SELECT * FROM media ORDER BY created_at DESC, id DESC").fetchall()
                        self.send_json({"media": [dict(r) for r in rows]})
                        return

                    if path == "/api/admin/settings":
                        self.send_json({"settings": get_settings_dict(conn)})
                        return

                    if path == "/api/admin/export":
                        cats = [dict(r) for r in conn.execute("SELECT * FROM categories ORDER BY id").fetchall()]
                        posts = [
                            row_to_post(r, include_content=True)
                            for r in conn.execute(
                                "SELECT p.*, c.name AS category_name, c.slug AS category_slug FROM posts p LEFT JOIN categories c ON c.id = p.category_id ORDER BY p.id"
                            ).fetchall()
                        ]
                        st = get_settings_dict(conn)
                        payload = {"exported_at": utc_now_iso(), "settings": st, "categories": cats, "posts": posts}
                        body = json.dumps(payload, indent=2, ensure_ascii=False).encode("utf-8")
                        self.send_response(200)
                        self.send_header("Content-Type", "application/json; charset=utf-8")
                        self.send_header("Content-Disposition", 'attachment; filename="thinkwithm-blog-backup.json"')
                        self.send_header("Content-Length", str(len(body)))
                        self.end_headers()
                        self.wfile.write(body)
                        return

                self.send_json({"error": "Endpoint not found."}, status=404)
            except Exception as exc:
                self.send_json({"error": str(exc)}, status=500)
            finally:
                conn.close()

    # ------------------------------------------------------------------
    # POST Handlers (Auth, Create Post, Duplicate, Bulk, Upload, etc.)
    # ------------------------------------------------------------------
    def handle_api_post(self, path: str, qs: dict[str, str]) -> None:
        with _db_lock:
            conn = get_conn()
            try:
                if path == "/api/auth/login":
                    data = self.read_json()
                    username = str(data.get("username", "")).strip()
                    password = str(data.get("password", ""))
                    row = conn.execute("SELECT * FROM users WHERE username = ?", (username,)).fetchone()
                    if not row or not verify_password(password, row["password_hash"]):
                        self.send_json({"error": "Invalid username or password."}, status=401)
                        return
                    token = secrets.token_urlsafe(32)
                    now = utc_now()
                    expires = (now + dt.timedelta(hours=SESSION_TTL_HOURS)).strftime("%Y-%m-%dT%H:%M:%SZ")
                    conn.execute(
                        "INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
                        (token, row["id"], expires, now.strftime("%Y-%m-%dT%H:%M:%SZ")),
                    )
                    conn.commit()
                    cookie = f"{SESSION_COOKIE}={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={SESSION_TTL_HOURS * 3600}"
                    self.send_json(
                        {
                            "user": {
                                "id": row["id"],
                                "username": row["username"],
                                "display_name": row["display_name"],
                                "role": row["role"],
                            }
                        },
                        extra_headers={"Set-Cookie": cookie},
                    )
                    return

                if path == "/api/auth/logout":
                    token = self.get_session_token()
                    if token:
                        conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
                        conn.commit()
                    cookie = f"{SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0"
                    self.send_json({"ok": True}, extra_headers={"Set-Cookie": cookie})
                    return

                if not path.startswith("/api/admin/"):
                    self.send_json({"error": "Not found"}, status=404)
                    return

                user = self.require_admin(conn)
                if not user:
                    return

                # Create Post
                if path == "/api/admin/posts":
                    data = self.read_json()
                    post = self._upsert_post(conn, data, post_id=None)
                    conn.commit()
                    self.send_json({"post": post}, status=201)
                    return

                # Duplicate Post
                m_dup = re.fullmatch(r"/api/admin/posts/(\d+)/duplicate", path)
                if m_dup:
                    src_id = int(m_dup.group(1))
                    row = conn.execute("SELECT * FROM posts WHERE id = ?", (src_id,)).fetchone()
                    if not row:
                        self.send_json({"error": "Post not found."}, status=404)
                        return
                    now = utc_now_iso()
                    new_title = f"{row['title']} (Copy)"
                    new_slug = unique_slug(conn, f"{row['slug']}-copy")
                    cur = conn.execute(
                        """
                        INSERT INTO posts (
                            title, slug, excerpt, content_html, status, scheduled_at, published_at,
                            category_id, tags_json, takeaways_json, author, read_time,
                            featured_image, featured_image_alt, is_featured, allow_comments,
                            seo_title, seo_description, seo_keywords, canonical_url, og_image,
                            robots, views, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, 'draft', NULL, NULL, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
                        """,
                        (
                            new_title, new_slug, row["excerpt"], row["content_html"],
                            row["category_id"], row["tags_json"], row["takeaways_json"],
                            row["author"], row["read_time"], row["featured_image"],
                            row["featured_image_alt"], row["allow_comments"], row["seo_title"],
                            row["seo_description"], row["seo_keywords"], row["canonical_url"],
                            row["og_image"], row["robots"], now, now,
                        ),
                    )
                    conn.commit()
                    new_row = conn.execute(
                        "SELECT p.*, c.name AS category_name, c.slug AS category_slug FROM posts p LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = ?",
                        (cur.lastrowid,),
                    ).fetchone()
                    self.send_json({"post": row_to_post(new_row, include_content=True)}, status=201)
                    return

                # Bulk Actions
                if path == "/api/admin/posts/bulk":
                    data = self.read_json()
                    action = str(data.get("action", "")).strip()
                    ids = [int(i) for i in data.get("ids", []) if str(i).isdigit()]
                    if not ids:
                        self.send_json({"error": "No posts selected."}, status=400)
                        return
                    placeholders = ",".join("?" for _ in ids)
                    now = utc_now_iso()
                    if action == "publish":
                        conn.execute(
                            f"UPDATE posts SET status = 'published', published_at = COALESCE(published_at, ?), scheduled_at = NULL, updated_at = ? WHERE id IN ({placeholders})",
                            [now, now] + ids,
                        )
                    elif action == "draft":
                        conn.execute(
                            f"UPDATE posts SET status = 'draft', scheduled_at = NULL, updated_at = ? WHERE id IN ({placeholders})",
                            [now] + ids,
                        )
                    elif action == "delete":
                        conn.execute(f"DELETE FROM posts WHERE id IN ({placeholders})", ids)
                    else:
                        self.send_json({"error": "Unsupported bulk action."}, status=400)
                        return
                    conn.commit()
                    self.send_json({"ok": True, "affected": len(ids)})
                    return

                # Create Category
                if path == "/api/admin/categories":
                    data = self.read_json()
                    name = str(data.get("name", "")).strip()
                    if not name:
                        self.send_json({"error": "Category name is required."}, status=400)
                        return
                    slug = slugify(str(data.get("slug", "")).strip() or name)
                    desc = str(data.get("description", "")).strip()
                    now = utc_now_iso()
                    try:
                        cur = conn.execute(
                            "INSERT INTO categories (name, slug, description, created_at) VALUES (?, ?, ?, ?)",
                            (name, slug, desc, now),
                        )
                        conn.commit()
                    except sqlite3.IntegrityError:
                        self.send_json({"error": "A category with this name or slug already exists."}, status=409)
                        return
                    row = conn.execute("SELECT *, 0 AS post_count FROM categories WHERE id = ?", (cur.lastrowid,)).fetchone()
                    self.send_json({"category": dict(row)}, status=201)
                    return

                # Rename Tag Globally
                if path == "/api/admin/tags/rename":
                    data = self.read_json()
                    old_name = str(data.get("old_name", "")).strip()
                    new_name = str(data.get("new_name", "")).strip()
                    if not old_name or not new_name:
                        self.send_json({"error": "Both old and new tag names are required."}, status=400)
                        return
                    rows = conn.execute("SELECT id, tags_json FROM posts").fetchall()
                    updated = 0
                    for r in rows:
                        tags = json.loads(r["tags_json"] or "[]")
                        if any(t.lower() == old_name.lower() for t in tags):
                            new_tags = normalize_list([new_name if t.lower() == old_name.lower() else t for t in tags])
                            conn.execute("UPDATE posts SET tags_json = ? WHERE id = ?", (json.dumps(new_tags), r["id"]))
                            updated += 1
                    conn.commit()
                    self.send_json({"ok": True, "updated_posts": updated})
                    return

                # Delete Tag Globally
                if path == "/api/admin/tags/delete":
                    data = self.read_json()
                    tag_name = str(data.get("name", "")).strip()
                    if not tag_name:
                        self.send_json({"error": "Tag name is required."}, status=400)
                        return
                    rows = conn.execute("SELECT id, tags_json FROM posts").fetchall()
                    updated = 0
                    for r in rows:
                        tags = json.loads(r["tags_json"] or "[]")
                        filtered = [t for t in tags if t.lower() != tag_name.lower()]
                        if len(filtered) != len(tags):
                            conn.execute("UPDATE posts SET tags_json = ? WHERE id = ?", (json.dumps(filtered), r["id"]))
                            updated += 1
                    conn.commit()
                    self.send_json({"ok": True, "updated_posts": updated})
                    return

                # Upload Media (supports multipart/form-data AND JSON base64)
                if path == "/api/admin/media":
                    media_item = self._handle_media_upload(conn)
                    conn.commit()
                    self.send_json({"media": media_item}, status=201)
                    return

                # Change Admin Password
                if path == "/api/admin/password":
                    data = self.read_json()
                    current_pw = str(data.get("current_password", ""))
                    new_pw = str(data.get("new_password", ""))
                    if len(new_pw) < 8:
                        self.send_json({"error": "New password must be at least 8 characters long."}, status=400)
                        return
                    urow = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
                    if not urow or not verify_password(current_pw, urow["password_hash"]):
                        self.send_json({"error": "Current password is incorrect."}, status=403)
                        return
                    conn.execute("UPDATE users SET password_hash = ? WHERE id = ?", (hash_password(new_pw), user["id"]))
                    conn.commit()
                    self.send_json({"ok": True})
                    return

                # Import JSON Backup
                if path == "/api/admin/import":
                    data = self.read_json()
                    cats_in = data.get("categories", [])
                    posts_in = data.get("posts", [])
                    now = utc_now_iso()
                    cat_slug_to_id = {}
                    for c in cats_in:
                        cname = str(c.get("name", "")).strip()
                        if not cname:
                            continue
                        cslug = slugify(c.get("slug") or cname)
                        conn.execute(
                            "INSERT OR IGNORE INTO categories (name, slug, description, created_at) VALUES (?, ?, ?, ?)",
                            (cname, cslug, str(c.get("description", "")), now),
                        )
                    for r in conn.execute("SELECT id, slug FROM categories").fetchall():
                        cat_slug_to_id[r["slug"]] = r["id"]

                    imported = 0
                    for p in posts_in:
                        if not str(p.get("title", "")).strip():
                            continue
                        cat_id = cat_slug_to_id.get(slugify(p.get("category_slug", "") or p.get("category_name", "")))
                        payload = dict(p)
                        payload["category_id"] = cat_id
                        self._upsert_post(conn, payload, post_id=None)
                        imported += 1
                    conn.commit()
                    self.send_json({"ok": True, "imported_posts": imported})
                    return

                self.send_json({"error": "Endpoint not found."}, status=404)
            except ValueError as exc:
                self.send_json({"error": str(exc)}, status=400)
            except json.JSONDecodeError:
                self.send_json({"error": "Invalid JSON body."}, status=400)
            except Exception as exc:
                self.send_json({"error": str(exc)}, status=500)
            finally:
                conn.close()

    # ------------------------------------------------------------------
    # PUT / PATCH / DELETE Handlers
    # ------------------------------------------------------------------
    def handle_api_put(self, path: str, qs: dict[str, str]) -> None:
        with _db_lock:
            conn = get_conn()
            try:
                if not self.require_admin(conn):
                    return
                data = self.read_json()

                m_post = re.fullmatch(r"/api/admin/posts/(\d+)", path)
                if m_post:
                    post = self._upsert_post(conn, data, post_id=int(m_post.group(1)))
                    conn.commit()
                    self.send_json({"post": post})
                    return

                m_cat = re.fullmatch(r"/api/admin/categories/(\d+)", path)
                if m_cat:
                    cid = int(m_cat.group(1))
                    name = str(data.get("name", "")).strip()
                    if not name:
                        self.send_json({"error": "Category name is required."}, status=400)
                        return
                    slug = slugify(str(data.get("slug", "")).strip() or name)
                    desc = str(data.get("description", "")).strip()
                    try:
                        conn.execute(
                            "UPDATE categories SET name = ?, slug = ?, description = ? WHERE id = ?",
                            (name, slug, desc, cid),
                        )
                        conn.commit()
                    except sqlite3.IntegrityError:
                        self.send_json({"error": "Another category already uses this name or slug."}, status=409)
                        return
                    row = conn.execute(
                        "SELECT c.*, COUNT(p.id) AS post_count FROM categories c LEFT JOIN posts p ON p.category_id = c.id WHERE c.id = ? GROUP BY c.id",
                        (cid,),
                    ).fetchone()
                    self.send_json({"category": dict(row)})
                    return

                m_media = re.fullmatch(r"/api/admin/media/(\d+)", path)
                if m_media:
                    mid = int(m_media.group(1))
                    alt = str(data.get("alt_text", "")).strip()
                    conn.execute("UPDATE media SET alt_text = ? WHERE id = ?", (alt, mid))
                    conn.commit()
                    row = conn.execute("SELECT * FROM media WHERE id = ?", (mid,)).fetchone()
                    if not row:
                        self.send_json({"error": "Media not found."}, status=404)
                        return
                    self.send_json({"media": dict(row)})
                    return

                if path == "/api/admin/settings":
                    allowed_keys = {"blog_title", "blog_tagline", "posts_per_page", "default_author", "site_url"}
                    for k, v in data.items():
                        if k in allowed_keys:
                            val = str(v).strip()
                            if k == "posts_per_page":
                                val = str(max(1, min(50, int(val or 6))))
                            conn.execute(
                                "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                                (k, val),
                            )
                    conn.commit()
                    self.send_json({"settings": get_settings_dict(conn)})
                    return

                self.send_json({"error": "Endpoint not found."}, status=404)
            except ValueError as exc:
                self.send_json({"error": str(exc)}, status=400)
            except Exception as exc:
                self.send_json({"error": str(exc)}, status=500)
            finally:
                conn.close()

    def handle_api_patch(self, path: str, qs: dict[str, str]) -> None:
        with _db_lock:
            conn = get_conn()
            try:
                if not self.require_admin(conn):
                    return
                m_post = re.fullmatch(r"/api/admin/posts/(\d+)", path)
                if not m_post:
                    self.send_json({"error": "Endpoint not found."}, status=404)
                    return
                post_id = int(m_post.group(1))
                row = conn.execute("SELECT * FROM posts WHERE id = ?", (post_id,)).fetchone()
                if not row:
                    self.send_json({"error": "Post not found."}, status=404)
                    return
                data = self.read_json()
                now = utc_now_iso()
                updates = ["updated_at = ?"]
                params: list = [now]

                if "is_featured" in data:
                    updates.append("is_featured = ?")
                    params.append(1 if data["is_featured"] else 0)
                if "status" in data and data["status"] in ALLOWED_STATUSES:
                    st = data["status"]
                    updates.append("status = ?")
                    params.append(st)
                    if st == "published":
                        updates.append("published_at = COALESCE(published_at, ?)")
                        params.append(now)
                        updates.append("scheduled_at = NULL")
                    elif st == "draft":
                        updates.append("scheduled_at = NULL")
                    elif st == "scheduled" and data.get("scheduled_at"):
                        sched = parse_iso_to_utc(data["scheduled_at"])
                        if sched:
                            updates.append("scheduled_at = ?")
                            params.append(sched)

                params.append(post_id)
                conn.execute(f"UPDATE posts SET {', '.join(updates)} WHERE id = ?", params)
                promote_scheduled_posts(conn)
                conn.commit()
                updated = conn.execute(
                    "SELECT p.*, c.name AS category_name, c.slug AS category_slug FROM posts p LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = ?",
                    (post_id,),
                ).fetchone()
                self.send_json({"post": row_to_post(updated, include_content=False)})
            except Exception as exc:
                self.send_json({"error": str(exc)}, status=500)
            finally:
                conn.close()

    def handle_api_delete(self, path: str, qs: dict[str, str]) -> None:
        with _db_lock:
            conn = get_conn()
            try:
                if not self.require_admin(conn):
                    return

                m_post = re.fullmatch(r"/api/admin/posts/(\d+)", path)
                if m_post:
                    pid = int(m_post.group(1))
                    cur = conn.execute("DELETE FROM posts WHERE id = ?", (pid,))
                    conn.commit()
                    if cur.rowcount == 0:
                        self.send_json({"error": "Post not found."}, status=404)
                        return
                    self.send_json({"ok": True})
                    return

                m_cat = re.fullmatch(r"/api/admin/categories/(\d+)", path)
                if m_cat:
                    cid = int(m_cat.group(1))
                    cur = conn.execute("DELETE FROM categories WHERE id = ?", (cid,))
                    conn.commit()
                    if cur.rowcount == 0:
                        self.send_json({"error": "Category not found."}, status=404)
                        return
                    self.send_json({"ok": True})
                    return

                m_media = re.fullmatch(r"/api/admin/media/(\d+)", path)
                if m_media:
                    mid = int(m_media.group(1))
                    row = conn.execute("SELECT * FROM media WHERE id = ?", (mid,)).fetchone()
                    if not row:
                        self.send_json({"error": "Media not found."}, status=404)
                        return
                    target = (UPLOADS_DIR / Path(row["filename"]).name).resolve()
                    if target.parent == UPLOADS_DIR.resolve() and target.is_file():
                        target.unlink()
                    conn.execute("DELETE FROM media WHERE id = ?", (mid,))
                    conn.commit()
                    self.send_json({"ok": True})
                    return

                self.send_json({"error": "Endpoint not found."}, status=404)
            except Exception as exc:
                self.send_json({"error": str(exc)}, status=500)
            finally:
                conn.close()

    # ------------------------------------------------------------------
    # Internal Helpers
    # ------------------------------------------------------------------
    def _upsert_post(self, conn: sqlite3.Connection, data: dict, post_id: int | None) -> dict:
        title = str(data.get("title", "")).strip()
        if not title:
            raise ValueError("Blog title is required.")

        raw_slug = str(data.get("slug", "")).strip() or title
        slug = unique_slug(conn, raw_slug, exclude_id=post_id)

        content_html = sanitize_rich_html(str(data.get("content_html", "")))
        excerpt = str(data.get("excerpt", "")).strip()
        if not excerpt and content_html:
            plain = strip_html(content_html)
            excerpt = (plain[:177].rsplit(" ", 1)[0] + "...") if len(plain) > 180 else plain

        status = str(data.get("status", "draft")).strip().lower()
        if status not in ALLOWED_STATUSES:
            status = "draft"

        now = utc_now_iso()
        existing = None
        if post_id is not None:
            existing = conn.execute("SELECT * FROM posts WHERE id = ?", (post_id,)).fetchone()
            if not existing:
                raise ValueError("Post not found.")

        scheduled_at = None
        published_at = existing["published_at"] if existing else None

        if status == "scheduled":
            scheduled_at = parse_iso_to_utc(data.get("scheduled_at"))
            if not scheduled_at:
                raise ValueError("Please select a valid schedule date and time.")
            if scheduled_at <= now:
                # Immediately publish if scheduled timestamp is in the past or now
                status = "published"
                published_at = scheduled_at
                scheduled_at = None
        elif status == "published":
            custom_pub = parse_iso_to_utc(data.get("published_at"))
            published_at = custom_pub or published_at or now
            scheduled_at = None
        else:
            scheduled_at = None

        cat_id_raw = data.get("category_id")
        category_id = int(cat_id_raw) if cat_id_raw not in (None, "", "null") else None
        if category_id is not None:
            exists_cat = conn.execute("SELECT id FROM categories WHERE id = ?", (category_id,)).fetchone()
            if not exists_cat:
                category_id = None

        tags = normalize_list(data.get("tags", []))
        takeaways_raw = data.get("takeaways", [])
        if isinstance(takeaways_raw, str):
            takeaways = [line.strip() for line in takeaways_raw.splitlines() if line.strip()]
        elif isinstance(takeaways_raw, list):
            takeaways = [str(line).strip() for line in takeaways_raw if str(line).strip()]
        else:
            takeaways = []

        settings = get_settings_dict(conn)
        author = str(data.get("author", "")).strip() or settings.get("default_author", "Mukesh Singh Chouhan")
        read_time = str(data.get("read_time", "")).strip() or estimate_read_time(content_html)

        featured_image = str(data.get("featured_image", "")).strip()
        featured_image_alt = str(data.get("featured_image_alt", "")).strip()
        is_featured = 1 if data.get("is_featured") else 0
        allow_comments = 1 if data.get("allow_comments", True) else 0

        seo_title = str(data.get("seo_title", "")).strip()
        seo_description = str(data.get("seo_description", "")).strip()
        seo_keywords = str(data.get("seo_keywords", "")).strip()
        canonical_url = str(data.get("canonical_url", "")).strip()
        og_image = str(data.get("og_image", "")).strip()
        robots = str(data.get("robots", "index, follow")).strip()
        if robots not in ALLOWED_ROBOTS:
            robots = "index, follow"

        if post_id is None:
            cur = conn.execute(
                """
                INSERT INTO posts (
                    title, slug, excerpt, content_html, status, scheduled_at, published_at,
                    category_id, tags_json, takeaways_json, author, read_time,
                    featured_image, featured_image_alt, is_featured, allow_comments,
                    seo_title, seo_description, seo_keywords, canonical_url, og_image,
                    robots, views, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
                """,
                (
                    title, slug, excerpt, content_html, status, scheduled_at, published_at,
                    category_id, json.dumps(tags), json.dumps(takeaways), author, read_time,
                    featured_image, featured_image_alt, is_featured, allow_comments,
                    seo_title, seo_description, seo_keywords, canonical_url, og_image,
                    robots, now, now,
                ),
            )
            target_id = cur.lastrowid
        else:
            conn.execute(
                """
                UPDATE posts SET
                    title = ?, slug = ?, excerpt = ?, content_html = ?, status = ?,
                    scheduled_at = ?, published_at = ?, category_id = ?, tags_json = ?,
                    takeaways_json = ?, author = ?, read_time = ?, featured_image = ?,
                    featured_image_alt = ?, is_featured = ?, allow_comments = ?,
                    seo_title = ?, seo_description = ?, seo_keywords = ?, canonical_url = ?,
                    og_image = ?, robots = ?, updated_at = ?
                WHERE id = ?
                """,
                (
                    title, slug, excerpt, content_html, status, scheduled_at, published_at,
                    category_id, json.dumps(tags), json.dumps(takeaways), author, read_time,
                    featured_image, featured_image_alt, is_featured, allow_comments,
                    seo_title, seo_description, seo_keywords, canonical_url, og_image,
                    robots, now, post_id,
                ),
            )
            target_id = post_id

        row = conn.execute(
            """
            SELECT p.*, c.name AS category_name, c.slug AS category_slug
            FROM posts p
            LEFT JOIN categories c ON c.id = p.category_id
            WHERE p.id = ?
            """,
            (target_id,),
        ).fetchone()
        return row_to_post(row, include_content=True)

    def _handle_media_upload(self, conn: sqlite3.Connection) -> dict:
        ctype = self.headers.get("Content-Type", "")
        raw = self.read_body_bytes()
        original_name = "image.png"
        alt_text = ""
        file_bytes = b""
        mime_type = "application/octet-stream"

        if "multipart/form-data" in ctype:
            header_bytes = f"Content-Type: {ctype}\r\nMIME-Version: 1.0\r\n\r\n".encode("utf-8")
            msg = BytesParser().parsebytes(header_bytes + raw)
            for part in msg.iter_parts():
                cd = part.get("Content-Disposition", "")
                if 'name="alt_text"' in cd:
                    alt_text = (part.get_payload(decode=True) or b"").decode("utf-8", "ignore").strip()
                elif 'name="file"' in cd:
                    original_name = part.get_filename() or "image.png"
                    mime_type = part.get_content_type() or "application/octet-stream"
                    file_bytes = part.get_payload(decode=True) or b""
        else:
            data = json.loads(raw.decode("utf-8"))
            original_name = str(data.get("filename", "image.png"))
            alt_text = str(data.get("alt_text", "")).strip()
            b64 = str(data.get("data_base64", ""))
            if b64.startswith("data:") and "," in b64:
                header_part, b64 = b64.split(",", 1)
                m = re.match(r"data:([^;]+);", header_part)
                if m:
                    mime_type = m.group(1)
            elif data.get("mime_type"):
                mime_type = str(data["mime_type"])
            file_bytes = base64.b64decode(b64)

        if not file_bytes:
            raise ValueError("No file data received.")
        if len(file_bytes) > MAX_UPLOAD_BYTES:
            raise ValueError("Image exceeds 10 MB limit.")

        ext = Path(original_name).suffix.lower()
        if ext not in ALLOWED_IMAGE_EXTS:
            guessed = mimetypes.guess_extension(mime_type) or ""
            ext = ".jpg" if guessed == ".jpe" else guessed.lower()
        if ext not in ALLOWED_IMAGE_EXTS:
            raise ValueError("Allowed image formats: PNG, JPG, WEBP, GIF, SVG.")

        safe_name = f"{dt.datetime.now(dt.timezone.utc).strftime('%Y%m%d')}-{uuid.uuid4().hex[:10]}{ext}"
        target = UPLOADS_DIR / safe_name
        target.write_bytes(file_bytes)

        if mime_type == "application/octet-stream":
            mime_type = mimetypes.guess_type(safe_name)[0] or "image/png"

        url = f"/uploads/{safe_name}"
        now = utc_now_iso()
        cur = conn.execute(
            "INSERT INTO media (filename, original_name, mime_type, size_bytes, url, alt_text, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (safe_name, Path(original_name).name[:180], mime_type, len(file_bytes), url, alt_text, now),
        )
        row = conn.execute("SELECT * FROM media WHERE id = ?", (cur.lastrowid,)).fetchone()
        return dict(row)


def main() -> None:
    port = int(os.environ.get("PORT", sys.argv[1] if len(sys.argv) > 1 else 8091))
    host = os.environ.get("HOST", "127.0.0.1")
    init_db()
    with _db_lock:
        promoted = promote_scheduled_posts()
        if promoted:
            print(f"[startup] promoted {promoted} scheduled post(s).")

    t = threading.Thread(target=scheduler_loop, daemon=True)
    t.start()

    server = http.server.ThreadingHTTPServer((host, port), CMSHandler)
    print(f"ThinkWithM CMS Server running at http://{host}:{port}/")
    print(f"Blog Admin CMS URL: http://{host}:{port}/insights/twm-admin")
    print(f"Database: {DB_PATH}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down...")
        server.server_close()


if __name__ == "__main__":
    main()
