import { ModalIntent } from './Header';
import { BrandLogo } from './BrandLogo';

interface FooterProps {
  onNavigate: (path: string) => void;
  onOpenIntent: (intent: ModalIntent) => void;
}

const MARQUEE_ITEMS = [
  'Opportunities without limits',
  'Open to everyone — no degree or CV required to browse',
  'Scholarships, grants, fellowships, jobs, training & competitions',
  'Real deadlines and direct links to official publishers',
  'Built in Nigeria · Open globally',
];

export function Footer({ onNavigate }: FooterProps) {
  const handleLink = (
    e: React.MouseEvent<HTMLAnchorElement>,
    path: string
  ) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <>
      <div
        role="region"
        aria-label="Platform highlights"
        className="ofu-marquee w-full overflow-hidden border-t border-white/10 bg-[#081736] py-2 text-xs text-slate-300"
      >
        <p className="sr-only">{MARQUEE_ITEMS.join(' · ')}</p>
        <div
          aria-hidden="true"
          className="ofu-marquee-track [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]"
        >
          {[0, 1].map((copyIdx) => (
            <div
              key={copyIdx}
              className="flex shrink-0 items-center whitespace-nowrap"
            >
              {MARQUEE_ITEMS.map((item, idx) => (
                <span key={`${copyIdx}-${idx}`} className="inline-flex items-center">
                  <span className="px-4 font-medium tracking-wide">{item}</span>
                  <span className="text-[#FCA311]/75" aria-hidden="true">
                    ·
                  </span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <footer className="surface-primary bg-[#0B1F44] text-white border-t border-white/10">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          {/* Brand Identity */}
          <div className="md:col-span-5 space-y-4">
            <a
              href="/"
              onClick={(e) => handleLink(e, '/')}
              className="inline-flex focus-visible:rounded-lg"
            >
              <BrandLogo variant="light" size="md" showTagline />
            </a>
            <p className="max-w-sm text-base leading-relaxed text-slate-200">
              Built in Nigeria. Open to everyone. Designed for global impact.
              An inclusive platform connecting people to scholarships, jobs,
              grants, training, competitions, and business opportunities.
            </p>
          </div>

          {/* Platform Links */}
          <div className="md:col-span-2 space-y-3">
            <h2 className="font-sans text-base font-semibold text-white">
              Platform
            </h2>
            <ul className="space-y-1.5 text-base">
              <li>
                <a
                  href="/explore"
                  onClick={(e) => handleLink(e, '/explore')}
                  className="inline-flex min-h-10 items-center text-slate-200 hover:text-white underline-offset-4 hover:underline decoration-[#FCA311]"
                >
                  Explore
                </a>
              </li>
              <li>
                <a
                  href="/categories"
                  onClick={(e) => handleLink(e, '/categories')}
                  className="inline-flex min-h-10 items-center text-slate-200 hover:text-white underline-offset-4 hover:underline decoration-[#FCA311]"
                >
                  Categories
                </a>
              </li>
              <li>
                <a
                  href="/for-organisations"
                  onClick={(e) => handleLink(e, '/for-organisations')}
                  className="inline-flex min-h-10 items-center text-slate-200 hover:text-white underline-offset-4 hover:underline decoration-[#FCA311]"
                >
                  For Organisations
                </a>
              </li>
            </ul>
          </div>

          {/* Company & Trust */}
          <div className="md:col-span-2 space-y-3">
            <h2 className="font-sans text-base font-semibold text-white">
              Company
            </h2>
            <ul className="space-y-1.5 text-base">
              <li>
                <a
                  href="/about"
                  onClick={(e) => handleLink(e, '/about')}
                  className="inline-flex min-h-10 items-center text-slate-200 hover:text-white underline-offset-4 hover:underline decoration-[#FCA311]"
                >
                  About &amp; Trust
                </a>
              </li>
              <li>
                <a
                  href="/faq"
                  onClick={(e) => handleLink(e, '/faq')}
                  className="inline-flex min-h-10 items-center text-slate-200 hover:text-white underline-offset-4 hover:underline decoration-[#FCA311]"
                >
                  FAQ
                </a>
              </li>
              <li>
                <a
                  href="/contact"
                  onClick={(e) => handleLink(e, '/contact')}
                  className="inline-flex min-h-10 items-center text-slate-200 hover:text-white underline-offset-4 hover:underline decoration-[#FCA311]"
                >
                  Contact
                </a>
              </li>
            </ul>
          </div>

          {/* Direct Contact */}
          <div className="md:col-span-3 space-y-3">
            <h2 className="font-sans text-base font-semibold text-white">
              Get in touch
            </h2>
            <ul className="space-y-1.5 text-base">
              <li>
                <a
                  href="mailto:hello.opportunityforus@gmail.com"
                  className="inline-flex min-h-10 items-center text-white underline underline-offset-4 decoration-slate-400 hover:decoration-[#FCA311] break-all"
                >
                  hello.opportunityforus@gmail.com
                </a>
              </li>
              <li>
                <a
                  href="https://opportunityforus.tech"
                  className="inline-flex min-h-10 items-center text-slate-200 hover:text-white underline-offset-4 hover:underline decoration-[#FCA311]"
                >
                  opportunityforus.tech
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/15 pt-6 text-sm text-slate-300 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} OpportunityForUs (OFU). Open to everyone.</p>
          <div className="flex flex-wrap items-center gap-6">
            <a
              href="/privacy"
              onClick={(e) => handleLink(e, '/privacy')}
              className="inline-flex min-h-10 items-center hover:text-white underline underline-offset-4 decoration-slate-500 hover:decoration-[#FCA311]"
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => handleLink(e, '/terms')}
              className="inline-flex min-h-10 items-center hover:text-white underline underline-offset-4 decoration-slate-500 hover:decoration-[#FCA311]"
            >
              Terms of Use
            </a>
          </div>
        </div>
      </div>
    </footer>
    </>
  );
}
