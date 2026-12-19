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
  HomepageFaqSection,
  HomepageIntroPreloader,
  ScrollProgressTimeline,
  ScrollScaleJoinCard,
  ScrollTextReveal,
  StaggerCard,
  useHomepageMotionCaps,
} from './components/HomepageAnimations';
import { useAuth } from './context/AuthContext';
import { HighlightsResponse } from './types/opportunity';

function CategoryIcon({ name }: { name: CategoryItem['iconName'] }) {
  const props = { className: 'h-5 w-5 text-primary shrink-0', 'aria-hidden': true as const };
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
  { border: string; iconBox: string; iconColor: string }
> = {
  'students-and-learners': {
    border: 'border-l-[#064e3b]',
    iconBox: 'bg-[#064e3b]',
    iconColor: 'text-surface-white',
  },
  'graduates-and-job-seekers': {
    border: 'border-l-[#1d4ed8]',
    iconBox: 'bg-[#dbeafe] border border-[#1d4ed8]/25',
    iconColor: 'text-[#1e3a8a]',
  },
  'entrepreneurs-and-business-owners': {
    border: 'border-l-[#f5a623]',
    iconBox: 'bg-[#f5a623]',
    iconColor: 'text-[#064e3b]',
  },
  'artisans-and-skilled-workers': {
    border: 'border-l-[#b45309]',
    iconBox: 'bg-[#fef3c7] border border-[#b45309]/25',
    iconColor: 'text-[#78350f]',
  },
  'farmers-and-agricultural-workers': {
    border: 'border-l-[#059669]',
    iconBox: 'bg-[#ecfdf5] border border-[#059669]/30',
    iconColor: 'text-[#064e3b]',
  },
  'creative-and-entertainment-professionals': {
    border: 'border-l-[#7e22ce]',
    iconBox: 'bg-[#f3e8ff] border border-[#7e22ce]/25',
    iconColor: 'text-[#581c87]',
  },
  'community-members-and-individuals': {
    border: 'border-l-[#0f766e]',
    iconBox: 'bg-[#ccfbf1] border border-[#0f766e]/25',
    iconColor: 'text-[#115e59]',
  },
  'organisations-and-providers': {
    border: 'border-l-[#374151]',
    iconBox: 'bg-[#e5e7eb] border border-[#374151]/25',
    iconColor: 'text-[#1f2937]',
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
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[var(--radius-control)] focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary"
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
          <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 space-y-8">
            <BackButton hasPreviousPage={hasPreviousPage} onBack={handleBack} />

            <div className="max-w-2xl space-y-2 border-b border-hairline pb-6">
              <h1 className="text-3xl font-semibold text-primary sm:text-4xl">
                All Opportunity Categories ({displayCategories.length})
              </h1>
              <p className="text-sm leading-relaxed text-ink-muted sm:text-base">
                Browse every area on OpportunityForUs—from skilled trades,
                agriculture, and creative industries to hackathons, competitions,
                education, work, funding, and community impact.
              </p>
            </div>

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
                  } flex flex-col items-start justify-between rounded-[var(--radius-card)] border border-hairline bg-card p-5 text-left space-y-3 cursor-pointer group hover:border-primary/40`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-canvas">
                        <CategoryIcon name={category.iconName} />
                      </span>
                      <h2 className="font-sans text-base font-semibold text-primary group-hover:underline underline-offset-4">
                        {category.name}
                      </h2>
                    </div>
                    <p className="text-sm leading-relaxed text-ink-muted">
                      {category.description}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                    <span>Explore {category.name}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </button>
              ))}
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
                className="ofu-btn-interactive inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-sm font-semibold text-primary hover:bg-accent-hover"
              >
                Explore Opportunities
              </a>
            </div>
          </div>
        ) : (
          <div
            data-ofu-lite={motionCaps.disableMotion ? 'true' : undefined}
            data-ofu-noblur={motionCaps.disableBlur ? 'true' : undefined}
            className="pt-16 sm:pt-20"
          >
            {/* 1. Intro preloader (homepage only, ~1s, skippable, once per visit) */}
            <HomepageIntroPreloader caps={motionCaps} />

            {/* Hero Section with floating CSS/icon opportunity cards */}
            <section
              aria-labelledby="hero-heading"
              className="border-b border-hairline bg-canvas"
            >
              <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
                <div className="grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
                  <div className="ofu-fade-in lg:col-span-7 space-y-6">
                    <p className="text-sm font-semibold text-primary">
                      Built in Nigeria. Open to everyone. Designed for global impact.
                    </p>

                    <h1
                      id="hero-heading"
                      className="text-3xl font-semibold leading-tight tracking-tight text-primary sm:text-5xl"
                    >
                      Opportunities Without Limits.
                    </h1>

                    <p className="text-base leading-relaxed text-ink sm:text-lg">
                      OpportunityForUs (OFU) brings genuine opportunities across
                      education, work, funding, skilled trades, agriculture, creative
                      industries, business, and community impact into one clear,
                      accessible place—open to everyone, regardless of educational
                      background, qualifications, profession, skill level, social
                      status, financial status, or location.
                    </p>

                    {/* Prominent Search Field */}
                    <form
                      onSubmit={handleHeroSearch}
                      role="search"
                      aria-label="Search opportunities"
                      className="pt-1"
                    >
                      <label htmlFor="hero-search-input" className="sr-only">
                        Search opportunities by keyword, skill, trade, category, or country
                      </label>
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
                        <div className="relative flex-1">
                          <Search
                            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                            aria-hidden="true"
                          />
                          <input
                            id="hero-search-input"
                            type="search"
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Search by skill, trade, funding, hackathon, farming, or country..."
                            className="min-h-12 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white pl-10 pr-4 text-sm text-ink placeholder:text-ink-muted"
                          />
                        </div>
                        <button
                          type="submit"
                          className="ofu-home-btn-tap inline-flex min-h-12 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-sm font-semibold text-primary hover:bg-accent-hover whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <span>Search</span>
                        </button>
                      </div>
                    </form>

                    {/* Three Required Hero Action Buttons */}
                    <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
                      <a
                        href="/explore"
                        onClick={(e) => {
                          e.preventDefault();
                          navigate('/explore');
                        }}
                        className="ofu-home-btn-tap group inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-sm font-semibold text-primary hover:bg-accent-hover whitespace-nowrap"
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
                        className="ofu-home-btn-tap inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] bg-primary px-5 py-2.5 text-sm font-semibold text-surface-white hover:bg-primary-hover whitespace-nowrap"
                      >
                        {isVerified ? 'Go to Dashboard' : 'Get Started'}
                      </a>

                      <button
                        type="button"
                        onClick={() => navigate('/for-organisations')}
                        className="ofu-home-btn-tap inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] border border-primary/35 bg-card px-5 py-2.5 text-sm font-semibold text-primary hover:bg-surface-white whitespace-nowrap cursor-pointer"
                      >
                        Post an Opportunity
                      </button>
                    </div>
                  </div>

                  {/* Floating Opportunity Cards (CSS + Icons only) */}
                  <div className="lg:col-span-5 lg:pb-5">
                    <HeroFloatingCards onNavigate={navigate} />
                  </div>
                </div>
              </div>
            </section>

            {/* 1b. Live Animated Directory Counters */}
            <LiveCountersStrip
              stats={highlights?.stats}
              loading={highlightsLoading}
              limitMotion={motionCaps.disableMotion}
            />

            {/* 3. Scroll-linked inclusion statement reveal */}
            <ScrollTextReveal caps={motionCaps} />

            {/* 2. Featured & Latest Opportunities (Real Published Records) */}
            <section
              id="opportunities"
              aria-labelledby="opportunities-heading"
              className="border-b border-hairline bg-canvas"
            >
              <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 space-y-10">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="space-y-2">
                    <h2
                      id="opportunities-heading"
                      className="text-2xl font-semibold text-primary sm:text-3xl"
                    >
                      Featured and Latest Opportunities
                    </h2>
                    <p className="max-w-2xl text-sm leading-relaxed text-ink-muted sm:text-base">
                      Real published records from our directory—marked SAMPLE
                      while fictional development data is active.
                    </p>
                  </div>

                  <a
                    href="/explore"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/explore');
                    }}
                    className="ofu-home-btn-tap group inline-flex min-h-11 items-center gap-2 self-start rounded-[var(--radius-control)] border border-primary/30 bg-card px-4 py-2 text-sm font-semibold text-primary hover:bg-surface-white whitespace-nowrap"
                  >
                    <span>Browse all listings</span>
                    <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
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
                  <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 text-sm text-ink-muted">
                    Published opportunities are temporarily unavailable. Please try
                    visiting{' '}
                    <a
                      href="/explore"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate('/explore');
                      }}
                      className="font-semibold text-primary underline underline-offset-4"
                    >
                      Explore Opportunities
                    </a>
                    .
                  </div>
                ) : !highlights ||
                  (highlights.featured.length === 0 &&
                    highlights.latest.length === 0) ? (
                  <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 text-sm text-ink">
                    Opportunities will appear here soon.
                  </div>
                ) : (
                  <div className="space-y-10">
                    {/* Featured */}
                    <div className="space-y-4">
                      <h3 className="font-sans text-lg font-semibold text-primary">
                        Featured Opportunities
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

                    {/* Latest */}
                    <div className="space-y-4">
                      <h3 className="font-sans text-lg font-semibold text-primary">
                        Latest Opportunities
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
                  </div>
                )}
              </div>
            </section>

            {/* 3. All 13 Categories */}
            <section
              id="categories"
              aria-labelledby="categories-heading"
              className="border-b border-hairline bg-canvas"
            >
              <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 space-y-8">
                <div className="max-w-2xl space-y-2">
                  <h2
                    id="categories-heading"
                    className="text-2xl font-semibold text-primary sm:text-3xl"
                  >
                    Explore by Category
                  </h2>
                  <p className="text-sm leading-relaxed text-ink-muted sm:text-base">
                    Browse {displayCategories.length} active categories built to
                    welcome people in skilled trades, farming, hackathons,
                    competitions, business, creative industries, education, work,
                    and community life.
                  </p>
                </div>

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
                        className="ofu-home-card-tap flex h-full w-full flex-col items-start justify-between rounded-[var(--radius-card)] border border-hairline bg-card p-5 text-left space-y-3 cursor-pointer group hover:border-primary/45"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center gap-3">
                            <span className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-canvas transition-transform duration-150 group-hover:scale-105 group-active:scale-95">
                              <CategoryIcon name={category.iconName} />
                            </span>
                            <h3 className="font-sans text-base font-semibold text-primary group-hover:underline underline-offset-4">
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

            {/* 4. Opportunities for Everyone (8 Audience Groups) */}
            <section
              id="audiences"
              aria-labelledby="audiences-heading"
              className="border-b border-hairline bg-canvas"
            >
              <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 space-y-8">
                <div className="max-w-3xl space-y-3">
                  <h2
                    id="audiences-heading"
                    className="text-2xl font-semibold text-primary sm:text-3xl"
                  >
                    Opportunities for everyone
                  </h2>
                  <p className="text-base leading-relaxed text-ink">
                    <strong>Open to everyone:</strong> OpportunityForUs is built
                    for people of every background. Your educational history,
                    formal qualifications, profession, skill level, social
                    status, financial status, or location never decide whether
                    this platform is meant for you.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {AUDIENCE_GROUPS.map((group, idx) => {
                    const accent = AUDIENCE_ACCENTS[group.id] ?? {
                      border: 'border-l-primary',
                      iconBox: 'bg-canvas border border-hairline',
                      iconColor: 'text-primary',
                    };
                    return (
                      <StaggerCard
                        key={group.id}
                        index={idx}
                        caps={motionCaps}
                        className="h-full"
                      >
                        <article
                          className={`${accent.border} ofu-home-card-tap flex h-full flex-col justify-between rounded-[var(--radius-card)] border border-hairline border-l-4 bg-card p-5 space-y-3`}
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] ${accent.iconBox}`}
                              >
                                <AudienceIcon
                                  name={group.iconName}
                                  className={accent.iconColor}
                                />
                              </span>
                              <h3 className="font-sans text-base font-semibold text-primary leading-snug">
                                {group.title}
                              </h3>
                            </div>
                            <p className="text-sm leading-relaxed text-ink">
                              {group.summary}
                            </p>
                          </div>
                          <p className="border-t border-hairline pt-3 text-xs leading-relaxed text-ink-muted">
                            {group.examples}
                          </p>
                        </article>
                      </StaggerCard>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 5. Scroll progress timeline ("How it works" — 5 steps) */}
            <ScrollProgressTimeline caps={motionCaps} />

            {/* 6. Trust, About & Verification */}
            <section
              id="trust"
              aria-labelledby="trust-heading"
              className="border-b border-hairline bg-canvas"
            >
              <div
                id="about-ofu"
                className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
              >
                <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
                  <div className="lg:col-span-6 space-y-4">
                    <h2
                      id="trust-heading"
                      className="text-2xl font-semibold text-primary sm:text-3xl"
                    >
                      Trust, transparency, and responsible verification
                    </h2>
                    <p className="text-base leading-relaxed text-ink">
                      OpportunityForUs is built to reduce misinformation and
                      make real opportunities easier to evaluate. Every
                      published listing shows its original source, eligibility
                      criteria, deadline, and direct application steps.
                    </p>
                    <p className="text-sm leading-relaxed text-ink-muted">
                      <strong>
                        Verification means a real review and is not a guarantee.
                      </strong>{' '}
                      A verified label is applied only after an administrator
                      reviews supporting evidence and records that review.
                      Payment, AI tools, or self-submission can never
                      automatically mark a listing as verified, and no platform
                      can promise every external listing is risk-free.
                    </p>
                  </div>

                  <div className="lg:col-span-6 grid gap-4 sm:grid-cols-2">
                    <div className="ofu-card-interactive rounded-[var(--radius-card)] border border-hairline bg-card p-5 space-y-2.5">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-verified/35 bg-verified-surface text-verified"
                          aria-hidden="true"
                        >
                          <ShieldCheck className="h-4 w-4" />
                        </span>
                        <h3 className="font-sans text-base font-semibold text-primary">
                          Evidence-based review
                        </h3>
                      </div>
                      <p className="text-sm leading-relaxed text-ink-muted">
                        Verified status is strictly separate from being
                        published and requires human admin review against the
                        real source.
                      </p>
                    </div>

                    <div className="ofu-card-interactive rounded-[var(--radius-card)] border border-hairline bg-card p-5 space-y-2.5">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-hairline bg-canvas text-primary"
                          aria-hidden="true"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </span>
                        <h3 className="font-sans text-base font-semibold text-primary">
                          No required credentials
                        </h3>
                      </div>
                      <p className="text-sm leading-relaxed text-ink-muted">
                        You will never be asked for a university degree, school
                        name, or formal CV just to browse or create an account.
                      </p>
                    </div>

                    <div className="ofu-card-interactive sm:col-span-2 rounded-[var(--radius-card)] border border-hairline bg-card p-5 flex items-start gap-3">
                      <AlertCircle
                        className="mt-0.5 h-5 w-5 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <div className="space-y-1">
                        <h3 className="font-sans text-base font-semibold text-primary">
                          Community reporting &amp; honest dates
                        </h3>
                        <p className="text-sm leading-relaxed text-ink-muted">
                          Anyone can report inaccurate, expired, or suspicious
                          listings directly on any listing page, and status
                          labels are calculated from real dates rather than
                          guesses.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* FAQ Section (homepage only, staggered entrance) */}
            <HomepageFaqSection caps={motionCaps} />

            {/* 6. Scroll scale effect ("Join OpportunityForUs" deep green card) */}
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
