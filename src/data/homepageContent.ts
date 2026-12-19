export interface CategoryItem {
  id: string;
  name: string;
  description: string;
  iconName:
    | 'GraduationCap'
    | 'Banknote'
    | 'Briefcase'
    | 'BookOpen'
    | 'Trophy'
    | 'Building2'
    | 'Rocket'
    | 'Wrench'
    | 'Sprout'
    | 'Palette'
    | 'HeartHandshake'
    | 'Compass'
    | 'Lightbulb';
}

export interface AudienceGroup {
  id: string;
  title: string;
  summary: string;
  examples: string;
  iconName:
    | 'BookOpen'
    | 'Briefcase'
    | 'Rocket'
    | 'Wrench'
    | 'Sprout'
    | 'Palette'
    | 'Users'
    | 'Building2';
}

export interface HowItWorksStep {
  stepNumber: string;
  title: string;
  description: string;
}

export const CATEGORIES: CategoryItem[] = [
  {
    id: 'education',
    name: 'Education',
    description:
      'Scholarships, bursaries, study grants, educational support, and exchange programmes.',
    iconName: 'GraduationCap',
  },
  {
    id: 'funding',
    name: 'Funding',
    description:
      'Personal development support, business grants, startup funding, fellowships, and financial aid.',
    iconName: 'Banknote',
  },
  {
    id: 'work',
    name: 'Work',
    description:
      'Jobs, internships, apprenticeships, freelance work, gigs, and graduate programmes.',
    iconName: 'Briefcase',
  },
  {
    id: 'learning',
    name: 'Learning',
    description:
      'Free or paid courses, practical skills training, bootcamps, workshops, and certifications.',
    iconName: 'BookOpen',
  },
  {
    id: 'competitions',
    name: 'Competitions',
    description:
      'Innovation challenges, writing contests, creative competitions, awards, and prize programmes.',
    iconName: 'Trophy',
  },
  {
    id: 'hackathons',
    name: 'Hackathons',
    description:
      'Collaborative build events, civic problem-solving sprints, team challenges, and prototype marathons.',
    iconName: 'Lightbulb',
  },
  {
    id: 'business',
    name: 'Business',
    description:
      'Contracts, tenders, procurement opportunities, supplier registration, and market access.',
    iconName: 'Building2',
  },
  {
    id: 'entrepreneurship',
    name: 'Entrepreneurship',
    description:
      'Incubators, accelerators, mentorship, pitch events, and practical business support.',
    iconName: 'Rocket',
  },
  {
    id: 'trades-and-services',
    name: 'Trades and services',
    description:
      'Clients, work leads, tools support, and growth opportunities for artisans and service providers.',
    iconName: 'Wrench',
  },
  {
    id: 'agriculture',
    name: 'Agriculture',
    description:
      'Farmer support, agricultural funding, equipment programmes, training, and market access.',
    iconName: 'Sprout',
  },
  {
    id: 'creative-industries',
    name: 'Creative industries',
    description:
      'Fashion, beauty, design, media, film, photography, music, arts, and creator programmes.',
    iconName: 'Palette',
  },
  {
    id: 'community-and-social-impact',
    name: 'Community and social impact',
    description:
      'Volunteering, empowerment programmes, community grants, and local development initiatives.',
    iconName: 'HeartHandshake',
  },
  {
    id: 'other',
    name: 'Other',
    description:
      'Emerging professions, cross-sector programmes, and opportunities that go beyond traditional boundaries.',
    iconName: 'Compass',
  },
];

export const AUDIENCE_GROUPS: AudienceGroup[] = [
  {
    id: 'students-and-learners',
    title: 'Students and learners',
    summary:
      'Support to learn, stay in school, or gain practical knowledge at any stage.',
    examples: 'Scholarships, bursaries, school support, competitions, training, and internships.',
    iconName: 'BookOpen',
  },
  {
    id: 'graduates-and-job-seekers',
    title: 'Graduates and job seekers',
    summary:
      'Clear pathways into paid employment, hands-on experience, and career growth.',
    examples: 'Jobs, apprenticeships, graduate programmes, fellowships, and internships.',
    iconName: 'Briefcase',
  },
  {
    id: 'entrepreneurs-and-business-owners',
    title: 'Entrepreneurs and business owners',
    summary:
      'Resources to start, formalise, fund, or expand small and growing enterprises.',
    examples: 'Grants, accelerators, mentorship, tenders, contracts, and market access.',
    iconName: 'Rocket',
  },
  {
    id: 'artisans-and-skilled-workers',
    title: 'Artisans and skilled workers',
    summary:
      'Direct opportunities built for tailors, mechanics, electricians, plumbers, hairdressers, builders, caterers, and technicians.',
    examples: 'Work leads, client programmes, equipment support, and vocational training.',
    iconName: 'Wrench',
  },
  {
    id: 'farmers-and-agricultural-workers',
    title: 'Farmers and agricultural workers',
    summary:
      'Practical support for food producers, agribusinesses, and rural livelihoods.',
    examples: 'Farming grants, equipment schemes, agronomy training, and buyer markets.',
    iconName: 'Sprout',
  },
  {
    id: 'creative-and-entertainment-professionals',
    title: 'Creatives and media makers',
    summary:
      'Open calls and funding across fashion, beauty, design, film, photography, music, and art.',
    examples: 'Residencies, commissions, production grants, showcases, and creator funds.',
    iconName: 'Palette',
  },
  {
    id: 'community-members-and-individuals',
    title: 'Community members and individuals',
    summary:
      'Everyday programmes designed to strengthen neighbourhoods and local wellbeing.',
    examples: 'Volunteering, empowerment initiatives, social support, and civic grants.',
    iconName: 'Users',
  },
  {
    id: 'organisations-and-providers',
    title: 'Organisations and providers',
    summary:
      'A trusted place for companies, NGOs, schools, and agencies to reach the right people.',
    examples: 'Public programme listings, open calls, tenders, and verified announcements.',
    iconName: 'Building2',
  },
];

export const HOW_IT_WORKS_STEPS: HowItWorksStep[] = [
  {
    stepNumber: '01',
    title: 'Browse or search without an account',
    description:
      'Anyone can search by keyword, trade, category, country, or format right away. You never need a degree, CV, or paid subscription to explore.',
  },
  {
    stepNumber: '02',
    title: 'Check clear requirements and real deadlines',
    description:
      'Every listing sets out who can apply, what is offered, the location or online format, and exact deadlines in plain language.',
  },
  {
    stepNumber: '03',
    title: 'Apply directly through the official source',
    description:
      'Follow the direct link to the publishing organisation’s official page, or save opportunities in an optional free account when accounts launch.',
  },
];
