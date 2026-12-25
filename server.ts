import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  createSupabaseAnonClient,
  getSupabaseServerConfigStatus,
} from './server/supabaseAdmin';
import {
  buildActiveDeadlineOrFilter,
  expireOverdueOpportunitiesIfNeeded,
  queryExploreOpportunities,
  queryHomepageHighlights,
  queryOpportunityBySlug,
  queryPublishedSlugsForSitemap,
  submitOpportunityReport,
} from './server/opportunitiesApi';
import {
  loginWithPasswordServer,
  requestPasswordResetServer,
  resolveOptionalViewer,
  signUpWithConsent,
  verifyAuthenticatedAccount,
} from './server/authApi';
import {
  confirmUnsubscribeToken,
  getNotificationServiceStatus,
  previewUnsubscribeToken,
  removePushSubscription,
  savePushSubscription,
  updateNotificationPreferences,
} from './server/notificationsApi';
import { prepareContactSubmission } from './server/contactApi';
import {
  enforceRouteRateLimit,
  getClientIp,
  getTurnstileSiteKey,
  isTurnstileEnabled,
  resetRouteRateLimit,
  verifyTurnstileToken,
} from './server/spamProtection';
import {
  deleteMyAccount,
  exportMyAccountData,
} from './server/accountApi';
import {
  getDashboardSummary,
  getExternalAuthProviders,
  getSavedOpportunities,
  removeSavedOpportunity,
  saveOpportunity,
  updateAuthenticatedProfile,
} from './server/dashboardApi';
import {
  bulkDeleteAdminOpportunities,
  createAdminCategory,
  createAdminOpportunity,
  createAdminOrganisation,
  createAdminTag,
  deleteAdminOpportunity,
  deleteAdminOrganisation,
  deleteAdminTag,
  deleteAllSampleListings,
  getAdminOverview,
  getSampleDataStatus,
  hideAllSampleListings,
  listAdminOpportunities,
  listAdminOrganisations,
  listAdminReports,
  listAdminTaxonomy,
  listModerationLog,
  reorderAdminCategories,
  updateAdminCategory,
  updateAdminOpportunity,
  updateAdminOpportunityStatus,
  updateAdminReport,
  updateAdminTag,
  uploadAdminListingImage,
} from './server/adminApi';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getSiteOrigin(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && !configured.startsWith('MY_') && !configured.startsWith('YOUR_')) {
    return configured.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0] || req.protocol || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'opportunityforus.tech';
  return `${proto}://${host}`.replace(/\/+$/, '');
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function isSiteIndexingEnabled(): boolean {
  const raw = (process.env.SITE_INDEXING ?? '').trim().toLowerCase();
  return raw === 'on' || raw === 'true' || raw === '1';
}

const PRIVATE_PATH_PREFIXES = [
  '/admin',
  '/api',
  '/dashboard',
  '/saved',
  '/account',
  '/profile',
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/auth',
  '/unsubscribe',
];

function normalizePathname(rawPath: string): string {
  const clean = (rawPath || '/').split('?')[0].split('#')[0] || '/';
  return clean.length > 1 ? clean.replace(/\/+$/, '') : '/';
}

function isPrivatePath(rawPath: string): boolean {
  const p = normalizePathname(rawPath);
  return PRIVATE_PATH_PREFIXES.some(
    (prefix) => p === prefix || p.startsWith(`${prefix}/`)
  );
}

const PUBLIC_PAGE_META: Record<
  string,
  { title: string; description: string; canonicalPath: string }
> = {
  '/': {
    title: 'OpportunityForUs (OFU) — Opportunities Without Limits.',
    description:
      'Opportunities Without Limits. Built in Nigeria. Open to everyone. Designed for global impact.',
    canonicalPath: '/',
  },
  '/explore': {
    title: 'Explore Opportunities — OpportunityForUs (OFU)',
    description:
      'Search and filter opportunities across skilled trades, agriculture, education, work, funding, hackathons, creative industries, business, and community impact.',
    canonicalPath: '/explore',
  },
  '/categories': {
    title: 'Explore Categories — OpportunityForUs (OFU)',
    description:
      'Browse opportunity categories on OpportunityForUs—including scholarships, grants, jobs, hackathons, competitions, skilled trades, and agriculture.',
    canonicalPath: '/categories',
  },
  '/about': {
    title: 'About & Trust — OpportunityForUs (OFU)',
    description:
      'Built in Nigeria. Open to everyone. Learn about OpportunityForUs and our honest verification policy.',
    canonicalPath: '/about',
  },
  '/contact': {
    title: 'Contact — OpportunityForUs (OFU)',
    description:
      'Contact OpportunityForUs, read common questions, or report a listing or site issue.',
    canonicalPath: '/contact',
  },
  '/faq': {
    title: 'FAQ — OpportunityForUs (OFU)',
    description:
      'Plain-language answers about OpportunityForUs—open to everyone, free to browse, and never requiring a degree or CV.',
    canonicalPath: '/faq',
  },
  '/privacy': {
    title: 'Privacy Policy — OpportunityForUs (OFU)',
    description:
      'Plain-language privacy policy explaining what data OpportunityForUs collects and how you stay in control.',
    canonicalPath: '/privacy',
  },
  '/terms': {
    title: 'Terms of Use — OpportunityForUs (OFU)',
    description:
      'Plain-language terms for using OpportunityForUs and sharing opportunities.',
    canonicalPath: '/terms',
  },
  '/for-organisations': {
    title: 'For Organisations — OpportunityForUs (OFU)',
    description:
      'Information and checklist for organisations who want to share genuine opportunities on OpportunityForUs.',
    canonicalPath: '/for-organisations',
  },
  '/post-opportunity': {
    title: 'For Organisations — OpportunityForUs (OFU)',
    description:
      'Information and checklist for organisations who want to share genuine opportunities on OpportunityForUs.',
    canonicalPath: '/for-organisations',
  },
  '/submit': {
    title: 'For Organisations — OpportunityForUs (OFU)',
    description:
      'Information and checklist for organisations who want to share genuine opportunities on OpportunityForUs.',
    canonicalPath: '/for-organisations',
  },
};

const SITEMAP_PUBLIC_PATHS: { path: string; priority: string }[] = [
  { path: '/', priority: '1.0' },
  { path: '/explore', priority: '0.9' },
  { path: '/categories', priority: '0.8' },
  { path: '/about', priority: '0.6' },
  { path: '/contact', priority: '0.6' },
  { path: '/faq', priority: '0.7' },
  { path: '/privacy', priority: '0.4' },
  { path: '/terms', priority: '0.4' },
  { path: '/for-organisations', priority: '0.7' },
];

function applyRobotsPolicy(
  html: string,
  res: Response,
  allowIndexing: boolean
): string {
  const robotsValue = allowIndexing ? 'index, follow' : 'noindex, nofollow';
  res.setHeader('X-Robots-Tag', robotsValue);

  if (/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i.test(html)) {
    return html.replace(
      /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="robots" content="${robotsValue}" />`
    );
  }
  return html.replace(
    /<\/head>/i,
    `    <meta name="robots" content="${robotsValue}" />\n  </head>`
  );
}

function injectPageSeo(
  html: string,
  meta: {
    title: string;
    description: string;
    canonicalUrl: string;
    imageUrl?: string;
    imageAlt?: string;
    imageType?: string;
    imageWidth?: number;
    imageHeight?: number;
  }
): string {
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeUrl = escapeHtmlAttr(meta.canonicalUrl);
  const fallbackOrigin = (() => {
    try {
      return new URL(meta.canonicalUrl).origin;
    } catch {
      return 'https://opportunityforus.tech';
    }
  })();
  const safeImageUrl = escapeHtmlAttr(
    meta.imageUrl || `${fallbackOrigin}/og-share.png`
  );
  const safeImageAlt = escapeHtmlAttr(
    meta.imageAlt || 'OpportunityForUs (OFU) — Opportunities Without Limits.'
  );
  const safeImageType = escapeHtmlAttr(meta.imageType || 'image/png');
  const safeImageWidth = String(meta.imageWidth || 1200);
  const safeImageHeight = String(meta.imageHeight || 630);

  let updated = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"[\s\S]*?content="[^"]*"[\s\S]*?\/?>/i,
      `<meta name="description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+property="og:description"[\s\S]*?content="[^"]*"[\s\S]*?\/?>/i,
      `<meta property="og:description" content="${safeDesc}" />`
    );

  // Inject canonical, OpenGraph image/url, and Twitter share tags cleanly before </head>
  const extraHeadTags = [
    `    <link rel="canonical" href="${safeUrl}" />`,
    `    <meta property="og:site_name" content="OpportunityForUs (OFU)" />`,
    `    <meta property="og:url" content="${safeUrl}" />`,
    `    <meta property="og:image" content="${safeImageUrl}" />`,
    `    <meta property="og:image:type" content="${safeImageType}" />`,
    `    <meta property="og:image:width" content="${safeImageWidth}" />`,
    `    <meta property="og:image:height" content="${safeImageHeight}" />`,
    `    <meta property="og:image:alt" content="${safeImageAlt}" />`,
    `    <meta name="twitter:title" content="${safeTitle}" />`,
    `    <meta name="twitter:description" content="${safeDesc}" />`,
    `    <meta name="twitter:image" content="${safeImageUrl}" />`,
    `    <meta name="twitter:image:alt" content="${safeImageAlt}" />`,
    `  </head>`,
  ].join('\n');

  updated = updated.replace(/<\/head>/i, extraHeadTags);
  return updated;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // All API responses must never be indexed
  app.use('/api', (_req: Request, res: Response, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    next();
  });

  // Public human-check configuration (returns public site key only when configured)
  app.get('/api/spam-check/config', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const enabled = isTurnstileEnabled();
    res.json({
      enabled,
      siteKey: enabled ? getTurnstileSiteKey() : null,
    });
  });

  // Health check — never exposes secrets or provider names
  app.get('/api/health', (_req: Request, res: Response) => {
    const status = getSupabaseServerConfigStatus();
    res.json({
      status: 'ok',
      directoryReady: status.hasUrl && status.hasAnonKey,
    });
  });

  // Directory status summary (respects RLS)
  app.get('/api/directory/status', async (_req: Request, res: Response) => {
    const anon = createSupabaseAnonClient();
    if (!anon) {
      res.json({
        configured: false,
        publishedCount: 0,
        categoriesCount: 0,
      });
      return;
    }

    try {
      await expireOverdueOpportunitiesIfNeeded();
      const [oppRes, catRes] = await Promise.all([
        anon
          .from('opportunities')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'published')
          .or(buildActiveDeadlineOrFilter()),
        anon
          .from('categories')
          .select('id', { count: 'exact', head: true })
          .eq('is_active', true),
      ]);

      if (oppRes.error || catRes.error) {
        res.status(503).json({
          error: 'Directory information is temporarily unavailable.',
        });
        return;
      }

      res.json({
        configured: true,
        publishedCount: oppRes.count ?? 0,
        categoriesCount: catRes.count ?? 0,
      });
    } catch {
      res.status(500).json({
        error: 'Unable to reach directory service.',
      });
    }
  });

  // Homepage Available Opportunities & active categories (filtered per user selected_categories when signed in)
  app.get('/api/opportunities/highlights', async (req: Request, res: Response) => {
    try {
      const viewer = await resolveOptionalViewer(req);
      res.setHeader(
        'Cache-Control',
        viewer ? 'private, no-store' : 'no-store'
      );
      const data = await queryHomepageHighlights(viewer);
      res.json(data);
    } catch {
      res.status(503).json({
        error: 'Unable to load opportunities right now. Please try again shortly.',
      });
    }
  });

  // Explore directory: search, filters, sorting, pagination (filtered per user selected_categories when signed in)
  app.get('/api/opportunities', async (req: Request, res: Response) => {
    try {
      const viewer = await resolveOptionalViewer(req);
      if (viewer) {
        res.setHeader('Cache-Control', 'private, no-store');
      }
      const data = await queryExploreOpportunities(
        {
          q: typeof req.query.q === 'string' ? req.query.q : undefined,
          category:
            typeof req.query.category === 'string' ? req.query.category : undefined,
          tag: typeof req.query.tag === 'string' ? req.query.tag : undefined,
          country:
            typeof req.query.country === 'string' ? req.query.country : undefined,
          location:
            typeof req.query.location === 'string' ? req.query.location : undefined,
          format: typeof req.query.format === 'string' ? req.query.format : undefined,
          funding:
            typeof req.query.funding === 'string' ? req.query.funding : undefined,
          deadline:
            typeof req.query.deadline === 'string' ? req.query.deadline : undefined,
          sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
          page:
            typeof req.query.page === 'string' ? Number(req.query.page) : undefined,
          pageSize:
            typeof req.query.pageSize === 'string'
              ? Number(req.query.pageSize)
              : undefined,
        },
        viewer
      );
      res.json(data);
    } catch {
      res.status(503).json({
        error: 'Unable to load opportunities right now. Please try again shortly.',
      });
    }
  });

  // Single published opportunity by slug (enforces selected_categories when signed in)
  app.get('/api/opportunities/:slug', async (req: Request, res: Response) => {
    try {
      const viewer = await resolveOptionalViewer(req);
      if (viewer) {
        res.setHeader('Cache-Control', 'private, no-store');
      }
      const slug = Array.isArray(req.params.slug)
        ? req.params.slug[0]
        : req.params.slug;
      const item = await queryOpportunityBySlug(slug ?? '', viewer);
      if (!item) {
        res.status(404).json({
          error: 'This opportunity could not be found or is no longer available.',
        });
        return;
      }
      res.json({ opportunity: item });
    } catch {
      res.status(503).json({
        error: 'Unable to load opportunity details right now.',
      });
    }
  });

  // Public report submission (server-enforced rate limit + optional Turnstile + validation)
  app.post('/api/reports', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        opportunityId?: unknown;
        reason?: unknown;
        details?: unknown;
        turnstileToken?: unknown;
      };

      const oppKey =
        typeof body.opportunityId === 'string' ? body.opportunityId : '';
      if (!enforceRouteRateLimit(req, res, 'report', oppKey)) {
        return;
      }

      if (
        typeof body?.opportunityId !== 'string' ||
        typeof body?.reason !== 'string'
      ) {
        res.status(400).json({
          error: 'Please select a valid reason for reporting this listing.',
        });
        return;
      }

      const humanCheck = await verifyTurnstileToken(
        body.turnstileToken,
        getClientIp(req)
      );
      if (!humanCheck.ok) {
        res.status(humanCheck.status).json({
          code: humanCheck.code,
          error: humanCheck.message,
        });
        return;
      }

      await submitOpportunityReport({
        opportunityId: body.opportunityId,
        reason: body.reason,
        details: typeof body.details === 'string' ? body.details : '',
      });

      res.status(201).json({
        ok: true,
        message: 'Thank you. Your report has been recorded for review.',
      });
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'INVALID_REPORT') {
        res.status(400).json({
          error: 'Please select a valid reason for reporting this listing.',
        });
        return;
      }
      if (code === 'OPPORTUNITY_NOT_FOUND') {
        res.status(404).json({
          error: 'This listing could not be found.',
        });
        return;
      }
      res.status(503).json({
        error: 'Unable to submit your report right now. Please try again later.',
      });
    }
  });

  // Public contact message preparation (server-enforced rate limit + validation)
  app.post('/api/contact', (req: Request, res: Response) => {
    const emailHint =
      typeof (req.body as { email?: unknown } | undefined)?.email === 'string'
        ? (req.body as { email: string }).email
        : '';
    if (!enforceRouteRateLimit(req, res, 'contact', emailHint)) {
      return;
    }

    const prepared = prepareContactSubmission(req.body);
    if (!prepared.ok) {
      res.status(prepared.status).json({
        code: prepared.code,
        error: prepared.message,
      });
      return;
    }

    res.json({
      ok: true,
      mailtoUrl: prepared.data.mailtoUrl,
      formattedMessage: prepared.data.formattedMessage,
    });
  });

  // Server-enforced email sign-up (rate limit + human check + explicit Terms & Privacy consent)
  app.post('/api/auth/signup', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        email?: unknown;
        turnstileToken?: unknown;
      };
      const emailKey = typeof body.email === 'string' ? body.email : '';
      if (!enforceRouteRateLimit(req, res, 'signup', emailKey)) {
        return;
      }

      const humanCheck = await verifyTurnstileToken(
        body.turnstileToken,
        getClientIp(req)
      );
      if (!humanCheck.ok) {
        res.status(humanCheck.status).json({
          code: humanCheck.code,
          error: humanCheck.message,
        });
        return;
      }

      const result = await signUpWithConsent(req, getSiteOrigin(req));
      if (!result.ok) {
        res.status(result.status).json({
          code: result.code,
          error: result.message,
          duplicateAccount: Boolean(result.duplicateAccount),
        });
        return;
      }
      res.status(result.status).json(result.data);
    } catch {
      res.status(503).json({
        code: 'SIGNUP_FAILED',
        error: 'Could not complete registration right now. Please try again.',
      });
    }
  });

  // Server-enforced email/password login (rate limited)
  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const emailKey =
        typeof (req.body as { email?: unknown } | undefined)?.email === 'string'
          ? (req.body as { email: string }).email
          : '';
      if (!enforceRouteRateLimit(req, res, 'login', emailKey)) {
        return;
      }

      const result = await loginWithPasswordServer(req);
      if (!result.ok) {
        res.status(result.status).json({
          code: result.code,
          error: result.message,
          needsVerification: Boolean(result.needsVerification),
        });
        return;
      }

      resetRouteRateLimit(req, 'login', emailKey);
      res.json(result.data);
    } catch {
      res.status(503).json({
        code: 'LOGIN_FAILED',
        error: 'Unable to log in right now. Please try again shortly.',
      });
    }
  });

  // Server-enforced password reset request (rate limited)
  app.post('/api/auth/password-reset', async (req: Request, res: Response) => {
    try {
      const emailKey =
        typeof (req.body as { email?: unknown } | undefined)?.email === 'string'
          ? (req.body as { email: string }).email
          : '';
      if (!enforceRouteRateLimit(req, res, 'password_reset', emailKey)) {
        return;
      }

      const result = await requestPasswordResetServer(req, getSiteOrigin(req));
      if (!result.ok) {
        res.status(result.status).json({
          code: result.code,
          error: result.message,
        });
        return;
      }

      res.json(result.data);
    } catch {
      res.status(503).json({
        code: 'PASSWORD_RESET_FAILED',
        error: 'Could not send a password reset email right now.',
      });
    }
  });

  // Verified authenticated user account & role check
  app.get('/api/auth/me', async (req: Request, res: Response) => {
    try {
      const result = await verifyAuthenticatedAccount(req);
      if (!result.ok) {
        const errResult = result;
        res.status(errResult.status).json({
          code: errResult.code,
          error: errResult.message,
        });
        return;
      }
      res.json(result.data);
    } catch {
      res.status(503).json({
        code: 'ACCOUNT_CHECK_FAILED',
        error: 'Unable to verify your session right now. Please try again.',
      });
    }
  });

  // Public check of which external sign-in providers are currently active
  app.get('/api/auth/providers', async (_req: Request, res: Response) => {
    try {
      const providers = await getExternalAuthProviders();
      res.json(providers);
    } catch {
      res.json({ google: true, github: true });
    }
  });

  // Authenticated profile update (RLS-enforced)
  app.patch('/api/profile', async (req: Request, res: Response) => {
    try {
      const result = await updateAuthenticatedProfile(req);
      if (!result.ok) {
        res.status(result.status).json({
          code: result.code,
          error: result.message,
        });
        return;
      }
      res.json(result.data);
    } catch {
      res.status(503).json({
        code: 'PROFILE_UPDATE_FAILED',
        error: 'Could not save your profile changes right now.',
      });
    }
  });

  // Download personal data export (profile, interests, saved items)
  app.get('/api/account/export', async (req: Request, res: Response) => {
    try {
      const result = await exportMyAccountData(req, getSiteOrigin(req));
      if (!result.ok) {
        res.status(result.status).json({
          code: result.code,
          error: result.message,
        });
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${result.data.filename}"`
      );
      res.send(JSON.stringify(result.data.payload, null, 2));
    } catch {
      res.status(503).json({
        code: 'EXPORT_FAILED',
        error: 'Could not prepare your data export right now.',
      });
    }
  });

  // Permanently delete own account, profile, saved items, and roles
  app.post('/api/account/delete', async (req: Request, res: Response) => {
    try {
      const result = await deleteMyAccount(req);
      if (!result.ok) {
        res.status(result.status).json({
          code: result.code,
          error: result.message,
        });
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.json(result.data);
    } catch {
      res.status(503).json({
        code: 'ACCOUNT_DELETE_FAILED',
        error: 'Could not delete your account right now. Please try again.',
      });
    }
  });

  // Authenticated saved opportunities (RLS-enforced)
  app.get('/api/saved', async (req: Request, res: Response) => {
    try {
      const result = await getSavedOpportunities(req);
      if (!result.ok) {
        res.status(result.status).json({
          code: result.code,
          error: result.message,
        });
        return;
      }
      res.json(result.data);
    } catch {
      res.status(503).json({
        code: 'SAVED_LOAD_FAILED',
        error: 'Unable to load your saved opportunities right now.',
      });
    }
  });

  app.post('/api/saved', async (req: Request, res: Response) => {
    try {
      const result = await saveOpportunity(req);
      if (!result.ok) {
        res.status(result.status).json({
          code: result.code,
          error: result.message,
        });
        return;
      }
      res.status(result.status ?? 201).json(result.data);
    } catch {
      res.status(503).json({
        code: 'SAVE_FAILED',
        error: 'Could not save this opportunity right now.',
      });
    }
  });

  app.delete('/api/saved/:opportunityId', async (req: Request, res: Response) => {
    try {
      const opportunityId = Array.isArray(req.params.opportunityId)
        ? req.params.opportunityId[0]
        : req.params.opportunityId;
      const result = await removeSavedOpportunity(req, opportunityId ?? '');
      if (!result.ok) {
        res.status(result.status).json({
          code: result.code,
          error: result.message,
        });
        return;
      }
      res.json(result.data);
    } catch {
      res.status(503).json({
        code: 'REMOVE_FAILED',
        error: 'Could not remove this saved item right now.',
      });
    }
  });

  // Authenticated dashboard summary (upcoming saved deadlines, recent, latest)
  app.get('/api/dashboard', async (req: Request, res: Response) => {
    try {
      const recentParam =
        typeof req.query.recent === 'string' ? req.query.recent : '';
      const result = await getDashboardSummary(req, recentParam);
      if (!result.ok) {
        res.status(result.status).json({
          code: result.code,
          error: result.message,
        });
        return;
      }
      res.json(result.data);
    } catch {
      res.status(503).json({
        code: 'DASHBOARD_LOAD_FAILED',
        error: 'Unable to load your dashboard right now.',
      });
    }
  });

  // =========================================================================
  // Email & Chrome Push Notification Preferences, Subscriptions & Unsubscribe
  // =========================================================================
  app.get('/api/notifications/push/config', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const status = getNotificationServiceStatus();
    res.json({
      configured: status.pushConfigured,
      publicKey: status.vapidPublicKey,
      emailConfigured: status.emailConfigured,
    });
  });

  app.patch('/api/notifications/preferences', async (req: Request, res: Response) => {
    try {
      const result = await updateNotificationPreferences(req);
      if (!result.ok) {
        res.status(result.status).json({
          code: result.code,
          error: result.message,
        });
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.json(result.data);
    } catch {
      res.status(503).json({
        code: 'PREFERENCES_SAVE_FAILED',
        error: 'Unable to update your notification settings right now.',
      });
    }
  });

  app.post('/api/notifications/push/subscribe', async (req: Request, res: Response) => {
    try {
      const result = await savePushSubscription(req);
      if (!result.ok) {
        res.status(result.status).json({
          code: result.code,
          error: result.message,
        });
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.status(201).json(result.data);
    } catch {
      res.status(503).json({
        code: 'PUSH_SAVE_FAILED',
        error: 'Could not enable push notifications right now.',
      });
    }
  });

  app.delete('/api/notifications/push/subscribe', async (req: Request, res: Response) => {
    try {
      const result = await removePushSubscription(req);
      if (!result.ok) {
        res.status(result.status).json({
          code: result.code,
          error: result.message,
        });
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.json(result.data);
    } catch {
      res.status(503).json({
        code: 'PUSH_DELETE_FAILED',
        error: 'Could not disable push notifications right now.',
      });
    }
  });

  app.get('/api/notifications/unsubscribe', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const preview = await previewUnsubscribeToken(token);
    res.json(preview);
  });

  app.post('/api/notifications/unsubscribe', async (req: Request, res: Response) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const token =
        typeof (req.body as { token?: unknown } | undefined)?.token === 'string'
          ? (req.body as { token: string }).token
          : '';
      const result = await confirmUnsubscribeToken(token);
      if (!result.ok) {
        res.status(result.status).json({
          code: result.code,
          error: result.message,
        });
        return;
      }
      res.json(result.data);
    } catch {
      res.status(503).json({
        code: 'UNSUBSCRIBE_FAILED',
        error: 'Could not update your email preferences right now.',
      });
    }
  });

  // =========================================================================
  // Admin & Moderation API (permanent noindex + no-store + server role checks)
  // =========================================================================
  app.use('/api/admin', (_req: Request, res: Response, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  const handleAdminResult = (
    res: Response,
    result: { ok: true; status?: number; data: unknown } | { ok: false; status: number; code: string; message: string }
  ) => {
    if (!result.ok) {
      res.status(result.status).json({ code: result.code, error: result.message });
      return;
    }
    res.status(result.status ?? 200).json(result.data);
  };

  app.get('/api/admin/overview', async (req: Request, res: Response) => {
    try {
      handleAdminResult(res, await getAdminOverview(req));
    } catch {
      res.status(503).json({ error: 'Unable to load admin summary right now.' });
    }
  });

  app.get('/api/admin/opportunities', async (req: Request, res: Response) => {
    try {
      handleAdminResult(res, await listAdminOpportunities(req));
    } catch {
      res.status(503).json({ error: 'Unable to load listings right now.' });
    }
  });

  app.post('/api/admin/opportunities', async (req: Request, res: Response) => {
    try {
      handleAdminResult(res, await createAdminOpportunity(req));
    } catch {
      res.status(503).json({ error: 'Could not create listing right now.' });
    }
  });

  app.post(
    '/api/admin/upload-image',
    express.raw({
      type: ['image/jpeg', 'image/png', 'image/webp', 'application/octet-stream'],
      limit: '6mb',
    }),
    async (req: Request, res: Response) => {
      try {
        handleAdminResult(res, await uploadAdminListingImage(req));
      } catch {
        res.status(503).json({ error: 'Could not upload listing image right now.' });
      }
    }
  );

  app.post('/api/admin/opportunities/bulk-delete', async (req: Request, res: Response) => {
    try {
      handleAdminResult(res, await bulkDeleteAdminOpportunities(req));
    } catch {
      res.status(503).json({ error: 'Could not delete the selected listings right now.' });
    }
  });

  app.delete('/api/admin/opportunities/:id', async (req: Request, res: Response) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      handleAdminResult(res, await deleteAdminOpportunity(req, id ?? ''));
    } catch {
      res.status(503).json({ error: 'Could not delete listing right now.' });
    }
  });

  app.patch('/api/admin/opportunities/:id', async (req: Request, res: Response) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      handleAdminResult(res, await updateAdminOpportunity(req, id ?? ''));
    } catch {
      res.status(503).json({ error: 'Could not update listing right now.' });
    }
  });

  app.patch('/api/admin/opportunities/:id/status', async (req: Request, res: Response) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      handleAdminResult(res, await updateAdminOpportunityStatus(req, id ?? ''));
    } catch {
      res.status(503).json({ error: 'Could not update listing status right now.' });
    }
  });

  app.get('/api/admin/organisations', async (req: Request, res: Response) => {
    try {
      handleAdminResult(res, await listAdminOrganisations(req));
    } catch {
      res.status(503).json({ error: 'Unable to load organisations right now.' });
    }
  });

  app.post('/api/admin/organisations', async (req: Request, res: Response) => {
    try {
      handleAdminResult(res, await createAdminOrganisation(req));
    } catch {
      res.status(503).json({ error: 'Could not add organisation right now.' });
    }
  });

  app.delete('/api/admin/organisations/:id', async (req: Request, res: Response) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      handleAdminResult(res, await deleteAdminOrganisation(req, id ?? ''));
    } catch {
      res.status(503).json({ error: 'Could not delete organisation right now.' });
    }
  });

  app.get('/api/admin/reports', async (req: Request, res: Response) => {
    try {
      handleAdminResult(res, await listAdminReports(req));
    } catch {
      res.status(503).json({ error: 'Unable to load reports right now.' });
    }
  });

  app.patch('/api/admin/reports/:id', async (req: Request, res: Response) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      handleAdminResult(res, await updateAdminReport(req, id ?? ''));
    } catch {
      res.status(503).json({ error: 'Could not update report right now.' });
    }
  });

  app.get('/api/admin/taxonomy', async (req: Request, res: Response) => {
    try {
      handleAdminResult(res, await listAdminTaxonomy(req));
    } catch {
      res.status(503).json({ error: 'Unable to load categories and tags right now.' });
    }
  });

  app.post('/api/admin/categories', async (req: Request, res: Response) => {
    try {
      handleAdminResult(res, await createAdminCategory(req));
    } catch {
      res.status(503).json({ error: 'Could not add category right now.' });
    }
  });

  app.post('/api/admin/categories/reorder', async (req: Request, res: Response) => {
    try {
      handleAdminResult(res, await reorderAdminCategories(req));
    } catch {
      res.status(503).json({ error: 'Could not reorder categories right now.' });
    }
  });

  app.patch('/api/admin/categories/:id', async (req: Request, res: Response) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      handleAdminResult(res, await updateAdminCategory(req, id ?? ''));
    } catch {
      res.status(503).json({ error: 'Could not update category right now.' });
    }
  });

  app.post('/api/admin/tags', async (req: Request, res: Response) => {
    try {
      handleAdminResult(res, await createAdminTag(req));
    } catch {
      res.status(503).json({ error: 'Could not add tag right now.' });
    }
  });

  app.patch('/api/admin/tags/:id', async (req: Request, res: Response) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      handleAdminResult(res, await updateAdminTag(req, id ?? ''));
    } catch {
      res.status(503).json({ error: 'Could not update tag right now.' });
    }
  });

  app.delete('/api/admin/tags/:id', async (req: Request, res: Response) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      handleAdminResult(res, await deleteAdminTag(req, id ?? ''));
    } catch {
      res.status(503).json({ error: 'Could not delete tag right now.' });
    }
  });

  app.get('/api/admin/moderation-log', async (req: Request, res: Response) => {
    try {
      handleAdminResult(res, await listModerationLog(req));
    } catch {
      res.status(503).json({ error: 'Unable to load moderation log right now.' });
    }
  });

  app.get('/api/admin/sample-data/status', async (req: Request, res: Response) => {
    try {
      handleAdminResult(res, await getSampleDataStatus(req));
    } catch {
      res.status(503).json({ error: 'Unable to count sample listings right now.' });
    }
  });

  app.post('/api/admin/sample-data/hide', async (req: Request, res: Response) => {
    try {
      handleAdminResult(res, await hideAllSampleListings(req));
    } catch {
      res.status(503).json({ error: 'Could not hide sample listings right now.' });
    }
  });

  app.post('/api/admin/sample-data/delete', async (req: Request, res: Response) => {
    try {
      handleAdminResult(res, await deleteAllSampleListings(req));
    } catch {
      res.status(503).json({ error: 'Could not delete sample listings right now.' });
    }
  });

  // Service worker for Chrome / Browser Web Push notifications (served at root scope without stale cache)
  app.get('/sw.js', (_req: Request, res: Response) => {
    const swPath = isProduction
      ? path.resolve(__dirname, 'dist', 'sw.js')
      : path.resolve(__dirname, 'public', 'sw.js');
    const fallbackSwPath = path.resolve(__dirname, 'public', 'sw.js');
    const resolvedSw = fs.existsSync(swPath) ? swPath : fallbackSwPath;
    if (!fs.existsSync(resolvedSw)) {
      res.status(404).send('Service worker not found');
      return;
    }
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Service-Worker-Allowed', '/');
    res.send(fs.readFileSync(resolvedSw, 'utf-8'));
  });

  // Dynamic robots.txt controlled by SITE_INDEXING (default: Disallow: /)
  app.get('/robots.txt', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    if (!isSiteIndexingEnabled()) {
      res.send(
        [
          '# Pre-launch restrictive robots.txt — indexing is currently off (SITE_INDEXING != on)',
          '# Private account, auth, API, and admin routes remain noindex permanently.',
          'User-agent: *',
          'Disallow: /',
          '',
        ].join('\n')
      );
      return;
    }

    res.send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api',
        'Disallow: /dashboard',
        'Disallow: /saved',
        'Disallow: /account',
        'Disallow: /profile',
        'Disallow: /login',
        'Disallow: /signup',
        'Disallow: /forgot-password',
        'Disallow: /reset-password',
        'Disallow: /verify-email',
        'Disallow: /unsubscribe',
        'Disallow: /auth/',
        '',
        'Sitemap: https://opportunityforus.tech/sitemap.xml',
        '',
      ].join('\n')
    );
  });

  // Dynamic XML Sitemap (lists all public pages and non-SAMPLE published /opportunities/:slug)
  app.get('/sitemap.xml', async (req: Request, res: Response) => {
    try {
      const origin = getSiteOrigin(req);
      const slugs = await queryPublishedSlugsForSitemap();
      const xmlEntries = [
        ...SITEMAP_PUBLIC_PATHS.map(
          (entry) =>
            `  <url>\n    <loc>${escapeXml(`${origin}${entry.path}`)}</loc>\n    <priority>${entry.priority}</priority>\n  </url>`
        ),
        ...slugs.map((item) => {
          const lastmod = item.updated_at
            ? `\n    <lastmod>${escapeXml(new Date(item.updated_at).toISOString())}</lastmod>`
            : '';
          return `  <url>\n    <loc>${escapeXml(`${origin}/opportunities/${item.slug}`)}</loc>${lastmod}\n    <priority>0.8</priority>\n  </url>`;
        }),
      ].join('\n');

      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xmlEntries}\n</urlset>\n`;
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.send(xml);
    } catch {
      res.status(500).setHeader('Content-Type', 'text/plain').send('Sitemap unavailable');
    }
  });

  const renderHtmlForRequest = async (
    req: Request,
    res: Response,
    templateHtml: string,
    transformHtml?: (html: string) => Promise<string>
  ) => {
    const indexingOn = isSiteIndexingEnabled();
    const pathname = normalizePathname(req.path);
    const origin = getSiteOrigin(req);

    // 1. Admin routes: permanently noindex + no-store
    if (pathname === '/admin' || pathname.startsWith('/admin/')) {
      res.setHeader('Cache-Control', 'no-store');
      let html = injectPageSeo(templateHtml, {
        title: 'Admin — OpportunityForUs (OFU)',
        description: 'Restricted staff workspace.',
        canonicalUrl: `${origin}/admin`,
      });
      html = applyRobotsPolicy(html, res, false);
      if (transformHtml) html = await transformHtml(html);
      res.status(200).setHeader('Content-Type', 'text/html').send(html);
      return;
    }

    // 2. Private/auth routes: permanently noindex
    if (isPrivatePath(pathname)) {
      if (
        pathname.startsWith('/dashboard') ||
        pathname.startsWith('/saved') ||
        pathname.startsWith('/account') ||
        pathname.startsWith('/profile') ||
        pathname.startsWith('/auth')
      ) {
        res.setHeader('Cache-Control', 'no-store');
      }
      let html = applyRobotsPolicy(templateHtml, res, false);
      if (transformHtml) html = await transformHtml(html);
      res.status(200).setHeader('Content-Type', 'text/html').send(html);
      return;
    }

    // 3. Opportunity details: indexable ONLY when published, NOT is_sample, and SITE_INDEXING is on
    const oppMatch = pathname.match(/^\/opportunities\/([^/]+)$/);
    if (oppMatch) {
      const slug = decodeURIComponent(oppMatch[1]);
      const opp = await queryOpportunityBySlug(slug).catch(() => null);
      const allowIndex =
        indexingOn && Boolean(opp) && !opp?.is_sample && !opp?.labels.isExpired;
      const rawImageUrl = opp?.image_url ?? null;
      const ogImageUrl = rawImageUrl
        ? rawImageUrl.startsWith('http')
          ? rawImageUrl
          : `${origin}${rawImageUrl}`
        : `${origin}/og-share.png`;
      const ogImageType = rawImageUrl
        ? rawImageUrl.endsWith('.jpg') || rawImageUrl.endsWith('.jpeg')
          ? 'image/jpeg'
          : rawImageUrl.endsWith('.webp')
            ? 'image/webp'
            : 'image/png'
        : 'image/png';
      const meta = opp
        ? {
            title: `${opp.title} — OpportunityForUs (OFU)`,
            description: opp.organisation?.name
              ? `${opp.organisation.name} — ${opp.summary}`
              : opp.summary,
            canonicalUrl: `${origin}/opportunities/${opp.slug}`,
            imageUrl: ogImageUrl,
            imageAlt: opp.image_alt || `${opp.title} on OpportunityForUs (OFU)`,
            imageType: ogImageType,
            imageWidth: rawImageUrl ? (opp.image_width ?? 800) : 1200,
            imageHeight: rawImageUrl ? (opp.image_height ?? 600) : 630,
          }
        : {
            title: 'This opportunity is no longer available — OpportunityForUs (OFU)',
            description:
              'This opportunity is no longer available on OpportunityForUs. Explore other published opportunities.',
            canonicalUrl: `${origin}${pathname}`,
            imageUrl: ogImageUrl,
            imageAlt: 'OpportunityForUs (OFU) — Opportunities Without Limits.',
          };
      let html = injectPageSeo(templateHtml, meta);
      html = applyRobotsPolicy(html, res, allowIndex);
      if (transformHtml) html = await transformHtml(html);
      res
        .status(opp ? 200 : 404)
        .setHeader('Content-Type', 'text/html')
        .send(html);
      return;
    }

    // 4. Category route (/categories/:slug)
    if (/^\/categories\/[^/]+$/.test(pathname)) {
      let html = injectPageSeo(templateHtml, {
        title: 'Explore Category — OpportunityForUs (OFU)',
        description:
          'Browse published opportunities by category on OpportunityForUs.',
        canonicalUrl: `${origin}${pathname}`,
      });
      html = applyRobotsPolicy(html, res, indexingOn);
      if (transformHtml) html = await transformHtml(html);
      res.status(200).setHeader('Content-Type', 'text/html').send(html);
      return;
    }

    // 5. Known public static pages
    const publicMeta = PUBLIC_PAGE_META[pathname];
    if (publicMeta) {
      let html = injectPageSeo(templateHtml, {
        title: publicMeta.title,
        description: publicMeta.description,
        canonicalUrl: `${origin}${publicMeta.canonicalPath}`,
      });
      html = applyRobotsPolicy(html, res, indexingOn);
      if (transformHtml) html = await transformHtml(html);
      res.status(200).setHeader('Content-Type', 'text/html').send(html);
      return;
    }

    // 6. Unknown routes stay noindex
    let html = applyRobotsPolicy(templateHtml, res, false);
    if (transformHtml) html = await transformHtml(html);
    res.status(200).setHeader('Content-Type', 'text/html').send(html);
  };

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.get('*', async (req: Request, res: Response, next) => {
      // Let Vite handle module/asset requests and let API/robots/sitemap fall through
      const p = req.path;
      const acceptsHtml = req.headers.accept?.includes('text/html');
      const isAssetLike =
        p.startsWith('/@') ||
        p.startsWith('/src/') ||
        p.startsWith('/node_modules/') ||
        /\.[a-zA-Z0-9]+$/.test(p);

      if (
        p.startsWith('/api/') ||
        p === '/robots.txt' ||
        p === '/sitemap.xml' ||
        isAssetLike ||
        !acceptsHtml
      ) {
        next();
        return;
      }

      try {
        const templatePath = path.resolve(__dirname, 'index.html');
        const rawHtml = fs.readFileSync(templatePath, 'utf-8');
        await renderHtmlForRequest(req, res, rawHtml, (html) =>
          vite.transformIndexHtml(req.originalUrl, html)
        );
      } catch (e) {
        next(e);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const distIndexPath = path.join(distDir, 'index.html');

    // Note: /robots.txt is already handled dynamically above before static files
    app.use(express.static(distDir, { index: false }));

    app.get('*', async (req: Request, res: Response, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      if (!fs.existsSync(distIndexPath)) {
        res.status(404).send('Not found');
        return;
      }
      try {
        const rawHtml = fs.readFileSync(distIndexPath, 'utf-8');
        await renderHtmlForRequest(req, res, rawHtml);
      } catch (e) {
        next(e);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OpportunityForUs server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error(
    'Server startup failed:',
    err instanceof Error ? err.message : 'Unknown error'
  );
  process.exit(1);
});
