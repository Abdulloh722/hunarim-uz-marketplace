import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { SeoHead } from '../../components/ui/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { infoPagesContent, type InfoArticleSection } from '../../i18n/infoPagesContent';
import { marketplaceService } from '../../services/marketplaceService';
import type { ReportItem } from '../../types/marketplace';

interface InfoShellProps {
  title: string;
  subtitle: string;
  canonicalPath?: string;
  noIndex?: boolean;
  structuredData?: Record<string, unknown>;
  children: React.ReactNode;
}

function InfoShell({
  title,
  subtitle,
  canonicalPath,
  noIndex = false,
  structuredData,
  children,
}: InfoShellProps) {
  return (
    <PublicLayout>
      <SeoHead
        title={title}
        description={subtitle}
        canonicalPath={canonicalPath}
        noIndex={noIndex}
        structuredData={structuredData}
      />
      <div className="max-w-[920px] mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#14171d] dark:text-[#f4f4f0]">
            {title}
          </h1>
          <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-2 leading-relaxed">{subtitle}</p>
        </div>
        <div className="p-6 sm:p-8 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-6 text-sm leading-relaxed text-[#14171d] dark:text-[#f4f4f0]">
          {children}
        </div>
      </div>
    </PublicLayout>
  );
}

function ArticleSectionList({ sections }: { sections: InfoArticleSection[] }) {
  return (
    <div className="space-y-6">
      {sections.map((section) => (
        <section key={section.heading} className="space-y-2.5">
          <h2 className="text-base font-semibold text-[#14171d] dark:text-[#f4f4f0]">
            {section.heading}
          </h2>
          {section.paragraphs.map((p, idx) => (
            <p key={idx} className="text-[#525866] dark:text-[#a1a7b3]">
              {p}
            </p>
          ))}
          {section.bullets && section.bullets.length > 0 && (
            <ul className="list-disc pl-5 space-y-1.5 text-[#525866] dark:text-[#a1a7b3]">
              {section.bullets.map((b, idx) => (
                <li key={idx}>{b}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}

function PreLaunchEntityBox() {
  const { language } = useLanguage();
  const c = infoPagesContent[language].common;

  return (
    <aside className="p-4 sm:p-5 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-[#1d4e89] dark:text-[#7db3f5]">
          {c.preLaunchEntityTitle}
        </h2>
        <span className="text-xs text-[#525866] dark:text-[#a1a7b3]">
          {c.lastUpdatedLabel}: {c.lastUpdatedDate}
        </span>
      </div>
      <p className="text-xs text-[#525866] dark:text-[#a1a7b3] leading-relaxed">
        {c.preLaunchEntityNote}
      </p>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#e4e2da] dark:border-[#272c36] text-xs">
        {c.preLaunchFields.map((field) => (
          <div key={field.label}>
            <dt className="text-[#525866] dark:text-[#a1a7b3]">{field.label}</dt>
            <dd className="font-medium text-[#14171d] dark:text-[#f4f4f0] mt-0.5">{field.value}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}

export function AboutPage() {
  const { language } = useLanguage();
  const copy = infoPagesContent[language].about;

  return (
    <InfoShell title={copy.title} subtitle={copy.subtitle} canonicalPath="/about">
      <div className="space-y-4 text-[#525866] dark:text-[#a1a7b3]">
        {copy.paragraphs.map((p, idx) => (
          <p key={idx}>{p}</p>
        ))}
      </div>
      <div className="pt-4 border-t border-[#e4e2da] dark:border-[#272c36] space-y-4">
        <h2 className="text-base font-semibold">{copy.pillarsTitle}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {copy.pillars.map((pillar) => (
            <div
              key={pillar.title}
              className="p-4 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] space-y-1.5"
            >
              <h3 className="font-semibold text-sm">{pillar.title}</h3>
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3] leading-relaxed">{pillar.body}</p>
            </div>
          ))}
        </div>
      </div>
    </InfoShell>
  );
}

export function HowItWorksPage() {
  const { language } = useLanguage();
  const copy = infoPagesContent[language].howItWorks;

  return (
    <InfoShell title={copy.title} subtitle={copy.subtitle} canonicalPath="/how-it-works">
      <ol className="space-y-4 list-decimal pl-5">
        {copy.steps.map((step) => (
          <li key={step.title} className="space-y-1">
            <strong className="text-[#14171d] dark:text-[#f4f4f0]">{step.title}:</strong>{' '}
            <span className="text-[#525866] dark:text-[#a1a7b3]">{step.body}</span>
          </li>
        ))}
      </ol>
    </InfoShell>
  );
}

export function SellerGuidePage() {
  const { language } = useLanguage();
  const copy = infoPagesContent[language].sellerGuide;

  return (
    <InfoShell title={copy.title} subtitle={copy.subtitle} canonicalPath="/seller-guide">
      <ArticleSectionList sections={copy.sections} />
      <div className="pt-4 border-t border-[#e4e2da] dark:border-[#272c36] flex flex-wrap items-center gap-3">
        <Link
          to="/register?role=artisan"
          className="inline-block px-4 py-2.5 rounded-md bg-[#1d4e89] hover:bg-[#153b68] text-white text-xs font-medium"
        >
          {copy.ctaButton}
        </Link>
        <Link
          to="/faq#artisan-faq"
          className="inline-block px-4 py-2.5 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a]"
        >
          {copy.faqLinkLabel}
        </Link>
      </div>
    </InfoShell>
  );
}

export function BuyerGuidePage() {
  const { language } = useLanguage();
  const copy = infoPagesContent[language].buyerGuide;

  return (
    <InfoShell title={copy.title} subtitle={copy.subtitle} canonicalPath="/buyer-guide">
      <ArticleSectionList sections={copy.sections} />
      <div className="pt-4 border-t border-[#e4e2da] dark:border-[#272c36]">
        <Link
          to="/shipping"
          className="inline-block px-4 py-2.5 rounded-md bg-[#1d4e89] hover:bg-[#153b68] text-white text-xs font-medium"
        >
          {copy.shippingLinkLabel}
        </Link>
      </div>
    </InfoShell>
  );
}

export function ShippingReturnsPage() {
  const { language } = useLanguage();
  const copy = infoPagesContent[language].shippingReturns;

  return (
    <InfoShell title={copy.title} subtitle={copy.subtitle} canonicalPath="/shipping">
      <div className="space-y-4">
        <h2 className="text-base font-semibold">{copy.methodsTitle}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {copy.methods.map((row) => (
            <div
              key={row.method}
              className="p-4 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] space-y-1.5"
            >
              <p className="font-semibold text-sm">{row.method}</p>
              <p className="font-mono-tabular text-xs font-semibold text-[#1d4e89] dark:text-[#7db3f5]">
                {row.cost} · {row.eta}
              </p>
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3] leading-relaxed">{row.notes}</p>
            </div>
          ))}
        </div>
        <div className="p-3.5 rounded-md bg-amber-50/80 dark:bg-amber-500/10 border border-amber-500/30 text-xs font-medium text-amber-900 dark:text-amber-200">
          {copy.freeThresholdBanner}
        </div>
      </div>

      <ArticleSectionList sections={copy.sections} />
    </InfoShell>
  );
}

export function FaqPage() {
  const { language } = useLanguage();
  const copy = infoPagesContent[language].faq;

  const faqStructuredData = useMemo(() => {
    const allItems = [...copy.buyerItems, ...copy.artisanItems];
    return {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: allItems.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    };
  }, [copy]);

  return (
    <InfoShell
      title={copy.title}
      subtitle={copy.subtitle}
      canonicalPath="/faq"
      structuredData={faqStructuredData}
    >
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#14171d] dark:text-[#f4f4f0]">
          {copy.buyerSectionTitle}
        </h2>
        <div className="space-y-4">
          {copy.buyerItems.map((item) => (
            <div
              key={item.question}
              className="p-4 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36]"
            >
              <h3 className="font-semibold text-sm">{item.question}</h3>
              <p className="text-[#525866] dark:text-[#a1a7b3] mt-1.5 text-xs sm:text-sm leading-relaxed">
                {item.answer}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section id="artisan-faq" className="pt-6 border-t border-[#e4e2da] dark:border-[#272c36] space-y-4 scroll-mt-20">
        <div>
          <h2 className="text-lg font-semibold text-[#14171d] dark:text-[#f4f4f0]">
            {copy.artisanSectionTitle}
          </h2>
          <p className="text-xs text-[#525866] dark:text-[#a1a7b3] mt-1">
            {copy.artisanSectionSubtitle}
          </p>
        </div>
        <div className="space-y-4">
          {copy.artisanItems.map((item) => (
            <div
              key={item.question}
              className="p-4 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36]"
            >
              <h3 className="font-semibold text-sm">{item.question}</h3>
              <p className="text-[#525866] dark:text-[#a1a7b3] mt-1.5 text-xs sm:text-sm leading-relaxed">
                {item.answer}
              </p>
            </div>
          ))}
        </div>
      </section>
    </InfoShell>
  );
}

export function HelpPage() {
  const { language } = useLanguage();
  const copy = infoPagesContent[language].help;

  return (
    <InfoShell title={copy.title} subtitle={copy.subtitle} canonicalPath="/help">
      <p className="text-[#525866] dark:text-[#a1a7b3]">{copy.intro}</p>
      <div className="flex flex-wrap gap-3">
        <Link
          to="/contact"
          className="px-4 py-2.5 rounded-md bg-[#1d4e89] hover:bg-[#153b68] text-white text-xs font-medium"
        >
          {copy.contactButton}
        </Link>
        <Link
          to="/report"
          className="px-4 py-2.5 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a]"
        >
          {copy.reportButton}
        </Link>
        <Link
          to="/shipping"
          className="px-4 py-2.5 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a]"
        >
          {copy.shippingButton}
        </Link>
        <Link
          to="/faq"
          className="px-4 py-2.5 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium hover:bg-[#f3f2ee] dark:hover:bg-[#1e222a]"
        >
          {copy.faqButton}
        </Link>
      </div>
    </InfoShell>
  );
}

export function TermsPage() {
  const { language } = useLanguage();
  const copy = infoPagesContent[language].terms;

  return (
    <InfoShell title={copy.title} subtitle={copy.subtitle} canonicalPath="/terms">
      <PreLaunchEntityBox />
      <ArticleSectionList sections={copy.sections} />
    </InfoShell>
  );
}

export function PrivacyPage() {
  const { language } = useLanguage();
  const copy = infoPagesContent[language].privacy;

  return (
    <InfoShell title={copy.title} subtitle={copy.subtitle} canonicalPath="/privacy">
      <PreLaunchEntityBox />
      <ArticleSectionList sections={copy.sections} />
    </InfoShell>
  );
}

export function ContactPage() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const { refreshData } = useMarketplace();
  const copy = infoPagesContent[language].contact;
  const [name, setName] = useState(user?.fullName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !subject.trim() || !message.trim()) return;
    marketplaceService.submitSupportTicket({
      userId: user?.id,
      name,
      email,
      subject,
      message,
    });
    refreshData();
    setSent(true);
    setSubject('');
    setMessage('');
  };

  return (
    <InfoShell title={copy.title} subtitle={copy.subtitle} canonicalPath="/contact">
      <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">{copy.supportHoursNote}</p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="contact-name" className="block text-xs font-medium mb-1">
              {copy.nameLabel}
            </label>
            <input
              id="contact-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36]"
            />
          </div>
          <div>
            <label htmlFor="contact-email" className="block text-xs font-medium mb-1">
              {copy.emailLabel}
            </label>
            <input
              id="contact-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36]"
            />
          </div>
        </div>
        <div>
          <label htmlFor="contact-subject" className="block text-xs font-medium mb-1">
            {copy.subjectLabel}
          </label>
          <input
            id="contact-subject"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36]"
          />
        </div>
        <div>
          <label htmlFor="contact-message" className="block text-xs font-medium mb-1">
            {copy.messageLabel}
          </label>
          <textarea
            id="contact-message"
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full p-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36]"
          />
        </div>
        {sent && <p className="text-xs text-[#15803d] dark:text-[#4ade80]">{copy.sentMessage}</p>}
        <button
          type="submit"
          className="px-5 py-2.5 min-h-10 rounded-md bg-[#1d4e89] hover:bg-[#153b68] text-white text-xs font-medium"
        >
          {copy.submitButton}
        </button>
      </form>
    </InfoShell>
  );
}

export function ReportPage() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const { refreshData } = useMarketplace();
  const copy = infoPagesContent[language].report;
  const [targetType, setTargetType] = useState<ReportItem['targetType']>('product');
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim() || !description.trim()) return;
    marketplaceService.submitReport({
      reporterId: user?.id,
      reporterName: user?.fullName ?? copy.guestFallbackName,
      targetType,
      reason,
      description,
    });
    refreshData();
    setSubmitted(true);
    setReason('');
    setDescription('');
  };

  return (
    <InfoShell title={copy.title} subtitle={copy.subtitle} canonicalPath="/report">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="report-type" className="block text-xs font-medium mb-1">
            {copy.typeLabel}
          </label>
          <select
            id="report-type"
            value={targetType}
            onChange={(e) => setTargetType(e.target.value as ReportItem['targetType'])}
            className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36]"
          >
            <option value="product">{copy.types.product}</option>
            <option value="artisan">{copy.types.artisan}</option>
            <option value="order">{copy.types.order}</option>
            <option value="other">{copy.types.other}</option>
          </select>
        </div>
        <div>
          <label htmlFor="report-reason" className="block text-xs font-medium mb-1">
            {copy.reasonLabel}
          </label>
          <input
            id="report-reason"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36]"
          />
        </div>
        <div>
          <label htmlFor="report-desc" className="block text-xs font-medium mb-1">
            {copy.descriptionLabel}
          </label>
          <textarea
            id="report-desc"
            rows={4}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full p-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36]"
          />
        </div>
        {submitted && <p className="text-xs text-[#15803d] dark:text-[#4ade80]">{copy.sentMessage}</p>}
        <button
          type="submit"
          className="px-5 py-2.5 min-h-10 rounded-md bg-[#1d4e89] hover:bg-[#153b68] text-white text-xs font-medium"
        >
          {copy.submitButton}
        </button>
      </form>
    </InfoShell>
  );
}

export function NotFoundPage() {
  const { language } = useLanguage();
  const copy = infoPagesContent[language].notFound;

  return (
    <PublicLayout>
      <SeoHead title={copy.seoTitle} noIndex />
      <div className="max-w-[700px] mx-auto px-4 py-20 text-center space-y-4">
        <p className="font-mono-tabular text-sm text-[#525866] dark:text-[#a1a7b3]">404</p>
        <h1 className="font-display text-4xl font-semibold">{copy.heading}</h1>
        <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">{copy.body}</p>
        <Link
          to="/"
          className="inline-block px-5 py-2.5 rounded-md bg-[#1d4e89] hover:bg-[#153b68] text-white text-xs font-medium"
        >
          {copy.homeButton}
        </Link>
      </div>
    </PublicLayout>
  );
}
