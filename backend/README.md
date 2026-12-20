# News Portal Backend

## Local setup

1. Copy `backend/.env.example` to `backend/.env` and set the admin and database values.
2. Put the same `DB_PASSWORD` in the project root `.env`; Docker Compose reads that file for PostgreSQL.
3. From the project root, start PostgreSQL:

   ```powershell
   docker compose up -d db
   ```

4. Open a terminal in `backend`, create and activate a virtual environment, then install dependencies:

   ```powershell
   py -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```

5. Start the API from the `backend` directory. It applies the database migrations by itself on every start:

   ```powershell
   python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
   ```

   Copy the AI and automation settings from `.env.example` into `backend/.env` and set `GEMINI_API_KEY` or `OPENAI_API_KEY` to enable generation. Keep the key in the backend only; never put it in a `NEXT_PUBLIC_` variable.

Swagger documentation is available at `http://127.0.0.1:8000/docs`.

## Publishing flow

Article creation and admin article endpoints require a bearer token. New articles start as drafts. The public article API returns only articles marked published in both `articles.status` and `article_translations.is_published`.

## AI RSS workflow

Open `/admin`, sign in with the configured admin account, and add an RSS feed only when its owner permits AI processing. Feed and website URLs must use HTTPS and the feed host must match the source site. The scheduler reads up to 20 feed entries per approved source every hour by default, asks the AI (Gemini or OpenAI) for original Nepal-news copy based only on the RSS excerpt, then runs source-grounded fact-checking and safety moderation. Articles that fail either check, fall below `FACT_CHECK_MIN_CONFIDENCE`, or come from a misleading source are stored as `fact_check_failed` or `rejected_safety`. Figures missing from the source send the article to the draft queue. Sensitive stories, and every story from a source not marked as trusted in `/admin`, are stored as `needs_confirmation` until a second, independent source confirms them within 48 hours or an editor publishes them. `FACT_CHECK_MODEL` can name a stronger model for these checks than the one that writes. Measure the checker with `python -m tests.eval_fact_check` (uses the real API) after changing a model or prompt. Duplicate source URLs are skipped. The AI also compares each RSS item with headlines from the last 48 hours; when another source covers the same event, its link is attached to the existing article instead of creating a second one. The AI picks the article's category (the source's category is the fallback) and may flag it as breaking, which the site shows for three hours. `AUTO_PUBLISH=false` disables immediate publication and restores draft mode. The RSS endpoint does not fetch full article pages. `GEMINI_MODEL` defaults to `gemini-flash-lite-latest` and `OPENAI_MODEL` to `gpt-4o-mini`; both can be changed in `backend/.env`.

## Facebook Page publishing

Set `FACEBOOK_PAGE_ID`, `FACEBOOK_PAGE_ACCESS_TOKEN`, and `PUBLIC_SITE_URL` in `backend/.env`. A successful AI/safety/fact-check publication posts the headline, summary, and portal article link to the configured Facebook Page. Facebook failures are recorded in `social_posts` and never roll back the portal article.


## One-command start

From the project root, `.\start.ps1` starts the database, API and site. `.\start.ps1 -Demo` does the same with a separate `ai_news_demo` database full of sample stories; the real database is not changed.

## Server

1. Point the domain's DNS at the server and install Docker.
2. Set `DB_PASSWORD` and `SITE_DOMAIN` in the root `.env`, and fill in `backend/.env`.
3. Run `docker compose --profile app up -d --build`.

Caddy obtains the HTTPS certificate. Only ports 80 and 443 need to be open.
