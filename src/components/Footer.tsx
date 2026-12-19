import { ModalIntent } from './Header';

interface FooterProps {
  onNavigate: (path: string) => void;
  onOpenIntent: (intent: ModalIntent) => void;
}

export function Footer({ onNavigate, onOpenIntent }: FooterProps) {
  const handleLink = (
    e: React.MouseEvent<HTMLAnchorElement>,
    path: string
  ) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <footer className="surface-primary bg-primary text-surface-white">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          {/* Brand Summary */}
          <div className="md:col-span-5 space-y-3">
            <p className="font-display text-xl font-semibold tracking-tight text-surface-white">
              OpportunityForUs (OFU)
            </p>
            <p className="text-sm font-medium text-surface-white">
              Opportunities Without Limits.
            </p>
            <p className="max-w-sm text-sm leading-relaxed text-surface-white/90">
              Built in Nigeria. Open to everyone. Designed for global impact.
              No degree, CV, or specific background is ever required to use this
              platform.
            </p>
          </div>

          {/* Explore & Help Links */}
          <div className="md:col-span-3 space-y-3">
            <h2 className="font-sans text-sm font-semibold text-surface-white">
              Explore &amp; Help
            </h2>
            <ul className="space-y-1.5 text-sm">
              <li>
                <a
                  href="/explore"
                  onClick={(e) => handleLink(e, '/explore')}
                  className="inline-flex min-h-8 items-center text-surface-white/90 underline-offset-4 hover:underline decoration-accent"
                >
                  Explore Opportunities
                </a>
              </li>
              <li>
                <a
                  href="/categories"
                  onClick={(e) => handleLink(e, '/categories')}
                  className="inline-flex min-h-8 items-center text-surface-white/90 underline-offset-4 hover:underline decoration-accent"
                >
                  All 13 Categories
                </a>
              </li>
              <li>
                <a
                  href="/about"
                  onClick={(e) => handleLink(e, '/about')}
                  className="inline-flex min-h-8 items-center text-surface-white/90 underline-offset-4 hover:underline decoration-accent"
                >
                  About &amp; Verification
                </a>
              </li>
              <li>
                <a
                  href="/faq"
                  onClick={(e) => handleLink(e, '/faq')}
                  className="inline-flex min-h-8 items-center text-surface-white/90 underline-offset-4 hover:underline decoration-accent"
                >
                  FAQ
                </a>
              </li>
            </ul>
          </div>

          {/* Contact & Organisations */}
          <div className="md:col-span-4 space-y-3">
            <h2 className="font-sans text-sm font-semibold text-surface-white">
              Contact &amp; Organisations
            </h2>
            <ul className="space-y-1.5 text-sm">
              <li>
                <a
                  href="/for-organisations"
                  onClick={(e) => handleLink(e, '/for-organisations')}
                  className="inline-flex min-h-8 items-center text-surface-white/90 underline-offset-4 hover:underline decoration-accent"
                >
                  For Organisations (Post an Opportunity)
                </a>
              </li>
              <li>
                <a
                  href="/contact"
                  onClick={(e) => handleLink(e, '/contact')}
                  className="inline-flex min-h-8 items-center text-surface-white/90 underline-offset-4 hover:underline decoration-accent"
                >
                  Contact &amp; Report an Issue
                </a>
              </li>
              <li>
                <a
                  href="mailto:hello.opportunityforus@gmail.com"
                  className="inline-flex min-h-8 items-center text-surface-white underline underline-offset-4 decoration-surface-white/60 hover:decoration-accent break-all"
                >
                  hello.opportunityforus@gmail.com
                </a>
              </li>
              <li>
                <a
                  href="https://opportunityforus.tech"
                  className="inline-flex min-h-8 items-center text-surface-white/90 underline underline-offset-4 decoration-surface-white/60 hover:decoration-accent"
                >
                  https://opportunityforus.tech
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-surface-white/20 pt-6 text-xs text-surface-white/90 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} OpportunityForUs (OFU). Open to everyone.</p>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="/privacy"
              onClick={(e) => handleLink(e, '/privacy')}
              className="inline-flex min-h-8 items-center underline underline-offset-4 decoration-surface-white/50 hover:decoration-accent"
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => handleLink(e, '/terms')}
              className="inline-flex min-h-8 items-center underline underline-offset-4 decoration-surface-white/50 hover:decoration-accent"
            >
              Terms of Use
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
