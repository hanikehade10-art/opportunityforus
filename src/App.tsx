/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  Compass,
  GraduationCap,
  HeartHandshake,
  Lightbulb,
  Palette,
  Rocket,
  Search,
  ShieldCheck,
  Sprout,
  Trophy,
  Users,
  Wrench,
} from 'lucide-react';
import {
  AUDIENCE_GROUPS,
  AudienceGroup,
  CATEGORIES,
  CategoryItem,
} from './data/homepageContent';
import { Header, ModalIntent } from './components/Header';
import { Footer } from './components/Footer';
import { ActionNoticeModal } from './components/ActionNoticeModal';
import { OpportunityCard } from './components/OpportunityCard';
import { BackButton } from './components/BackButton';
import { OpportunityCardSkeleton } from './components/Skeletons';
import { ExplorePage } from './pages/ExplorePage';
import { OpportunityDetailPage } from './pages/OpportunityDetailPage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { AuthCallbackPage } from './pages/AuthCallbackPage';
import { DashboardPage } from './pages/DashboardPage';
import { AccountPage } from './pages/AccountPage';
import { SavedOpportunitiesPage } from './pages/SavedOpportunitiesPage';
import { AdminPage } from './pages/AdminPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { FaqPage } from './pages/FaqPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { TermsPage } from './pages/TermsPage';
import { ForOrganisationsPage } from './pages/ForOrganisationsPage';
import {
  HeroFloatingCards,
  LiveCountersStrip,
} from './components/HomepageShowcase';
import {
  CategoryPhotoBento,
  EditorialPhoto,
  HOMEPAGE_PHOTOS,
} from './components/EditorialPhoto';
import {
  HomepageFaqSection,
  HomepageIntroPreloader,
  ScrollProgressTimeline,
  ScrollScaleJoinCard,
  shouldShowHomepageIntro,
  StaggerCard,
  useHomepageMotionCaps,
} from './components/HomepageAnimations';
import { useAuth } from './context/AuthContext';
import { HighlightsResponse } from './types/opportunity';

function CategoryIcon({ name }: { name: CategoryItem['iconName'] }) {
  const props = { className: 'h-5 w-5 text-current shrink-0', 'aria-hidden': true as const };
  switch (name) {
    case 'GraduationCap':
      return <GraduationCap {...props} />;
    case 'Banknote':
      return <Banknote {...props} />;
    case 'Briefcase':
      return <Briefcase {...props} />;
    case 'BookOpen':
      return <BookOpen {...props} />;
    case 'Trophy':
      return <Trophy {...props} />;
    case 'Building2':
      return <Building2 {...props} />;
    case 'Rocket':
      return <Rocket {...props} />;
    case 'Wrench':
      return <Wrench {...props} />;
    case 'Sprout':
      return <Sprout {...props} />;
    case 'Palette':
      return <Palette {...props} />;
    case 'HeartHandshake':
      return <HeartHandshake {...props} />;
    case 'Compass':
      return <Compass {...props} />;
    case 'Lightbulb':
      return <Lightbulb {...props} />;
  }
}

const AUDIENCE_ACCENTS: Record<
  AudienceGroup['id'],
  { iconBox: string; iconColor: string }
> = {
  'students-and-learners': {
    iconBox: 'bg-[#0B1F44]',
    iconColor: 'text-white',
  },
  'graduates-and-job-seekers': {
    iconBox: 'bg-[#EEF2FA] border border-[#4B6CB7]/25',
    iconColor: 'text-[#4B6CB7]',
  },
  'entrepreneurs-and-business-owners': {
    iconBox: 'bg-[#FCA311]',
    iconColor: 'text-[#0B1F44]',
  },
  'artisans-and-skilled-workers': {
    iconBox: 'bg-[#F1F5F9] border border-[#E2E8F0]',
    iconColor: 'text-[#0B1F44]',
  },
  'farmers-and-agricultural-workers': {
    iconBox: 'bg-[#EEF2FA] border border-[#4B6CB7]/25',
    iconColor: 'text-[#0B1F44]',
  },
  'creative-and-entertainment-professionals': {
    iconBox: 'bg-[#0B1F44]',
    iconColor: 'text-[#FCA311]',
  },
  'community-members-and-individuals': {
    iconBox: 'bg-[#4B6CB7]',
    iconColor: 'text-white',
  },
  'organisations-and-providers': {
    iconBox: 'bg-[#F1F5F9] border border-[#E2E8F0]',
    iconColor: 'text-[#4B6CB7]',
  },
};

function AudienceIcon({
  name,
  className = 'text-primary',
}: {
  name: AudienceGroup['iconName'];
  className?: string;
}) {
  const props = { className: `h-4.5 w-4.5 shrink-0 ${className}`, 'aria-hidden': true as const };
  switch (name) {
    case 'BookOpen':
      return <BookOpen {...props} />;
    case 'Briefcase':
      return <Briefcase {...props} />;
    case 'Rocket':
      return <Rocket {...props} />;
    case 'Wrench':
      return <Wrench {...props} />;
    case 'Sprout':
      return <Sprout {...props} />;
    case 'Palette':
      return <Palette {...props} />;
    case 'Users':
      return <Users {...props} />;
    case 'Building2':
      return <Building2 {...props} />;
  }
}

interface RouteState {
  pathname: string;
  search: string;
}

function readLocation(): RouteState {
  return {
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
  };
}

function readInitialDepth(): number {
  const existing = (window.history.state as { ofuDepth?: unknown } | null)?.ofuDepth;
  if (typeof existing === 'number' && existing >= 0) {
    return existing;
  }
  window.history.replaceState({ ofuDepth: 0 }, '', window.location.href);
  return 0;
}

export default function App() {
  const { passwordRecoveryReady, isVerified } = useAuth();
  const motionCaps = useHomepageMotionCaps();
  const [route, setRoute] = useState<RouteState>(readLocation);
  const [historyDepth, setHistoryDepth] = useState<number>(readInitialDepth);
  const historyDepthRef = useRef<number>(historyDepth);
  const [navDirection, setNavDirection] = useState<'forward' | 'back'>('forward');
  const [searchInput, setSearchInput] = useState('');
  const [activeModal, setActiveModal] = useState<ModalIntent | null>(null);

  const [highlights, setHighlights] = useState<HighlightsResponse | null>(null);
  const [highlightsLoading, setHighlightsLoading] = useState(true);
  const [highlightsError, setHighlightsError] = useState(false);

  const [heroEntered, setHeroEntered] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const isHomeInitial = (window.location.pathname || '/') === '/';
    if (!isHomeInitial) return true;
    return !shouldShowHomepageIntro(motionCaps);
  });

  const handleIntroOpening = useCallback(() => {
    setHeroEntered(true);
  }, []);

  // Safety fallback so hero elements are never trapped invisible
  useEffect(() => {
    if (heroEntered) return;
    const timer = window.setTimeout(() => setHeroEntered(true), 3200);
    return () => window.clearTimeout(timer);
  }, [heroEntered]);

  // Ensure hero shows immediately when navigating back to homepage or when reduced motion is enabled
  useEffect(() => {
    if (motionCaps.disableMotion && !heroEntered) {
      setHeroEntered(true);
    }
  }, [motionCaps.disableMotion, heroEntered]);

  useEffect(() => {
    historyDepthRef.current = historyDepth;
  }, [historyDepth]);

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const stateDepth = (event.state as { ofuDepth?: unknown } | null)?.ofuDepth;
      const nextDepth =
        typeof stateDepth === 'number' && stateDepth >= 0 ? stateDepth : 0;
      setNavDirection(nextDepth < historyDepthRef.current ? 'back' : 'forward');
      historyDepthRef.current = nextDepth;
      setHistoryDepth(nextDepth);
      setRoute(readLocation());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback(
    (target: string, direction: 'forward' | 'back' = 'forward') => {
      const [pathWithQuery, hash] = target.split('#');
      const cleanPathWithQuery = pathWithQuery || '/';
      const url = new URL(cleanPathWithQuery, window.location.origin);
      const currentFull = `${window.location.pathname || '/'}${window.location.search || ''}`;
      const nextFull = `${url.pathname}${url.search}`;

      setNavDirection(direction);

      if (nextFull !== currentFull || Boolean(hash)) {
        const nextDepth = historyDepthRef.current + 1;
        window.history.pushState({ ofuDepth: nextDepth }, '', target);
        historyDepthRef.current = nextDepth;
        setHistoryDepth(nextDepth);
      }

      setRoute({ pathname: url.pathname, search: url.search });

      if (hash) {
        setTimeout(() => {
          const el = document.getElementById(hash);
          el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 40);
      } else {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    []
  );

  const replaceRoute = useCallback((target: string) => {
    const url = new URL(target || '/', window.location.origin);
    window.history.replaceState(
      { ofuDepth: historyDepthRef.current },
      '',
      `${url.pathname}${url.search}${url.hash}`
    );
    setRoute({ pathname: url.pathname, search: url.search });
  }, []);

  const handleBack = useCallback(() => {
    setNavDirection('back');
    if (historyDepthRef.current > 0) {
      window.history.back();
    } else {
      navigate('/', 'back');
    }
  }, [navigate]);

  // Route password recovery or email verification callbacks automatically if landed on root
  useEffect(() => {
    const hashParams = new URLSearchParams(
      window.location.hash.startsWith('#')
        ? window.location.hash.slice(1)
        : ''
    );
    const searchParams = new URLSearchParams(route.search);
    const typeParam = hashParams.get('type') || searchParams.get('type');

    if (
      (passwordRecoveryReady || typeParam === 'recovery') &&
      route.pathname !== '/reset-password'
    ) {
      navigate('/reset-password');
      return;
    }

    if (
      route.pathname === '/' &&
      (searchParams.has('code') ||
        hashParams.has('access_token') ||
        hashParams.has('error') ||
        searchParams.has('error'))
    ) {
      navigate(`/auth/callback${route.search}${window.location.hash}`);
    }
  }, [navigate, passwordRecoveryReady, route.pathname, route.search]);

  // Keep page titles accurate during client-side navigation
  useEffect(() => {
    if (route.pathname === '/') {
      document.title = 'OpportunityForUs (OFU) — Opportunities Without Limits.';
    } else if (
      route.pathname === '/explore' ||
      route.pathname.startsWith('/categories/')
    ) {
      document.title = 'Explore Opportunities — OpportunityForUs (OFU)';
    } else if (route.pathname === '/categories') {
      document.title = 'All 13 Categories — OpportunityForUs (OFU)';
    } else if (route.pathname === '/about') {
      document.title = 'About & Trust — OpportunityForUs (OFU)';
    } else if (route.pathname === '/contact') {
      document.title = 'Contact — OpportunityForUs (OFU)';
    } else if (route.pathname === '/faq') {
      document.title = 'FAQ — OpportunityForUs (OFU)';
    } else if (route.pathname === '/privacy') {
      document.title = 'Privacy Policy — OpportunityForUs (OFU)';
    } else if (route.pathname === '/terms') {
      document.title = 'Terms of Use — OpportunityForUs (OFU)';
    } else if (
      route.pathname === '/for-organisations' ||
      route.pathname === '/post-opportunity' ||
      route.pathname === '/submit'
    ) {
      document.title = 'For Organisations — OpportunityForUs (OFU)';
    } else if (route.pathname === '/login') {
      document.title = 'Log in — OpportunityForUs (OFU)';
    } else if (route.pathname === '/signup') {
      document.title = 'Create Account — OpportunityForUs (OFU)';
    } else if (route.pathname === '/forgot-password') {
      document.title = 'Reset Password — OpportunityForUs (OFU)';
    } else if (route.pathname === '/reset-password') {
      document.title = 'Choose New Password — OpportunityForUs (OFU)';
    } else if (route.pathname === '/verify-email') {
      document.title = 'Verify Email — OpportunityForUs (OFU)';
    } else if (route.pathname === '/dashboard') {
      document.title = 'Dashboard — OpportunityForUs (OFU)';
    } else if (route.pathname === '/saved') {
      document.title = 'Saved Opportunities — OpportunityForUs (OFU)';
    } else if (
      route.pathname === '/account' ||
      route.pathname === '/profile'
    ) {
      document.title = 'Profile & Account — OpportunityForUs (OFU)';
    } else if (
      route.pathname === '/admin' ||
      route.pathname.startsWith('/admin/')
    ) {
      document.title = 'Admin — OpportunityForUs (OFU)';
    }
  }, [route.pathname]);

  // Fetch real published Featured & Latest records + live active categories
  useEffect(() => {
    if (route.pathname !== '/' && route.pathname !== '/categories') return;
    let cancelled = false;
    setHighlightsLoading(true);
    setHighlightsError(false);

    fetch('/api/opportunities/highlights')
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed');
        return (await res.json()) as HighlightsResponse;
      })
      .then((json) => {
        if (!cancelled) {
          setHighlights(json);
          setHighlightsLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHighlightsError(true);
          setHighlightsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [route.pathname]);

  const handleHeroSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const q = searchInput.trim();
    navigate(q ? `/explore?q=${encodeURIComponent(q)}` : '/explore');
  };

  const normalizedPath =
    route.pathname.length > 1 ? route.pathname.replace(/\/+$/, '') : '/';
  const detailMatch = normalizedPath.match(/^\/opportunities\/([^/]+)$/);
  const detailSlug = detailMatch ? decodeURIComponent(detailMatch[1]) : null;
  const categorySlugMatch = normalizedPath.match(/^\/categories\/([^/]+)$/);
  const categoryPageSlug = categorySlugMatch
    ? decodeURIComponent(categorySlugMatch[1])
    : null;
  const isExplore = normalizedPath === '/explore';
  const isCategoriesIndex = normalizedPath === '/categories';
  const isAbout = normalizedPath === '/about';
  const isContact = normalizedPath === '/contact';
  const isFaq = normalizedPath === '/faq';
  const isPrivacy = normalizedPath === '/privacy';
  const isTerms = normalizedPath === '/terms';
  const isForOrganisations =
    normalizedPath === '/for-organisations' ||
    normalizedPath === '/post-opportunity' ||
    normalizedPath === '/submit';
  const isLogin = normalizedPath === '/login';
  const isSignup = normalizedPath === '/signup';
  const isForgotPassword = normalizedPath === '/forgot-password';
  const isResetPassword = normalizedPath === '/reset-password';
  const isVerifyEmail = normalizedPath === '/verify-email';
  const isAuthCallback = normalizedPath === '/auth/callback';
  const isDashboard = normalizedPath === '/dashboard';
  const isSaved = normalizedPath === '/saved';
  const isAccount = normalizedPath === '/account' || normalizedPath === '/profile';
  const isAdminRoute =
    normalizedPath === '/admin' || normalizedPath.startsWith('/admin/');
  const isHome = normalizedPath === '/';
  const hasPreviousPage = historyDepth > 0;

  const categoryIconMap = new Map(CATEGORIES.map((c) => [c.id, c.iconName]));
  const displayCategories: CategoryItem[] =
    highlights?.categories && highlights.categories.length > 0
      ? highlights.categories.map((cat) => ({
          id: cat.slug,
          name: cat.name,
          description: cat.description,
          iconName: categoryIconMap.get(cat.slug) ?? 'Lightbulb',
        }))
      : CATEGORIES;

  const categoryExploreQuery = categoryPageSlug
    ? (() => {
        const sp = new URLSearchParams(route.search);
        sp.set('category', categoryPageSlug);
        return `?${sp.toString()}`;
      })()
    : route.search;

  return (
    <div id="top" className="min-h-screen flex flex-col bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[var(--radius-control)] focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-ink"
      >
        Skip to main content
      </a>

      <Header
        currentPath={normalizedPath}
        onNavigate={navigate}
        onOpenIntent={setActiveModal}
        disableBlur={motionCaps.disableBlur}
      />

      <main id="main-content" className="flex-1">
        <div
          key={normalizedPath}
          className={navDirection === 'back' ? 'ofu-page-back' : 'ofu-page-enter'}
        >
        {detailSlug ? (
          <OpportunityDetailPage
            slug={detailSlug}
            hasPreviousPage={hasPreviousPage}
            onBack={handleBack}
            onNavigate={navigate}
          />
        ) : isExplore || categoryPageSlug ? (
          <ExplorePage
            queryString={categoryExploreQuery}
            hasPreviousPage={hasPreviousPage}
            onBack={handleBack}
            onNavigate={navigate}
            onReplaceRoute={replaceRoute}
          />
        ) : isLogin ? (
          <LoginPage
            queryString={route.search}
            hasPreviousPage={hasPreviousPage}
            onBack={handleBack}
            onNavigate={navigate}
          />
        ) : isSignup ? (
          <SignupPage
            hasPreviousPage={hasPreviousPage}
            onBack={handleBack}
            onNavigate={navigate}
          />
        ) : isForgotPassword ? (
          <ForgotPasswordPage
            hasPreviousPage={hasPreviousPage}
            onBack={handleBack}
            onNavigate={navigate}
          />
        ) : isResetPassword ? (
          <ResetPasswordPage
            hasPreviousPage={hasPreviousPage}
            onBack={handleBack}
            onNavigate={navigate}
          />
        ) : isVerifyEmail ? (
          <VerifyEmailPage
            hasPreviousPage={hasPreviousPage}
            onBack={handleBack}
            onNavigate={navigate}
          />
        ) : isAuthCallback ? (
          <AuthCallbackPage
            hasPreviousPage={hasPreviousPage}
            onBack={handleBack}
            onNavigate={navigate}
          />
        ) : isDashboard ? (
          <DashboardPage
            hasPreviousPage={hasPreviousPage}
            onBack={handleBack}
            onNavigate={navigate}
          />
        ) : isSaved ? (
          <SavedOpportunitiesPage
            hasPreviousPage={hasPreviousPage}
            onBack={handleBack}
            onNavigate={navigate}
          />
        ) : isAccount ? (
          <AccountPage
            hasPreviousPage={hasPreviousPage}
            onBack={handleBack}
            onNavigate={navigate}
          />
        ) : isAdminRoute ? (
          <AdminPage
            hasPreviousPage={hasPreviousPage}
            onBack={handleBack}
            onNavigate={navigate}
          />
        ) : isCategoriesIndex ? (
          <div className="bg-canvas min-h-[70vh]">
            <section className="surface-primary ofu-navy-band text-white">
              <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 space-y-5">
                <div className="[&_button]:text-slate-200 [&_button]:hover:text-white [&_button]:hover:bg-white/10 [&_button]:border-white/25 [&_button]:bg-white/5">
                  <BackButton hasPreviousPage={hasPreviousPage} onBack={handleBack} />
                </div>
                <div className="max-w-2xl space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#FCA311]">
                    Explore by Field
                  </p>
                  <h1 className="font-display text-3xl font-extrabold text-white sm:text-4xl">
                    All Opportunity Categories ({displayCategories.length})
                  </h1>
                  <p className="text-sm leading-relaxed text-slate-200 sm:text-base">
                    Browse every area on OpportunityForUs—from skilled trades,
                    agriculture, and creative industries to hackathons,
                    competitions, education, work, funding, and community impact.
                  </p>
                </div>
              </div>
            </section>

            <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {displayCategories.map((category, idx) => (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() =>
                      navigate(
                        `/explore?category=${encodeURIComponent(category.id)}`
                      )
                    }
                    className={`ofu-card-interactive ofu-card-enter ${
                      idx % 4 === 1
                        ? 'ofu-stagger-1'
                        : idx % 4 === 2
                          ? 'ofu-stagger-2'
                          : idx % 4 === 3
                            ? 'ofu-stagger-3'
                            : ''
                    } flex flex-col items-start justify-between rounded-[var(--radius-card)] border border-hairline bg-white p-5 sm:p-6 text-left space-y-3 cursor-pointer group hover:border-[#4B6CB7] shadow-[0_1px_2px_rgba(11,31,68,0.03)]`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center gap-3.5">
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-control)] bg-[#EEF2FA] text-[#4B6CB7] transition-colors group-hover:bg-[#0B1F44] group-hover:text-white">
                          <CategoryIcon name={category.iconName} />
                        </span>
                        <h2 className="font-display text-base font-bold text-[#0B1F44] group-hover:text-[#4B6CB7] transition-colors">
                          {category.name}
                        </h2>
                      </div>
                      <p className="text-sm leading-relaxed text-ink-muted">
                        {category.description}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B6CB7] group-hover:text-[#0B1F44]">
                      <span>Explore {category.name}</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : isAbout ? (
          <AboutPage
            hasPreviousPage={hasPreviousPage}
            onBack={handleBack}
            onNavigate={navigate}
          />
        ) : isContact ? (
          <ContactPage
            hasPreviousPage={hasPreviousPage}
            onBack={handleBack}
            onNavigate={navigate}
          />
        ) : isFaq ? (
          <FaqPage
            hasPreviousPage={hasPreviousPage}
            onBack={handleBack}
            onNavigate={navigate}
          />
        ) : isPrivacy ? (
          <PrivacyPage
            hasPreviousPage={hasPreviousPage}
            onBack={handleBack}
            onNavigate={navigate}
          />
        ) : isTerms ? (
          <TermsPage
            hasPreviousPage={hasPreviousPage}
            onBack={handleBack}
            onNavigate={navigate}
          />
        ) : isForOrganisations ? (
          <ForOrganisationsPage
            hasPreviousPage={hasPreviousPage}
            onBack={handleBack}
            onNavigate={navigate}
          />
        ) : !isHome ? (
          <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
            <BackButton hasPreviousPage={hasPreviousPage} onBack={handleBack} />
            <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 sm:p-8 space-y-4">
              <h1 className="text-2xl font-semibold text-primary">
                Page not found
              </h1>
              <p className="text-sm leading-relaxed text-ink-muted">
                The page you requested could not be found. You can return to the
                previous page, go to the homepage, or explore published
                opportunities.
              </p>
              <a
                href="/explore"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/explore');
                }}
                className="ofu-btn-interactive inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-sm font-bold text-ink hover:bg-accent-hover"
              >
                Explore Opportunities
              </a>
            </div>
          </div>
        ) : (
          <div
            data-ofu-lite={motionCaps.disableMotion ? 'true' : undefined}
            data-ofu-noblur={motionCaps.disableBlur ? 'true' : undefined}
          >
            {/* 1. 3D Brand Entrance Preloader (Midnight Navy + Gold) */}
            <HomepageIntroPreloader
              caps={motionCaps}
              onOpening={handleIntroOpening}
            />

            {/* 2. Monumental Midnight Navy Hero */}
            <section
              aria-labelledby="hero-heading"
              className="surface-primary ofu-navy-grid text-white pt-24 pb-12 sm:pt-28 sm:pb-16 lg:pt-32 lg:pb-20 overflow-x-clip"
            >
              <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10 lg:space-y-12">
                <div className="grid gap-8 lg:grid-cols-12 lg:items-stretch lg:gap-10">
                  <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                    <p
                      className={`text-sm font-medium text-slate-200 flex items-center gap-2.5 ${
                        heroEntered ? 'ofu-hero-eyebrow-enter' : 'ofu-hero-pending'
                      }`}
                    >
                      <span aria-hidden="true" className="inline-block h-0.5 w-6 rounded-full bg-[#FCA311]" />
                      <span>Built in Nigeria. Open to everyone. Designed for global impact.</span>
                    </p>

                    <div className="overflow-hidden py-1 -my-1">
                      <h1
                        id="hero-heading"
                        className={`font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.5rem] ${
                          heroEntered ? 'ofu-hero-mask-line' : 'ofu-hero-pending'
                        }`}
                      >
                        Discover Opportunities.{' '}
                        <span className="text-[#FCA311]">Unlock Your Potential.</span>
                      </h1>
                    </div>

                    <p
                      className={`max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg ${
                        heroEntered ? 'ofu-hero-body-enter' : 'ofu-hero-pending'
                      }`}
                    >
                      Find scholarships, jobs, grants, training, competitions,
                      business funding, and more—all in one place. Open to
                      students, graduates, entrepreneurs, artisans, creatives,
                      professionals, and everyone ready to grow.
                    </p>

                    {/* Prominent Opportunity Search */}
                    <form
                      onSubmit={handleHeroSearch}
                      role="search"
                      aria-label="Search opportunities"
                      className={`pt-1 ${
                        heroEntered ? 'ofu-hero-search-enter' : 'ofu-hero-pending'
                      }`}
                    >
                      <label htmlFor="hero-search-input" className="sr-only">
                        Search opportunities by keyword, skill, trade, category, or country
                      </label>
                      <div className="flex flex-col gap-2.5 rounded-xl bg-white p-2 shadow-[0_20px_44px_-18px_rgba(0,0,0,0.45)] sm:flex-row sm:items-center">
                        <div className="relative flex-1">
                          <Search
                            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                            aria-hidden="true"
                          />
                          <input
                            id="hero-search-input"
                            type="search"
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Search scholarships, jobs, grants, skills, or countries..."
                            className="min-h-11 w-full rounded-lg border border-transparent bg-transparent pl-10 pr-4 text-sm font-medium text-[#0B1F44] placeholder:text-slate-500 focus:border-slate-200 focus:bg-slate-50 focus:outline-none"
                          />
                        </div>
                        <button
                          type="submit"
                          className="ofu-home-btn-tap inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#0B1F44] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#071633] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <span>Search</span>
                        </button>
                      </div>
                    </form>

                    {/* Primary & Secondary Actions */}
                    <div
                      className={`flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center ${
                        heroEntered ? 'ofu-hero-actions-enter' : 'ofu-hero-pending'
                      }`}
                    >
                      <a
                        href="/explore"
                        onClick={(e) => {
                          e.preventDefault();
                          navigate('/explore');
                        }}
                        className="ofu-home-btn-tap group inline-flex min-h-12 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[#FCA311] px-6 py-3 text-sm font-bold text-[#0B1F44] hover:bg-[#E5920A] whitespace-nowrap shadow-sm"
                      >
                        <span>Explore Opportunities</span>
                        <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
                      </a>

                      <a
                        href={isVerified ? '/dashboard' : '/signup'}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(isVerified ? '/dashboard' : '/signup');
                        }}
                        className="ofu-home-btn-tap inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] border border-white/30 bg-white/10 px-6 py-3 text-sm font-semibold text-white hover:bg-white/20 whitespace-nowrap"
                      >
                        {isVerified ? 'Go to Dashboard' : 'Join OpportunityForUs'}
                      </a>

                      <button
                        type="button"
                        onClick={() => navigate('/for-organisations')}
                        className="inline-flex min-h-11 items-center justify-center px-3 py-2 text-sm font-medium text-slate-200 underline underline-offset-4 decoration-[#FCA311]/70 hover:text-white whitespace-nowrap cursor-pointer"
                      >
                        Post an Opportunity
                      </button>
                    </div>
                  </div>

                  {/* Right column: Featured editorial hero photograph */}
                  <div
                    className={`lg:col-span-6 flex flex-col ${
                      heroEntered ? 'ofu-hero-card-land' : 'ofu-hero-pending'
                    }`}
                  >
                    <div className="relative flex-1 min-h-[260px] sm:min-h-[340px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-white/15 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.55)] bg-[#071633]">
                      <EditorialPhoto
                        src={HOMEPAGE_PHOTOS.hero.src}
                        alt={HOMEPAGE_PHOTOS.hero.alt}
                        priority
                        fallbackLabel="OpportunityForUs"
                        className="absolute inset-0 h-full w-full"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0B1F44]/75 via-[#0B1F44]/25 to-transparent"
                      />
                    </div>
                  </div>
                </div>

                {/* Balanced 4-column opportunity pathways strip below hero split */}
                <HeroFloatingCards
                  onNavigate={navigate}
                  entered={heroEntered}
                />
              </div>
            </section>

            {/* 3. Live Directory Counters (White) */}
            <LiveCountersStrip
              stats={highlights?.stats}
              loading={highlightsLoading}
              limitMotion={motionCaps.disableMotion}
            />

            {/* 4. Popular Opportunity Categories (Ivory) */}
            <section
              id="categories"
              aria-labelledby="categories-heading"
              className="border-b border-hairline bg-canvas"
            >
              <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 space-y-10">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="max-w-2xl space-y-2">
                    <h2
                      id="categories-heading"
                      className="text-3xl font-extrabold text-primary sm:text-4xl"
                    >
                      Popular opportunity categories
                    </h2>
                    <p className="text-base leading-relaxed text-ink-muted">
                      Browse {displayCategories.length} active areas spanning
                      scholarships, funding, careers, skilled trades, agriculture,
                      creative industries, competitions, and community impact.
                    </p>
                  </div>
                  <a
                    href="/categories"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/categories');
                    }}
                    className="group inline-flex min-h-10 items-center gap-1.5 self-start text-sm font-semibold text-[#4B6CB7] hover:text-[#0B1F44] whitespace-nowrap"
                  >
                    <span>View all categories</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </a>
                </div>

                <CategoryPhotoBento onNavigate={navigate} />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {displayCategories.map((category, idx) => (
                    <StaggerCard
                      key={category.id}
                      index={idx}
                      caps={motionCaps}
                      className="h-full"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            `/explore?category=${encodeURIComponent(category.id)}`
                          )
                        }
                        className="ofu-home-card-tap flex h-full w-full flex-col items-start justify-between rounded-[var(--radius-card)] border border-hairline bg-white p-5 sm:p-6 text-left space-y-3 cursor-pointer group shadow-[0_1px_2px_rgba(11,31,68,0.03)]"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center gap-3.5">
                            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[#EEF2FA] text-[#4B6CB7] transition-colors group-hover:bg-[#0B1F44] group-hover:text-white">
                              <CategoryIcon name={category.iconName} />
                            </span>
                            <h3 className="font-display text-base font-bold text-[#0B1F44] group-hover:text-[#4B6CB7] transition-colors">
                              {category.name}
                            </h3>
                          </div>
                          <p className="text-sm leading-relaxed text-ink-muted">
                            {category.description}
                          </p>
                        </div>
                      </button>
                    </StaggerCard>
                  ))}
                </div>
              </div>
            </section>

            {/* 5. Featured & Recently Added Opportunities (White) */}
            <section
              id="opportunities"
              aria-labelledby="opportunities-heading"
              className="border-b border-hairline bg-white"
            >
              <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 space-y-12">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <div className="space-y-2 max-w-2xl">
                    <h2
                      id="opportunities-heading"
                      className="text-3xl font-extrabold text-primary sm:text-4xl"
                    >
                      Featured &amp; recently added
                    </h2>
                    <p className="text-base leading-relaxed text-ink-muted">
                      Real published listings from the OpportunityForUs directory,
                      with clear dates, eligibility, and direct official links.
                    </p>
                  </div>

                  <a
                    href="/explore"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/explore');
                    }}
                    className="ofu-home-btn-tap group inline-flex h-11 items-center gap-2 self-start rounded-[var(--radius-control)] border border-hairline bg-canvas px-5 text-sm font-semibold text-primary hover:border-[#4B6CB7] hover:bg-white whitespace-nowrap"
                  >
                    <span>Explore all listings</span>
                    <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 text-[#4B6CB7]" aria-hidden="true" />
                  </a>
                </div>

                {highlightsLoading ? (
                  <div
                    role="status"
                    aria-label="Loading featured and latest opportunities"
                    className="grid gap-6 md:grid-cols-3"
                  >
                    <span className="sr-only">Loading featured and latest opportunities...</span>
                    <OpportunityCardSkeleton />
                    <OpportunityCardSkeleton />
                    <OpportunityCardSkeleton />
                  </div>
                ) : highlightsError ? (
                  <div className="rounded-[var(--radius-card)] border border-hairline bg-canvas p-6 text-sm text-ink-muted">
                    Published opportunities are temporarily unavailable. Please try
                    visiting{' '}
                    <a
                      href="/explore"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate('/explore');
                      }}
                      className="font-semibold text-[#4B6CB7] underline underline-offset-4"
                    >
                      Explore Opportunities
                    </a>
                    .
                  </div>
                ) : !highlights ||
                  (highlights.featured.length === 0 &&
                    highlights.latest.length === 0) ? (
                  <div className="rounded-[var(--radius-card)] border border-hairline bg-canvas p-6 text-sm text-ink">
                    Published opportunities will appear here soon.
                  </div>
                ) : (
                  <div className="space-y-12">
                    {highlights.featured.length > 0 && (
                      <div className="space-y-5">
                        <h3 className="font-display text-xl font-bold text-[#0B1F44]">
                          Featured opportunities
                        </h3>
                        <div className="grid gap-6 md:grid-cols-3">
                          {highlights.featured.map((item, idx) => (
                            <StaggerCard
                              key={item.id}
                              index={idx}
                              caps={motionCaps}
                              className="h-full"
                            >
                              <OpportunityCard
                                opportunity={item}
                                onNavigate={navigate}
                                className="h-full"
                              />
                            </StaggerCard>
                          ))}
                        </div>
                      </div>
                    )}

                    {highlights.latest.length > 0 && (
                      <div className="space-y-5">
                        <h3 className="font-display text-xl font-bold text-[#0B1F44]">
                          Recently added
                        </h3>
                        <div className="grid gap-6 md:grid-cols-3">
                          {highlights.latest.map((item, idx) => (
                            <StaggerCard
                              key={item.id}
                              index={idx}
                              caps={motionCaps}
                              className="h-full"
                            >
                              <OpportunityCard
                                opportunity={item}
                                onNavigate={navigate}
                                className="h-full"
                              />
                            </StaggerCard>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* 6. How OpportunityForUs Works (Midnight Navy Dark Band) */}
            <ScrollProgressTimeline caps={motionCaps} />

            {/* 7. Who OpportunityForUs Serves (Ivory) */}
            <section
              id="audiences"
              aria-labelledby="audiences-heading"
              className="border-b border-hairline bg-canvas"
            >
              <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 space-y-10">
                <div className="max-w-3xl space-y-3">
                  <h2
                    id="audiences-heading"
                    className="text-3xl font-extrabold text-primary sm:text-4xl"
                  >
                    Built for everyone seeking progress
                  </h2>
                  <p className="text-base leading-relaxed text-ink-muted">
                    OpportunityForUs welcomes people from every background.
                    Education history, qualifications, profession, skill level,
                    financial status, or location never determine whether this
                    platform is meant for you.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {AUDIENCE_GROUPS.map((group, idx) => {
                    const accent = AUDIENCE_ACCENTS[group.id] ?? {
                      iconBox: 'bg-[#EEF2FA]',
                      iconColor: 'text-[#4B6CB7]',
                    };
                    return (
                      <StaggerCard
                        key={group.id}
                        index={idx}
                        caps={motionCaps}
                        className="h-full"
                      >
                        <article className="ofu-home-card-tap flex h-full flex-col justify-between rounded-[var(--radius-card)] border border-hairline bg-white p-5 space-y-4 shadow-[0_1px_2px_rgba(11,31,68,0.03)]">
                          <div className="space-y-3">
                            <span
                              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] ${accent.iconBox}`}
                            >
                              <AudienceIcon
                                name={group.iconName}
                                className={accent.iconColor}
                              />
                            </span>
                            <h3 className="font-display text-base font-bold text-[#0B1F44] leading-snug">
                              {group.title}
                            </h3>
                            <p className="text-sm leading-relaxed text-ink-muted">
                              {group.summary}
                            </p>
                          </div>
                          <p className="border-t border-hairline pt-3 text-xs font-medium leading-relaxed text-[#4B6CB7]">
                            {group.examples}
                          </p>
                        </article>
                      </StaggerCard>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 8. Trust, Credibility & Verification (White) */}
            <section
              id="trust"
              aria-labelledby="trust-heading"
              className="border-b border-hairline bg-white"
            >
              <div
                id="about-ofu"
                className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8"
              >
                <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
                  <div className="lg:col-span-5 space-y-4">
                    <h2
                      id="trust-heading"
                      className="text-3xl font-extrabold text-primary sm:text-4xl"
                    >
                      Why users trust OpportunityForUs
                    </h2>
                    <p className="text-base leading-relaxed text-ink-muted">
                      Every published listing shows its official source, real
                      opening and closing dates, plain-language eligibility, and
                      direct application link.
                    </p>
                    <p className="text-sm leading-relaxed text-ink-muted">
                      <strong className="text-primary">
                        Verification means a human review, not a blind guarantee.
                      </strong>{' '}
                      A verified badge is applied only after an administrator
                      checks supporting evidence. Payment or automated scripts
                      can never mark a listing verified.
                    </p>
                    <div className="pt-2">
                      <EditorialPhoto
                        src={HOMEPAGE_PHOTOS.trust.src}
                        alt={HOMEPAGE_PHOTOS.trust.alt}
                        fallbackLabel="Community mentorship & human review"
                        className="aspect-[4/3] w-full rounded-2xl border border-hairline shadow-[0_12px_30px_-18px_rgba(11,31,68,0.25)]"
                      />
                    </div>
                  </div>

                  <div className="lg:col-span-7 grid gap-4 sm:grid-cols-2">
                    <div className="ofu-card-interactive rounded-[var(--radius-card)] border border-hairline bg-canvas p-6 space-y-3">
                      <span
                        className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-control)] bg-[#EEF2FA] text-[#4B6CB7]"
                        aria-hidden="true"
                      >
                        <ShieldCheck className="h-5 w-5" />
                      </span>
                      <h3 className="font-display text-lg font-bold text-[#0B1F44]">
                        Evidence-based verification
                      </h3>
                      <p className="text-sm leading-relaxed text-ink-muted">
                        Publishing and verification are strictly separated. Only
                        reviewed listings with confirmed sources receive a badge.
                      </p>
                    </div>

                    <div className="ofu-card-interactive rounded-[var(--radius-card)] border border-hairline bg-canvas p-6 space-y-3">
                      <span
                        className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-control)] bg-[#0B1F44] text-[#FCA311]"
                        aria-hidden="true"
                      >
                        <CheckCircle2 className="h-5 w-5" />
                      </span>
                      <h3 className="font-display text-lg font-bold text-[#0B1F44]">
                        Open without barriers
                      </h3>
                      <p className="text-sm leading-relaxed text-ink-muted">
                        No degree, school name, or formal CV is ever required to
                        browse opportunities, create an account, or track deadlines.
                      </p>
                    </div>

                    <div className="ofu-card-interactive sm:col-span-2 rounded-[var(--radius-card)] border border-hairline bg-canvas p-6 flex items-start gap-4">
                      <span
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[#FCA311]/20 text-[#0B1F44]"
                        aria-hidden="true"
                      >
                        <AlertCircle className="h-5 w-5" />
                      </span>
                      <div className="space-y-1">
                        <h3 className="font-display text-lg font-bold text-[#0B1F44]">
                          Community reporting &amp; honest dates
                        </h3>
                        <p className="text-sm leading-relaxed text-ink-muted">
                          Anyone can report inaccurate, expired, or suspicious
                          listings straight from any listing page. Labels like
                          Opens soon, Open now, Closing soon, and Expired come
                          from real timestamps—never guesses.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 9. FAQ Accordion (Ivory) */}
            <HomepageFaqSection caps={motionCaps} />

            {/* 10. Strong Midnight Navy CTA Banner */}
            <ScrollScaleJoinCard
              caps={motionCaps}
              isVerified={isVerified}
              onNavigate={navigate}
              onPostOpportunity={() => navigate('/for-organisations')}
            />
          </div>
        )}
        </div>
      </main>

      <Footer onNavigate={navigate} onOpenIntent={setActiveModal} />

      <ActionNoticeModal
        intent={activeModal}
        onClose={() => setActiveModal(null)}
      />
    </div>
  );
}
