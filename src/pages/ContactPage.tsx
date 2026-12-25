import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  Flag,
  Globe,
  HelpCircle,
  Mail,
  Send,
} from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { OFU_FAQS } from '../data/faqContent';

interface ContactPageProps {
  hasPreviousPage: boolean;
  onBack: () => void;
  onNavigate: (path: string) => void;
}

const CONTACT_EMAIL = 'hello.opportunityforus@gmail.com';

const TOPICS = [
  { value: 'General question', label: 'General question' },
  { value: 'Listing correction', label: 'Listing correction or expired link' },
  { value: 'Report an issue', label: 'Report a site issue or suspicious listing' },
  { value: 'Organisation submission', label: 'Organisation wanting to share an opportunity' },
  { value: 'Partnership', label: 'Partnership or feedback' },
];

export function ContactPage({
  hasPreviousPage,
  onBack,
  onNavigate,
}: ContactPageProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState(TOPICS[0].value);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [preparedMailto, setPreparedMailto] = useState<string | null>(null);
  const [preparedText, setPreparedText] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanMessage = message.trim();

    if (!cleanName) {
      setError('Please enter your name so we know how to address you.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address so we can reply.');
      return;
    }
    if (cleanMessage.length < 10) {
      setError('Please write a short message (at least 10 characters).');
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          topic,
          message: cleanMessage,
        }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        mailtoUrl?: string;
        formattedMessage?: string;
        error?: string;
      };

      if (!res.ok || !json.mailtoUrl || !json.mailtoUrl.startsWith('mailto:')) {
        setError(
          json.error || 'Could not prepare your message right now. Please try again.'
        );
        return;
      }

      setPreparedMailto(json.mailtoUrl);
      setPreparedText(json.formattedMessage ?? cleanMessage);
    } catch {
      setError('Could not connect right now. Please try again in a moment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(preparedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  const previewFaqs = OFU_FAQS.slice(0, 4);

  return (
    <div className="bg-canvas min-h-[70vh]">
      <section className="surface-primary ofu-navy-band text-white">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 space-y-5">
          <div className="[&_button]:text-slate-200 [&_button]:hover:text-white [&_button]:hover:bg-white/10 [&_button]:border-white/25 [&_button]:bg-white/5">
            <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />
          </div>

          <header className="space-y-2.5 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#FCA311]">
              Get in Touch
            </p>
            <h1 className="font-display text-3xl font-extrabold text-white sm:text-4xl">
              Contact OpportunityForUs
            </h1>
            <p className="text-base leading-relaxed text-slate-200">
              Questions, feedback, listing corrections, organisation enquiries, or technical
              issues can all be sent to our official team inbox.
            </p>
          </header>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 space-y-10">

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Direct Contact Form */}
        <section
          aria-labelledby="contact-form-heading"
          className="lg:col-span-7 rounded-[var(--radius-card)] border border-hairline bg-card p-5 sm:p-6 space-y-5"
        >
          <div className="space-y-1">
            <h2
              id="contact-form-heading"
              className="text-xl font-semibold text-primary"
            >
              Send us a message
            </h2>
            <p className="text-sm leading-relaxed text-ink-muted">
              Fill in the details below to prepare an email addressed straight to{' '}
              <span className="font-semibold text-primary break-all">
                {CONTACT_EMAIL}
              </span>
              . No account is required.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="contact-name"
                  className="block text-sm font-semibold text-primary"
                >
                  Your name <span aria-hidden="true">*</span>
                </label>
                <input
                  id="contact-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setPreparedMailto(null);
                  }}
                  placeholder="e.g. Amina Bello"
                  className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 text-sm text-ink placeholder:text-ink-muted"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="contact-email"
                  className="block text-sm font-semibold text-primary"
                >
                  Email address <span aria-hidden="true">*</span>
                </label>
                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setPreparedMailto(null);
                  }}
                  placeholder="you@example.com"
                  className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 text-sm text-ink placeholder:text-ink-muted"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="contact-topic"
                className="block text-sm font-semibold text-primary"
              >
                What is this about?
              </label>
              <select
                id="contact-topic"
                name="topic"
                value={topic}
                onChange={(e) => {
                  setTopic(e.target.value);
                  setPreparedMailto(null);
                }}
                className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 text-sm text-ink"
              >
                {TOPICS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="contact-message"
                className="block text-sm font-semibold text-primary"
              >
                Message <span aria-hidden="true">*</span>
              </label>
              <textarea
                id="contact-message"
                name="message"
                rows={5}
                required
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  setPreparedMailto(null);
                }}
                placeholder="Write your question, issue details, or opportunity link here..."
                className="w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-[var(--radius-control)] border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm text-red-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="ofu-btn-interactive inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-sm font-bold text-ink hover:bg-accent-hover disabled:opacity-50 sm:w-auto cursor-pointer"
            >
              <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{submitting ? 'Preparing...' : 'Prepare email'}</span>
            </button>
          </form>

          {preparedMailto && (
            <div
              role="status"
              aria-live="polite"
              className="space-y-3 rounded-[var(--radius-control)] border border-verified/40 bg-verified-surface p-4 text-sm text-ink"
            >
              <p className="font-semibold text-primary">
                Your message is ready to send.
              </p>
              <p className="text-ink-muted">
                This preview site does not send contact form emails automatically yet.
                Open your email app below with everything filled in, or copy your
                message to paste into any inbox.
              </p>
              <div className="flex flex-wrap gap-2.5">
                <a
                  href={preparedMailto}
                  className="ofu-btn-interactive inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-primary px-4 py-2 text-sm font-semibold text-surface-white hover:bg-primary-hover"
                >
                  <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Open in email app</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="ofu-btn-interactive inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] border border-primary/35 bg-surface-white px-4 py-2 text-sm font-semibold text-primary hover:bg-card cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 shrink-0 text-verified" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Copy message</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Direct info & Report an issue */}
        <aside className="lg:col-span-5 space-y-4">
          <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-5 space-y-2.5">
            <div className="flex items-center gap-2.5 text-primary">
              <Mail className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2 className="font-sans text-base font-semibold text-primary">
                Official email
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-ink-muted">
              Email us directly anytime for support, corrections, or privacy requests:
            </p>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="inline-block text-sm font-semibold text-primary underline underline-offset-4 break-all"
            >
              {CONTACT_EMAIL}
            </a>
          </div>

          <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-5 space-y-2.5">
            <div className="flex items-center gap-2.5 text-primary">
              <Globe className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2 className="font-sans text-base font-semibold text-primary">
                Official website
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-ink-muted">
              We never collect applications for third-party programmes or ask for
              payments to browse listings.
            </p>
            <p className="text-sm font-semibold text-primary">
              https://opportunityforus.tech
            </p>
          </div>

          <div
            id="report-an-issue"
            className="rounded-[var(--radius-card)] border border-primary/25 bg-card p-5 space-y-3"
          >
            <div className="flex items-center gap-2.5 text-primary">
              <Flag className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2 className="font-sans text-base font-semibold text-primary">
                Report an issue or suspicious listing
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-ink-muted">
              To report a specific opportunity that looks suspicious, expired, or
              inaccurate, open that listing and click{' '}
              <strong className="text-ink">“Report this listing”</strong>. For site
              bugs, use the form here and select “Report a site issue”.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <a
                href="/explore"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/explore');
                }}
                className="ofu-btn-interactive inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-primary px-4 py-2 text-sm font-semibold text-surface-white hover:bg-primary-hover"
              >
                <span>Browse listings</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
              <a
                href="/for-organisations"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/for-organisations');
                }}
                className="ofu-btn-interactive inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] border border-primary/35 bg-surface-white px-4 py-2 text-sm font-semibold text-primary hover:bg-canvas"
              >
                Submit an opportunity
              </a>
            </div>
          </div>
        </aside>
      </div>

      {/* Quick FAQ Section on Contact */}
      <section aria-labelledby="contact-faq-heading" className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-center gap-2 text-primary">
            <HelpCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h2
              id="contact-faq-heading"
              className="text-2xl font-semibold text-primary"
            >
              Frequently asked questions
            </h2>
          </div>
          <a
            href="/faq"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/faq');
            }}
            className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            <span>View all {OFU_FAQS.length} answers</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </a>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {previewFaqs.map((item) => (
            <article
              key={item.id}
              className="rounded-[var(--radius-card)] border border-hairline bg-card p-5 space-y-2"
            >
              <h3 className="font-sans text-base font-semibold text-primary">
                {item.question}
              </h3>
              <p className="text-sm leading-relaxed text-ink-muted">
                {item.answer}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
    </div>
  );
}
