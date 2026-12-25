import { useState } from 'react';
import {
  ArrowUpRight,
  GraduationCap,
  Image as ImageIcon,
  Lightbulb,
  Palette,
  Sprout,
} from 'lucide-react';
import heroOpportunitiesImg from '../assets/images/hero_african_opportunities.webp';
import scholarshipsEducationImg from '../assets/images/ofu_scholarships_education.webp';
import techHackathonImg from '../assets/images/ofu_tech_hackathon.webp';
import entrepreneurshipConferenceImg from '../assets/images/ofu_entrepreneurship_conference.webp';
import agricultureFarmingImg from '../assets/images/ofu_agriculture_farming.webp';
import creativeArtisansImg from '../assets/images/ofu_creative_artisans.webp';

export const HOMEPAGE_PHOTOS = {
  hero: {
    src: heroOpportunitiesImg,
    width: 960,
    height: 536,
    alt: 'Diverse African professionals, students, entrepreneurs, and creatives collaborating around a wooden table inside a sunlit innovation hub in Lagos',
  },
  education: {
    src: scholarshipsEducationImg,
    width: 720,
    height: 538,
    alt: 'African university students studying together with textbooks, handwritten notes, and a laptop inside a bright modern library',
  },
  technology: {
    src: techHackathonImg,
    width: 640,
    height: 478,
    alt: 'Young African software developers and designers collaborating around laptops and interface sketches at a modern tech hackathon',
  },
  agriculture: {
    src: agricultureFarmingImg,
    width: 640,
    height: 478,
    alt: 'African farmers and agricultural specialists inspecting lush green vegetable crops alongside modern drip irrigation lines in morning sunlight',
  },
  creative: {
    src: creativeArtisansImg,
    width: 720,
    height: 538,
    alt: 'African fashion designer and skilled tailor working together with vibrant woven fabrics, patterns, and a sewing machine inside a sunlit atelier',
  },
  trust: {
    src: entrepreneurshipConferenceImg,
    width: 640,
    height: 478,
    alt: 'African entrepreneurs and an experienced mentor engaged in an open mentorship and networking discussion at a bright modern conference venue',
  },
} as const;

interface EditorialPhotoProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
  fallbackLabel?: string;
}

export function EditorialPhoto({
  src,
  alt,
  width,
  height,
  className = '',
  imgClassName = '',
  priority = false,
  fallbackLabel,
}: EditorialPhotoProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-2 bg-[#0B1F44] text-white p-6 text-center ${className}`}
      >
        <ImageIcon className="h-7 w-7 text-[#FCA311]" aria-hidden="true" />
        {fallbackLabel && (
          <span className="font-display text-sm font-bold text-white/90">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#0B1F44]/10 ${className}`}>
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover object-center ${imgClassName}`}
      />
    </div>
  );
}

const PHOTO_BENTO_ITEMS = [
  {
    id: 'education-spotlight',
    colSpan: 'lg:col-span-7',
    aspect: 'aspect-[16/10] sm:aspect-[16/9] lg:aspect-auto lg:min-h-[340px]',
    photo: HOMEPAGE_PHOTOS.education,
    categorySlug: 'education',
    kicker: 'Education & Learning',
    title: 'Scholarships, bursaries, and professional training',
    meta: 'Degrees, fellowships, courses & study support',
    Icon: GraduationCap,
  },
  {
    id: 'tech-spotlight',
    colSpan: 'lg:col-span-5',
    aspect: 'aspect-[4/3] lg:aspect-auto lg:min-h-[340px]',
    photo: HOMEPAGE_PHOTOS.technology,
    categorySlug: 'hackathons',
    kicker: 'Technology & Innovation',
    title: 'Hackathons, sprints, and innovation challenges',
    meta: 'Collaborative builds, coding & prototype prizes',
    Icon: Lightbulb,
  },
  {
    id: 'agriculture-spotlight',
    colSpan: 'lg:col-span-5',
    aspect: 'aspect-[4/3] lg:aspect-auto lg:min-h-[320px]',
    photo: HOMEPAGE_PHOTOS.agriculture,
    categorySlug: 'agriculture',
    kicker: 'Agriculture & Food Systems',
    title: 'Farming grants, equipment, and market access',
    meta: 'Agribusiness funding & agronomy training',
    Icon: Sprout,
  },
  {
    id: 'creative-spotlight',
    colSpan: 'lg:col-span-7',
    aspect: 'aspect-[16/10] sm:aspect-[16/9] lg:aspect-auto lg:min-h-[320px]',
    photo: HOMEPAGE_PHOTOS.creative,
    categorySlug: 'creative-industries',
    kicker: 'Creative Industries & Trades',
    title: 'Fashion, design, skilled crafts, and artisan work',
    meta: 'Studios, commissions, tools & vocational growth',
    Icon: Palette,
  },
] as const;

export function CategoryPhotoBento({
  onNavigate,
  allowedCategorySlugs = null,
}: {
  onNavigate: (path: string) => void;
  allowedCategorySlugs?: string[] | null;
}) {
  const visibleItems =
    allowedCategorySlugs !== null
      ? PHOTO_BENTO_ITEMS.filter((item) =>
          allowedCategorySlugs.includes(item.categorySlug)
        )
      : PHOTO_BENTO_ITEMS;

  if (visibleItems.length === 0) {
    return null;
  }

  return (
    <div
      aria-label="Opportunity highlights by field"
      className="grid gap-4 sm:gap-5 md:grid-cols-2 lg:grid-cols-12"
    >
      {visibleItems.map((item) => {
        const Icon = item.Icon;
        const spanClass =
          allowedCategorySlugs !== null ? 'lg:col-span-6' : item.colSpan;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() =>
              onNavigate(`/explore?category=${encodeURIComponent(item.categorySlug)}`)
            }
            className={`${spanClass} ${item.aspect} group relative overflow-hidden rounded-2xl border border-hairline bg-[#0B1F44] text-left cursor-pointer shadow-[0_8px_24px_-16px_rgba(11,31,68,0.28)] hover:border-[#4B6CB7]`}
          >
            <EditorialPhoto
              src={item.photo.src}
              alt={item.photo.alt}
              width={item.photo.width}
              height={item.photo.height}
              fallbackLabel={item.kicker}
              className="absolute inset-0 h-full w-full"
            />

            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#0B1F44]/90 via-[#0B1F44]/35 to-transparent group-hover:from-[#0B1F44]/95"
            />

            <div className="relative z-10 flex h-full flex-col justify-between p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[#0B1F44]/85 text-[#FCA311]">
                  <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <ArrowUpRight
                  className="h-5 w-5 shrink-0 text-white/80 group-hover:text-[#FCA311]"
                  aria-hidden="true"
                />
              </div>

              <div className="space-y-1.5 pt-16 sm:pt-20">
                <p className="text-sm font-semibold text-[#FCA311]">
                  {item.kicker}
                </p>
                <h3 className="font-display text-lg font-extrabold leading-snug text-white sm:text-xl">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-slate-200">
                  {item.meta}
                </p>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
