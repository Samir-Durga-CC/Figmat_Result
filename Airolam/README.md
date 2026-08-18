# Airolam — Next.js Frontend

Headless frontend for the Airolam site, connected to a local WordPress
backend (Local by Flywheel site at `http://new-web.local`) via the WP REST
API + ACF's built-in REST exposure (ACF Free — no extra plugin required).

## Stack

- Next.js 14 (App Router), React 18
- Tailwind CSS
- Data layer: `lib/wordpress.js` — server-side `fetch()` calls against
  `WORDPRESS_API_URL` (no CORS concerns since all fetching happens on
  the server / at build time, not in the browser)

## Setup

```bash
cd Airolam
npm install
npm run dev
```

Then open http://localhost:3000.

Make sure your local WordPress site (`new-web.local`) is running in
Local by Flywheel — the Next.js server fetches data from it at
request/build time.

## Environment

`.env.local`:

```
WORDPRESS_API_URL=http://new-web.local/wp-json/wp/v2
```

Change this if your Local site's domain differs.

## How WordPress data flows in

1. Content lives on the **Home** page (`/wp-json/wp/v2/pages?slug=home`)
   as ACF fields under the `acf` key (the "Hero Banner" field group has
   `show_in_rest` enabled).
2. `lib/wordpress.js`:
   - `getPageBySlug(slug)` — fetches a page + its `acf` object
   - `getMediaById(id)` — resolves an ACF image field's attachment ID
     to a full media object (`source_url`, dimensions, alt text) since
     REST only returns the raw ID for image fields
   - `getHeroBannerData()` — combines both into a flat, render-ready
     shape for `<HeroBanner />`
3. `app/page.js` is a Server Component: it calls `getHeroBannerData()`
   directly (no client-side fetching) and passes the result into
   `<HeroBanner data={...} />`.
4. Data is revalidated every 60s (ISR) — edit content in wp-admin and
   it reflects on the site within a minute, no rebuild needed.

## Structure

```
app/
  layout.js       Root layout, Montserrat font
  globals.css      Tailwind entrypoint
  page.js          Home page — fetches + renders Hero Banner
components/
  HeroBanner.jsx   Hero Banner section (matches Figma module 01-hero-banner)
lib/
  wordpress.js     WordPress REST/ACF data-fetching layer
```

## Adding the next module

Follow the same pattern used for Hero Banner:

1. Build the ACF field group in wp-admin (or via Novamira/`execute-php`)
   and enable `show_in_rest` on it.
2. Add a `get<Module>Data()` helper in `lib/wordpress.js`.
3. Add a `components/<Module>.jsx` component.
4. Import and render it in `app/page.js` below `<HeroBanner />`.
