import Image from 'next/image';

/**
 * Hero Banner — matches Figma module 01-hero-banner (node 16:1242).
 * Full-bleed background image + dark gradient overlay, centered content
 * column (badge -> headline -> divider), bottom row split: body copy
 * (left) + CTA button pair (right).
 *
 * All copy, links, and the background image come from WordPress/ACF
 * via lib/wordpress.js#getHeroBannerData.
 */
export default function HeroBanner({ data }) {
  if (!data) return null;

  const {
    badgeText,
    headline,
    bodyCopy,
    ctaPrimary,
    ctaSecondary,
    overlayOpacity,
    backgroundImage,
  } = data;

  return (
    <section className="relative w-full h-[48.4375vw] min-h-[600px] overflow-hidden text-white">
      {/* Background image */}
      {backgroundImage && (
        <Image
          src={backgroundImage.url}
          alt={backgroundImage.alt}
          fill
          priority
          className="object-cover"
        />
      )}

      {/* Dark gradient overlay (top -> bottom, 0% -> opacity% -> 100% black) */}
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 55%, rgba(0,0,0,${
            overlayOpacity / 100
          }) 88%, rgba(0,0,0,1) 100%)`,
        }}
      />

      {/* Content column */}
      <div className="relative z-10 flex h-full flex-col items-center justify-start px-6 pt-[13%] text-center">
        {/* Eyebrow badge */}
        {badgeText && (
          <div className="mb-8 rounded-full border border-white bg-white/[0.15] px-6 py-2.5 backdrop-blur-xs">
            <span className="text-[16px] font-medium leading-[113%]">{badgeText}</span>
          </div>
        )}

        {/* Headline */}
        {headline && (
          <h1 className="max-w-5xl text-[76px] font-medium uppercase leading-[123%] tracking-tight">
            {headline}
          </h1>
        )}

        {/* Divider */}
        <div className="mt-8 h-px w-16 bg-white/50" />
      </div>

      {/* Bottom bar: body copy (left) + CTA pair (right) */}
      <div className="absolute inset-x-0 bottom-[6%] z-10 flex flex-col items-center justify-between gap-8 px-[60px] md:flex-row">
        {bodyCopy && (
          <p className="max-w-[416px] text-[14px] font-medium leading-[150%]">{bodyCopy}</p>
        )}

        <div className="flex shrink-0 gap-4">
          {ctaPrimary?.label && (
            <a
              href={ctaPrimary.url}
              target={ctaPrimary.target || undefined}
              className="rounded-[2px] border border-white bg-white/[0.04] px-6 py-3 text-[14px] font-semibold tracking-wide backdrop-blur-[10px] transition hover:bg-white/10"
            >
              {ctaPrimary.label}
            </a>
          )}
          {ctaSecondary?.label && (
            <a
              href={ctaSecondary.url}
              target={ctaSecondary.target || undefined}
              className="rounded-[2px] border border-white bg-white/[0.04] px-6 py-3 text-[14px] font-semibold tracking-wide backdrop-blur-[10px] transition hover:bg-white/10"
            >
              {ctaSecondary.label}
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
