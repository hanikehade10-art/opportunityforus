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
  queryExploreOpportunities,
  queryHomepageHighlights,
  queryOpportunityBySlug,
  queryPublishedSlugsForSitemap,
  submitOpportunityReport,
} from './server/opportunitiesApi';
import { verifyAuthenticatedAccount } from './server/authApi';
import {
  getDashboardSummary,
  getExternalAuthProviders,
  getSavedOpportunities,
  removeSavedOpportunity,
  saveOpportunity,
  updateAuthenticatedProfile,
} from './server/dashboardApi';
import {
  createAdminCategory,
  createAdminOpportunity,
  createAdminOrganisation,
  createAdminTag,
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

function injectPageSeo(
  html: string,
  meta: {
    title: string;
    description: string;
    canonicalUrl: string;
  }
): string {
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeUrl = escapeHtmlAttr(meta.canonicalUrl);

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

  // Inject canonical & og:url right before </head> while preserving noindex
  const extraHeadTags = `    <link rel="canonical" href="${safeUrl}" />\n    <meta property="og:url" content="${safeUrl}" />\n  </head>`;
  updated = updated.replace(/<\/head>/i, extraHeadTags);
  return updated;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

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
      const [oppRes, catRes] = await Promise.all([
        anon
          .from('opportunities')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'published'),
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

  // Homepage Featured & Latest published highlights
  app.get('/api/opportunities/highlights', async (_req: Request, res: Response) => {
    try {
      const data = await queryHomepageHighlights();
      res.json(data);
    } catch {
      res.status(503).json({
        error: 'Unable to load opportunities right now. Please try again shortly.',
      });
    }
  });

  // Explore directory: search, filters, sorting, pagination
  app.get('/api/opportunities', async (req: Request, res: Response) => {
    try {
      const data = await queryExploreOpportunities({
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
      });
      res.json(data);
    } catch {
      res.status(503).json({
        error: 'Unable to load opportunities right now. Please try again shortly.',
      });
    }
  });

  // Single published opportunity by slug
  app.get('/api/opportunities/:slug', async (req: Request, res: Response) => {
    try {
      const slug = Array.isArray(req.params.slug)
        ? req.params.slug[0]
        : req.params.slug;
      const item = await queryOpportunityBySlug(slug ?? '');
      if (!item) {
        res.status(404).json({
          error: 'This opportunity could not be found or is no longer published.',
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

  // Public report submission (validated server-side)
  app.post('/api/reports', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        opportunityId?: unknown;
        reason?: unknown;
        details?: unknown;
      };
      if (
        typeof body?.opportunityId !== 'string' ||
        typeof body?.reason !== 'string'
      ) {
        res.status(400).json({
          error: 'Please select a valid reason for reporting this listing.',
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

  // Dynamic XML Sitemap (lists public /, /explore, and published /opportunities/:slug)
  app.get('/sitemap.xml', async (req: Request, res: Response) => {
    try {
      const origin = getSiteOrigin(req);
      const slugs = await queryPublishedSlugsForSitemap();
      const staticUrls = [
        { loc: `${origin}/`, priority: '1.0' },
        { loc: `${origin}/explore`, priority: '0.9' },
      ];

      const xmlEntries = [
        ...staticUrls.map(
          (entry) =>
            `  <url>\n    <loc>${escapeXml(entry.loc)}</loc>\n    <priority>${entry.priority}</priority>\n  </url>`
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

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    // Server-delivered SEO for /opportunities/:slug and /explore in development
    app.get('/opportunities/:slug', async (req: Request, res: Response, next) => {
      try {
        const templatePath = path.resolve(__dirname, 'index.html');
        let html = fs.readFileSync(templatePath, 'utf-8');
        const slug = Array.isArray(req.params.slug)
          ? req.params.slug[0]
          : req.params.slug;
        const opp = await queryOpportunityBySlug(slug ?? '').catch(() => null);
        const origin = getSiteOrigin(req);
        const meta = opp
          ? {
              title: `${opp.title} — OpportunityForUs (OFU)`,
              description: opp.summary,
              canonicalUrl: `${origin}/opportunities/${opp.slug}`,
            }
          : {
              title: 'Opportunity not found — OpportunityForUs (OFU)',
              description:
                'This opportunity could not be found or is no longer published on OpportunityForUs.',
              canonicalUrl: `${origin}${req.originalUrl}`,
            };

        html = injectPageSeo(html, meta);
        html = await vite.transformIndexHtml(req.originalUrl, html);
        res.status(opp ? 200 : 404).setHeader('Content-Type', 'text/html').end(html);
      } catch (e) {
        next(e);
      }
    });

    app.get('/explore', async (req: Request, res: Response, next) => {
      try {
        const templatePath = path.resolve(__dirname, 'index.html');
        let html = fs.readFileSync(templatePath, 'utf-8');
        const origin = getSiteOrigin(req);
        html = injectPageSeo(html, {
          title: 'Explore Opportunities — OpportunityForUs (OFU)',
          description:
            'Search and filter opportunities across skilled trades, agriculture, education, work, funding, creative industries, business, and community impact.',
          canonicalUrl: `${origin}/explore`,
        });
        html = await vite.transformIndexHtml(req.originalUrl, html);
        res.status(200).setHeader('Content-Type', 'text/html').end(html);
      } catch (e) {
        next(e);
      }
    });

    app.get('/admin*', async (req: Request, res: Response, next) => {
      try {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        res.setHeader('Cache-Control', 'no-store');
        const templatePath = path.resolve(__dirname, 'index.html');
        let html = fs.readFileSync(templatePath, 'utf-8');
        const origin = getSiteOrigin(req);
        html = injectPageSeo(html, {
          title: 'Admin — OpportunityForUs (OFU)',
          description: 'Restricted staff workspace.',
          canonicalUrl: `${origin}/admin`,
        });
        html = await vite.transformIndexHtml(req.originalUrl, html);
        res.status(200).setHeader('Content-Type', 'text/html').end(html);
      } catch (e) {
        next(e);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const distIndexPath = path.join(distDir, 'index.html');

    app.use(express.static(distDir, { index: false }));

    app.get('/opportunities/:slug', async (req: Request, res: Response) => {
      if (!fs.existsSync(distIndexPath)) {
        res.status(404).send('Not found');
        return;
      }
      let html = fs.readFileSync(distIndexPath, 'utf-8');
      const slug = Array.isArray(req.params.slug)
        ? req.params.slug[0]
        : req.params.slug;
      const opp = await queryOpportunityBySlug(slug ?? '').catch(() => null);
      const origin = getSiteOrigin(req);
      const meta = opp
        ? {
            title: `${opp.title} — OpportunityForUs (OFU)`,
            description: opp.summary,
            canonicalUrl: `${origin}/opportunities/${opp.slug}`,
          }
        : {
            title: 'Opportunity not found — OpportunityForUs (OFU)',
            description:
              'This opportunity could not be found or is no longer published on OpportunityForUs.',
            canonicalUrl: `${origin}${req.originalUrl}`,
          };

      html = injectPageSeo(html, meta);
      res.status(opp ? 200 : 404).setHeader('Content-Type', 'text/html').send(html);
    });

    app.get('/explore', (req: Request, res: Response) => {
      if (!fs.existsSync(distIndexPath)) {
        res.status(404).send('Not found');
        return;
      }
      let html = fs.readFileSync(distIndexPath, 'utf-8');
      const origin = getSiteOrigin(req);
      html = injectPageSeo(html, {
        title: 'Explore Opportunities — OpportunityForUs (OFU)',
        description:
          'Search and filter opportunities across skilled trades, agriculture, education, work, funding, creative industries, business, and community impact.',
        canonicalUrl: `${origin}/explore`,
      });
      res.status(200).setHeader('Content-Type', 'text/html').send(html);
    });

    app.get('/admin*', (req: Request, res: Response) => {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.setHeader('Cache-Control', 'no-store');
      if (!fs.existsSync(distIndexPath)) {
        res.status(404).send('Not found');
        return;
      }
      let html = fs.readFileSync(distIndexPath, 'utf-8');
      const origin = getSiteOrigin(req);
      html = injectPageSeo(html, {
        title: 'Admin — OpportunityForUs (OFU)',
        description: 'Restricted staff workspace.',
        canonicalUrl: `${origin}/admin`,
      });
      res.status(200).setHeader('Content-Type', 'text/html').send(html);
    });

    app.get('*', (_req: Request, res: Response) => {
      if (fs.existsSync(distIndexPath)) {
        res.sendFile(distIndexPath);
      } else {
        res.status(404).send('Not found');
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
