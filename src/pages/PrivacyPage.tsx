import { BackButton } from '../components/BackButton';

interface PrivacyPageProps {
  hasPreviousPage: boolean;
  onBack: () => void;
  onNavigate: (path: string) => void;
}

export function PrivacyPage({
  hasPreviousPage,
  onBack,
  onNavigate,
}: PrivacyPageProps) {
  return (
    <div className="bg-canvas min-h-[70vh]">
      <section className="surface-primary ofu-navy-band text-white">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 space-y-5">
          <div className="[&_button]:text-slate-200 [&_button]:hover:text-white [&_button]:hover:bg-white/10 [&_button]:border-white/25 [&_button]:bg-white/5">
            <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />
          </div>

          <header className="space-y-2.5 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#FCA311]">
              Last updated: December 2026
            </p>
            <h1 className="font-display text-3xl font-extrabold text-white sm:text-4xl">
              Privacy Policy
            </h1>
            <p className="text-base leading-relaxed text-slate-200">
              OpportunityForUs respects your privacy. Here is what we collect, why we
              collect it, and how you stay in control—written in plain language.
            </p>
          </header>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 space-y-8">

      <div className="space-y-6">
        <section className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-2.5">
          <h2 className="text-xl font-semibold text-primary">
            1. What you can do without an account
          </h2>
          <p className="text-sm leading-relaxed text-ink sm:text-base">
            Anyone can search, filter, and read published opportunities without signing
            up or sharing personal details.
          </p>
        </section>

        <section className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-2.5">
          <h2 className="text-xl font-semibold text-primary">
            2. Information we collect when you create an account
          </h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink sm:text-base">
            <li>
              <strong>Required account details:</strong> your name, email address, and
              country so we can create your account, verify your email, and keep your
              sign-in secure.
            </li>
            <li>
              <strong>Optional profile preferences:</strong> interests, skills,
              professions, preferred locations, and (strictly optional) education notes.
              You can leave these blank or update them anytime.
            </li>
            <li>
              <strong>Your activity:</strong> opportunities you choose to save, recently
              viewed items shown in your dashboard, and any listing reports you submit.
            </li>
          </ul>
        </section>

        <section className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-2.5">
          <h2 className="text-xl font-semibold text-primary">
            3. How we use your information
          </h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink sm:text-base">
            <li>To let you sign in safely and manage your verified account.</li>
            <li>
              To show your saved opportunities, upcoming deadlines, and recently viewed
              listings privately on your dashboard.
            </li>
            <li>To review listing reports and keep the directory accurate and safe.</li>
            <li>
              To send essential account emails such as email verification and password
              resets.
            </li>
          </ul>
          <p className="text-sm leading-relaxed text-ink-muted sm:text-base pt-1">
            We never sell your personal information or share your private saved items
            with other users.
          </p>
        </section>

        <section className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-2.5">
          <h2 className="text-xl font-semibold text-primary">
            4. Local storage &amp; cookies
          </h2>
          <p className="text-sm leading-relaxed text-ink sm:text-base">
            OpportunityForUs uses lightweight browser storage only to keep you signed
            in, remember whether you have already seen the brief homepage intro during
            the current visit, and keep navigation fast. We do not run invasive
            advertising trackers.
          </p>
        </section>

        <section className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-2.5">
          <h2 className="text-xl font-semibold text-primary">
            5. External links and applications
          </h2>
          <p className="text-sm leading-relaxed text-ink sm:text-base">
            Every opportunity links directly to the publishing organisation’s official
            website. Once you leave OpportunityForUs to apply, that organisation’s own
            privacy policy applies. Please check their terms before sharing sensitive
            documents.
          </p>
        </section>

        <section className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-2.5">
          <h2 className="text-xl font-semibold text-primary">
            6. Your choices and account removal
          </h2>
          <p className="text-sm leading-relaxed text-ink sm:text-base">
            You can update or clear optional profile fields and saved opportunities at
            any time from your Account and Saved pages. To request a copy or permanent
            deletion of your account data, email{' '}
            <a
              href="mailto:hello.opportunityforus@gmail.com"
              className="font-semibold text-primary underline underline-offset-4 break-all"
            >
              hello.opportunityforus@gmail.com
            </a>{' '}
            or reach out via the{' '}
            <a
              href="/contact"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/contact');
              }}
              className="font-semibold text-primary underline underline-offset-4"
            >
              Contact page
            </a>
            .
          </p>
        </section>
      </div>
    </div>
    </div>
  );
}
