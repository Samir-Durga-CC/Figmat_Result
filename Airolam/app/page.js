import HeroBanner from '@/components/HeroBanner';
import { getHeroBannerData } from '@/lib/wordpress';

// Revalidate this page's WordPress data every 60s (ISR).
export const revalidate = 60;

export default async function HomePage() {
  const heroData = await getHeroBannerData();

  return (
    <main>
      <HeroBanner data={heroData} />
      {/* Next modules (stats-intro, product-category-showcase,
          before-after-showcase) will be added here as they're built. */}
    </main>
  );
}
