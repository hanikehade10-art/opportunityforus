import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from './BrandLogo';

export type ModalIntent = 'login' | 'signup' | 'post-opportunity';

interface HeaderProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  onOpenIntent?: (intent: ModalIntent) => void;
  disableBlur?: boolean;
}

const NAV_ITEMS = [
  { label: 'Explore', path: '/explore' },
  { label: 'Categories', path: '/categories' },
  { label: 'About', path: '/about' },
  { label: 'Contact', path: '/contact' },
];

export function Header({
  currentPath,
  onNavigate,
  disableBlur = false,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { user, isVerified, role, signOut } = useAuth();
  const isStaff = isVerified && (role === 'admin' || role === 'moderator');
  const isHomeGlass = currentPath === '/';

  useEffect(() => {
    if (!isHomeGlass) {
      setScrolled(false);
      return;
    }
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isHomeGlass]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const handleLinkClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    targetPath: string
  ) => {
    event.preventDefault();
    setMobileMenuOpen(false);
    onNavigate(targetPath);
  };

  const handleNavAction = (targetPath: string) => {
    setMobileMenuOpen(false);
    onNavigate(targetPath);
  };

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    await signOut();
    if (
      currentPath.startsWith('/dashboard') ||
      currentPath.startsWith('/saved') ||
      currentPath.startsWith('/account') ||
      currentPath.startsWith('/profile') ||
      currentPath.startsWith('/admin')
    ) {
      onNavigate('/login');
    }
  };

  return (
    <header
      className={
        isHomeGlass
          ? `fixed inset-x-0 top-0 z-40 px-3 sm:px-5 ${
              scrolled ? 'pt-2' : 'pt-3 sm:pt-4'
            } pointer-events-none`
          : 'sticky top-0 z-40 border-b border-hairline bg-surface-white/95 backdrop-blur-md'
      }
    >
      <div
        className={
          isHomeGlass
            ? `ofu-glass-header pointer-events-auto mx-auto flex items-center justify-between gap-4 rounded-2xl border px-4 sm:px-6 ${
                disableBlur
                  ? 'ofu-glass-header-solid'
                  : 'ofu-glass-header-blur'
              } ${
                scrolled
                  ? 'max-w-5xl py-2.5 border-slate/35 shadow-[0_12px_30px_-14px_rgba(11,31,68,0.22)]'
                  : 'max-w-6xl py-3 border-white/80 shadow-[0_10px_28px_-14px_rgba(11,31,68,0.28)]'
              }`
            : 'mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8'
        }
      >
        {/* Brand Logo */}
        <a
          href="/"
          onClick={(e) => handleLinkClick(e, '/')}
          className="shrink-0 whitespace-nowrap focus-visible:rounded-lg"
          aria-label="OpportunityForUs Home"
        >
          <BrandLogo variant="dark" size="sm" />
        </a>

        {/* Desktop Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              currentPath === item.path ||
              (item.path === '/explore' && currentPath.startsWith('/explore')) ||
              (item.path === '/categories' &&
                currentPath.startsWith('/categories'));
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => handleLinkClick(e, item.path)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1 text-sm whitespace-nowrap shrink-0 transition-colors duration-150 ${
                  isActive
                    ? 'font-semibold text-primary'
                    : 'font-medium text-ink-muted hover:text-primary'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-accent"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Desktop Account Actions */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          {isVerified ? (
            <>
              <a
                href="/dashboard"
                onClick={(e) => handleLinkClick(e, '/dashboard')}
                className={`inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] ofu-btn-interactive px-3.5 text-sm font-semibold whitespace-nowrap shrink-0 ${
                  currentPath === '/dashboard'
                    ? 'bg-primary text-white'
                    : 'text-primary hover:bg-surface-muted'
                }`}
              >
                Dashboard
              </a>
              <a
                href="/saved"
                onClick={(e) => handleLinkClick(e, '/saved')}
                className={`inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] ofu-btn-interactive px-3.5 text-sm font-semibold whitespace-nowrap shrink-0 ${
                  currentPath === '/saved'
                    ? 'bg-primary text-white'
                    : 'text-primary hover:bg-surface-muted'
                }`}
              >
                Saved
              </a>
              <a
                href="/account"
                onClick={(e) => handleLinkClick(e, '/account')}
                className={`inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] ofu-btn-interactive px-3.5 text-sm font-semibold whitespace-nowrap shrink-0 ${
                  currentPath === '/account' || currentPath === '/profile'
                    ? 'bg-primary text-white'
                    : 'text-primary hover:bg-surface-muted'
                }`}
              >
                Account
              </a>
              {isStaff && (
                <a
                  href="/admin"
                  onClick={(e) => handleLinkClick(e, '/admin')}
                  className={`inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] ofu-btn-interactive border px-3.5 text-sm font-semibold whitespace-nowrap shrink-0 ${
                    currentPath.startsWith('/admin')
                      ? 'border-primary bg-primary text-white'
                      : 'border-slate/40 bg-slate-soft text-primary hover:bg-slate/15'
                  }`}
                >
                  Admin
                </a>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] ofu-btn-interactive bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover whitespace-nowrap shrink-0 cursor-pointer"
              >
                Log out
              </button>
            </>
          ) : user ? (
            <>
              <button
                type="button"
                onClick={() => handleNavAction('/verify-email')}
                className="inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] ofu-btn-interactive bg-accent px-4 text-sm font-bold text-primary hover:bg-accent-hover whitespace-nowrap shrink-0 cursor-pointer"
              >
                Verify email
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] ofu-btn-interactive border border-hairline bg-white px-4 text-sm font-semibold text-primary hover:bg-surface-muted whitespace-nowrap shrink-0 cursor-pointer"
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <a
                href="/login"
                onClick={(e) => handleLinkClick(e, '/login')}
                className="inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] ofu-btn-interactive px-4 text-sm font-semibold text-primary hover:bg-surface-muted whitespace-nowrap shrink-0"
              >
                Log in
              </a>
              <a
                href="/signup"
                onClick={(e) => handleLinkClick(e, '/signup')}
                className="inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] ofu-btn-interactive bg-accent px-4 text-sm font-bold text-primary hover:bg-accent-hover shadow-sm whitespace-nowrap shrink-0"
              >
                Join OFU
              </a>
            </>
          )}
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-navigation-panel"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="ofu-btn-interactive inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-surface-white text-primary lg:hidden cursor-pointer"
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-navigation-panel"
          className={
            isHomeGlass
              ? `ofu-fade-in pointer-events-auto mx-auto mt-2 ${
                  scrolled ? 'max-w-5xl' : 'max-w-6xl'
                } rounded-2xl border border-hairline bg-white px-4 py-4 shadow-xl lg:hidden`
              : 'ofu-fade-in border-t border-hairline bg-white px-4 py-4 shadow-lg lg:hidden'
          }
        >
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive =
                currentPath === item.path ||
                (item.path === '/explore' && currentPath.startsWith('/explore')) ||
                (item.path === '/categories' &&
                  currentPath.startsWith('/categories'));
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  className={`flex min-h-11 items-center rounded-[var(--radius-control)] px-3 text-base transition-colors ${
                    isActive
                      ? 'bg-slate-soft font-semibold text-primary'
                      : 'font-medium text-ink hover:bg-surface-muted hover:text-primary'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="mt-4 flex flex-col gap-2.5 border-t border-hairline pt-4">
            {isVerified ? (
              <>
                <button
                  type="button"
                  onClick={() => handleNavAction('/dashboard')}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-white px-4 py-2.5 text-sm font-semibold text-primary cursor-pointer"
                >
                  Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => handleNavAction('/saved')}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-white px-4 py-2.5 text-sm font-semibold text-primary cursor-pointer"
                >
                  Saved
                </button>
                <button
                  type="button"
                  onClick={() => handleNavAction('/account')}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-white px-4 py-2.5 text-sm font-semibold text-primary cursor-pointer"
                >
                  Account
                </button>
                {isStaff && (
                  <button
                    type="button"
                    onClick={() => handleNavAction('/admin')}
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-control)] border border-slate/40 bg-slate-soft px-4 py-2.5 text-sm font-semibold text-primary cursor-pointer"
                  >
                    Admin
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-control)] bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover cursor-pointer"
                >
                  Log out
                </button>
              </>
            ) : user ? (
              <>
                <button
                  type="button"
                  onClick={() => handleNavAction('/verify-email')}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-control)] bg-accent px-4 py-2.5 text-sm font-bold text-primary hover:bg-accent-hover cursor-pointer"
                >
                  Verify email
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-white px-4 py-2.5 text-sm font-semibold text-primary cursor-pointer"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleNavAction('/login')}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-white px-4 py-2.5 text-sm font-semibold text-primary cursor-pointer"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => handleNavAction('/signup')}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-control)] bg-accent px-4 py-2.5 text-sm font-bold text-primary hover:bg-accent-hover cursor-pointer"
                >
                  Join OpportunityForUs
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
