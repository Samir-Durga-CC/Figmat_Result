/**
 * WordPress data-fetching layer.
 *
 * Talks to the local WordPress REST API (WP core REST + ACF's
 * "show_in_rest" field-group exposure — no plugin beyond ACF Free needed).
 *
 * All functions run on the server (Next.js Server Components / fetch calls
 * made at request or build time), so there is no browser CORS concern.
 */

const API_URL = process.env.WORDPRESS_API_URL || 'http://new-web.local/wp-json/wp/v2';

/**
 * Low-level GET helper against the WP REST API.
 */
async function wpFetch(path, { revalidate = 60 } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    next: { revalidate },
  });

  if (!res.ok) {
    throw new Error(`WordPress API error ${res.status} for ${path}`);
  }

  return res.json();
}

/**
 * Fetch a page (by slug) including its ACF field data.
 * ACF exposes fields under the `acf` key when the field group has
 * `show_in_rest` enabled (done for the "Hero Banner" group).
 */
export async function getPageBySlug(slug) {
  const pages = await wpFetch(`/pages?slug=${encodeURIComponent(slug)}`);
  return pages?.[0] || null;
}

/**
 * Resolve a WordPress media attachment ID to its full media object
 * (source_url, alt text, width/height, etc). ACF image fields exposed
 * via REST return only the raw attachment ID, so this fills in the rest.
 */
export async function getMediaById(id) {
  if (!id) return null;
  return wpFetch(`/media/${id}`);
}

/**
 * Convenience helper: fetch the Home page and resolve its Hero Banner
 * ACF fields (including the background image) into a flat, render-ready
 * shape for the HeroBanner component.
 */
export async function getHeroBannerData() {
  const page = await getPageBySlug('home');
  if (!page || !page.acf) return null;

  const acf = page.acf;
  const backgroundImage = await getMediaById(acf.hero_background_image);

  return {
    badgeText: acf.hero_badge_text || '',
    headline: acf.hero_headline || '',
    bodyCopy: acf.hero_body_copy || '',
    ctaPrimary: {
      label: acf.hero_cta_primary_label || '',
      url: acf.hero_cta_primary_link?.url || '#',
      target: acf.hero_cta_primary_link?.target || '',
    },
    ctaSecondary: {
      label: acf.hero_cta_secondary_label || '',
      url: acf.hero_cta_secondary_link?.url || '#',
      target: acf.hero_cta_secondary_link?.target || '',
    },
    overlayOpacity: Number(acf.hero_overlay_opacity ?? 80),
    backgroundImage: backgroundImage
      ? {
          url: backgroundImage.source_url,
          alt: backgroundImage.alt_text || acf.hero_badge_text || 'Hero background',
          width: backgroundImage.media_details?.width || 1920,
          height: backgroundImage.media_details?.height || 930,
        }
      : null,
  };
}
