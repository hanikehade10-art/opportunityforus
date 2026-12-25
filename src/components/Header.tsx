import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from './BrandLogo';

export type ModalIntent = 'login' | 'signup' | 'post-opportunity';

interface HeaderProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  onOpenIntent?: (intent: ModalIntent) => void;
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
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, isVerified, role, signOut } = useAuth();
  const isStaff = isVerified && (role === 'admin' || role === 'moderator');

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
    <header className="fixed inset-x-0 top-0 z-40 border-b border-hairline bg-surface-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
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
                className={`relative inline-flex min-h-11 items-center py-2 text-base whitespace-nowrap shrink-0 ${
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
                className={`inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] px-3.5 text-sm font-semibold whitespace-nowrap shrink-0 ${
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
                className={`inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] px-3.5 text-sm font-semibold whitespace-nowrap shrink-0 ${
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
                className={`inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] px-3.5 text-sm font-semibold whitespace-nowrap shrink-0 ${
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
                  className={`inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] border px-3.5 text-sm font-semibold whitespace-nowrap shrink-0 ${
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
                className="inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover whitespace-nowrap shrink-0 cursor-pointer"
              >
                Log out
              </button>
            </>
          ) : user ? (
            <>
              <button
                type="button"
                onClick={() => handleNavAction('/verify-email')}
                className="inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] bg-accent px-4 text-sm font-bold text-primary hover:bg-accent-hover whitespace-nowrap shrink-0 cursor-pointer"
              >
                Verify email
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-white px-4 text-sm font-semibold text-primary hover:bg-surface-muted whitespace-nowrap shrink-0 cursor-pointer"
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <a
                href="/login"
                onClick={(e) => handleLinkClick(e, '/login')}
                className="inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] px-4 text-sm font-semibold text-primary hover:bg-surface-muted whitespace-nowrap shrink-0"
              >
                Log in
              </a>
              <a
                href="/signup"
                onClick={(e) => handleLinkClick(e, '/signup')}
                className="inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] bg-accent px-4 text-sm font-bold text-primary hover:bg-accent-hover shadow-sm whitespace-nowrap shrink-0"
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
          className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-surface-white text-primary hover:bg-surface-muted lg:hidden cursor-pointer"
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
          className="border-t border-hairline bg-white px-4 py-4 shadow-lg lg:hidden"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1.5">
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
                  className={`flex min-h-12 items-center rounded-[var(--radius-control)] px-3.5 text-base ${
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
                  className="inline-flex min-h-12 w-full items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-white px-4 py-2.5 text-base font-semibold text-primary hover:bg-surface-muted cursor-pointer"
                >
                  Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => handleNavAction('/saved')}
                  className="inline-flex min-h-12 w-full items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-white px-4 py-2.5 text-base font-semibold text-primary hover:bg-surface-muted cursor-pointer"
                >
                  Saved
                </button>
                <button
                  type="button"
                  onClick={() => handleNavAction('/account')}
                  className="inline-flex min-h-12 w-full items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-white px-4 py-2.5 text-base font-semibold text-primary hover:bg-surface-muted cursor-pointer"
                >
                  Account
                </button>
                {isStaff && (
                  <button
                    type="button"
                    onClick={() => handleNavAction('/admin')}
                    className="inline-flex min-h-12 w-full items-center justify-center rounded-[var(--radius-control)] border border-slate/40 bg-slate-soft px-4 py-2.5 text-base font-semibold text-primary hover:bg-slate/15 cursor-pointer"
                  >
                    Admin
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex min-h-12 w-full items-center justify-center rounded-[var(--radius-control)] bg-primary px-4 py-2.5 text-base font-semibold text-white hover:bg-primary-hover cursor-pointer"
                >
                  Log out
                </button>
              </>
            ) : user ? (
              <>
                <button
                  type="button"
                  onClick={() => handleNavAction('/verify-email')}
                  className="inline-flex min-h-12 w-full items-center justify-center rounded-[var(--radius-control)] bg-accent px-4 py-2.5 text-base font-bold text-primary hover:bg-accent-hover cursor-pointer"
                >
                  Verify email
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex min-h-12 w-full items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-white px-4 py-2.5 text-base font-semibold text-primary hover:bg-surface-muted cursor-pointer"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleNavAction('/login')}
                  className="inline-flex min-h-12 w-full items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-white px-4 py-2.5 text-base font-semibold text-primary hover:bg-surface-muted cursor-pointer"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => handleNavAction('/signup')}
                  className="inline-flex min-h-12 w-full items-center justify-center rounded-[var(--radius-control)] bg-accent px-4 py-2.5 text-base font-bold text-primary hover:bg-accent-hover cursor-pointer"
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
