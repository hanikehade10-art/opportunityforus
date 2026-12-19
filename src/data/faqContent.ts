export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category: 'General' | 'Using OpportunityForUs' | 'Trust & Safety' | 'Organisations';
}

export const OFU_FAQS: FaqItem[] = [
  {
    id: 'only-for-students',
    question: 'Is OpportunityForUs only for students?',
    answer:
      'No. It is for everyone. OpportunityForUs is built for people of every background—students, graduates, job seekers, entrepreneurs, business owners, artisans, skilled workers, farmers, creative professionals, and community members alike.',
    category: 'General',
  },
  {
    id: 'degree-or-cv',
    question: 'Do I need a university degree, school name, or CV to use OpportunityForUs?',
    answer:
      'No. Your educational background, formal qualifications, profession, skill level, social status, financial status, or location never decide whether this platform is meant for you. Education fields are always optional.',
    category: 'General',
  },
  {
    id: 'is-it-free',
    question: 'Is it free to search and save opportunities?',
    answer:
      'Yes. Searching, reading full opportunity details, and saving opportunities with a free verified account cost nothing.',
    category: 'General',
  },
  {
    id: 'process-applications',
    question: 'Does OpportunityForUs process applications for listed programmes?',
    answer:
      'No. OpportunityForUs is a discovery directory only. Every listing links directly to the publishing organisation’s official site so you always apply straight at the source.',
    category: 'Using OpportunityForUs',
  },
  {
    id: 'what-types-listed',
    question: 'What types of opportunities can I find here?',
    answer:
      'You can browse 13 active categories, including Scholarships & Education, Grants & Funding, Jobs & Careers, Training & Fellowships, Competitions, Hackathons, Business & Entrepreneurship, Skilled Trades & Services, Agriculture & Farming, Creative & Media, Community & Volunteering, Internships, and General Opportunities.',
    category: 'Using OpportunityForUs',
  },
  {
    id: 'save-and-track',
    question: 'How do I save opportunities and track deadlines?',
    answer:
      'Create a free account and verify your email address. Once signed in, tap Save on any listing card or detail page. Your saved items and upcoming deadlines appear on your Saved page and Dashboard.',
    category: 'Using OpportunityForUs',
  },
  {
    id: 'what-verified-means',
    question: 'What does the Verified badge mean?',
    answer:
      'Verification means a real review and is not a guarantee. An administrator checks supporting evidence against the official source and records that review before adding the Verified badge. Payment, self-submission, or automation can never mark a listing as Verified.',
    category: 'Trust & Safety',
  },
  {
    id: 'report-listing',
    question: 'How do I report a suspicious, expired, or inaccurate listing?',
    answer:
      'Open the listing’s detail page and choose “Report this listing”. Pick a reason, share any helpful context, and submit it. Our team reviews every report and records what action was taken.',
    category: 'Trust & Safety',
  },
  {
    id: 'sample-listings',
    question: 'Why do some listings show a SAMPLE label?',
    answer:
      'During pre-launch testing, fictional placeholder listings are clearly marked SAMPLE so visitors can test search, filters, saving, and details safely. All SAMPLE listings will be removed before public launch.',
    category: 'Trust & Safety',
  },
  {
    id: 'organisations-submit',
    question: 'How can an organisation submit an opportunity?',
    answer:
      'Visit the “For Organisations” page to see what details to prepare, then send your official programme link, eligibility details, deadline, and time zone to hello.opportunityforus@gmail.com for review.',
    category: 'Organisations',
  },
];
