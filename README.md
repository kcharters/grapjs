# GrapesJS Standalone Site Builder

A standalone app where users can register/login and create/edit website projects with GrapesJS.

Frontend stack:
- `index.html`, `dashboard.html`, and editor controls use Vue 3 + PrimeVue via CDN.
- GrapesJS remains the page canvas/visual builder engine.

## Features

- Email/password registration and login
- Cookie-based JWT auth
- Per-user project list and access control
- GrapesJS visual editor with `gjs-preset-webpage`
- Multi-page manager (create/select/rename/delete/reorder)
- Per-page slug editor
- Per-page SEO fields (title + meta description)
- Visual navigation editor (label + hide/show per page)
- Custom marketing blocks (hero/pricing)
- Template picker (landing + portfolio starters)
- Asset uploads from editor (images)
- Autosave every 10 seconds when content is dirty
- One-click publish to static HTML URLs (all pages) with auto-generated site navigation
- Auto-generated `sitemap.xml` and `robots.txt` on publish
- Save/load project state in SQLite

## Run

1. Create your env file:

```bash
copy .env.example .env
```

2. Set `JWT_SECRET` in `.env` to a long random value.
3. Start the app:

```bash
npm start
```

4. Open `http://localhost:3000`.

## Notes

- Database file is created at `data/app.db`.
- Uploaded assets are stored in `data/uploads`.
- Published pages are generated in `data/published`.
- Optional: set `PUBLIC_BASE_URL` in `.env` for sitemap absolute URLs.
- `secure` cookies are disabled by default for local development.
- For production, set HTTPS and enable secure cookies.
