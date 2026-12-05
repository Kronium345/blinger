/**
 * FICTIONAL DEMO PROFILES — NOT REAL PEOPLE.
 *
 * These replace the tutorial's `assets/data/users.js`, which used a real developer and
 * public figures with remote photos. Every name, age, area, bio and prompt below is
 * invented for local development and review builds. No photographs are used: each
 * profile gets original abstract artwork (`illustration.seed`), so no likeness or
 * image rights are involved. Never seed these into a live member pool.
 *
 * No ethnicity, hair colour or other self-identification is attached to fixtures:
 * those are optional, member-disclosed fields that discovery never exposes.
 */
import type { DiscoveryProfile, MyProfile, ShowMe } from '../types';

export const DEMO_ME: MyProfile = {
  id: 'demo-me',
  displayName: 'You (demo)',
  birthDate: '1995-06-01',
  age: 30,
  areaId: 'central-london',
  areaLabel: 'Central London',
  bio: 'A fictional demo member, here to try Blinger out.',
  goals: ['long-term', 'new-friends'],
  gender: 'woman',
  showMe: 'everyone',
  interests: ['Live music', 'Cooking', 'Hiking', 'Film photography', 'Board games'],
  customInterests: [],
  prompt: null,
  agreementVersion: '2026-12-04',
};

export const DEMO_PROFILES: DiscoveryProfile[] = [
  {
    id: 'demo-01',
    gender: 'woman',
    displayName: 'Amara',
    age: 29,
    areaLabel: 'South London',
    bio: 'Architect by day, amateur baker by night. Looking for someone who will judge my sourdough honestly.',
    goals: ['long-term'],
    interests: ['Cooking', 'Architecture', 'Live music', 'Cycling'],
    prompt: { question: 'A perfect Sunday looks like…', answer: 'Farmers market, long lunch, and a gig I have never heard of.' },
    photos: [],
    illustration: { seed: 11 },
    isFixture: true,
  },
  {
    id: 'demo-02',
    gender: 'man',
    displayName: 'Rory',
    age: 33,
    areaLabel: 'Manchester',
    bio: 'Secondary school science teacher. I will absolutely explain why the sky is blue if you ask.',
    goals: ['long-term', 'figuring-it-out'],
    interests: ['Hiking', 'Board games', 'Astronomy', 'Podcasts'],
    prompt: { question: 'I geek out about…', answer: 'Dark-sky parks. I have a list and I am working through it.' },
    photos: [],
    illustration: { seed: 27 },
    isFixture: true,
  },
  {
    id: 'demo-03',
    gender: 'woman',
    displayName: 'Kemi',
    age: 26,
    areaLabel: 'Birmingham',
    bio: 'Product designer, plant parent, reformed night owl. Tell me your favourite album of the year.',
    goals: ['new-friends', 'something-casual'],
    interests: ['Film photography', 'Plants', 'Live music', 'Yoga'],
    prompt: { question: 'Green flags I look for…', answer: 'Asks follow-up questions. Remembers the answers.' },
    photos: [],
    illustration: { seed: 42 },
    isFixture: true,
  },
  {
    id: 'demo-04',
    gender: 'man',
    displayName: 'Fionn',
    age: 31,
    areaLabel: 'Glasgow',
    bio: 'Sound engineer. Fluent in sarcasm and terrible puns. Hoping to find a hiking partner who likes pubs at the end.',
    goals: ['long-term'],
    interests: ['Hiking', 'Live music', 'Cooking', 'Football'],
    prompt: { question: 'The way to win me over is…', answer: 'A homemade curry and a strong opinion about it.' },
    photos: [],
    illustration: { seed: 58 },
    isFixture: true,
  },
  {
    id: 'demo-05',
    gender: 'woman',
    displayName: 'Zara',
    age: 35,
    areaLabel: 'Leeds',
    bio: 'Paediatric nurse, salsa beginner, aunt of three. Big on kindness, small on small talk.',
    goals: ['long-term'],
    interests: ['Dancing', 'Travel', 'Cooking', 'Volunteering'],
    prompt: { question: 'Together we could…', answer: 'Take a salsa class and be bad at it together.' },
    photos: [],
    illustration: { seed: 73 },
    isFixture: true,
  },
  {
    id: 'demo-06',
    gender: 'man',
    displayName: 'Callum',
    age: 28,
    areaLabel: 'Bristol',
    bio: 'Junior developer and weekend climber. Will trade bouldering tips for restaurant recommendations.',
    goals: ['figuring-it-out', 'new-friends'],
    interests: ['Climbing', 'Board games', 'Film photography', 'Coffee'],
    prompt: { question: 'A small thing that makes my day…', answer: 'When the barista gets the latte art right.' },
    photos: [],
    illustration: { seed: 86 },
    isFixture: true,
  },
  {
    id: 'demo-07',
    gender: 'woman',
    displayName: 'Nia',
    age: 30,
    areaLabel: 'Cardiff',
    bio: 'Community radio host. Collector of vinyl, cookbooks and good stories.',
    goals: ['long-term', 'new-friends'],
    interests: ['Live music', 'Cooking', 'Reading', 'Podcasts'],
    prompt: { question: 'Ask me about…', answer: 'The time I accidentally interviewed my own childhood hero.' },
    photos: [],
    illustration: { seed: 95 },
    isFixture: true,
  },
  {
    id: 'demo-08',
    gender: 'man',
    displayName: 'Ewan',
    age: 34,
    areaLabel: 'Edinburgh',
    bio: 'Chef turned food writer. I take brunch seriously and myself less so.',
    goals: ['something-casual', 'long-term'],
    interests: ['Cooking', 'Travel', 'Hiking', 'Wine'],
    prompt: { question: 'My most controversial opinion…', answer: 'Pineapple belongs in a curry, not on a pizza.' },
    photos: [],
    illustration: { seed: 104 },
    isFixture: true,
  },
];

/**
 * Fixtures that "already liked" the demo member, so a like on them shows the match flow.
 * Purely a demo device; the real rule (reciprocal likes create one match) lives in api-blinger.
 */
/**
 * The demo member starts with one FICTIONAL match whose other side has already answered Break the
 * Ice, so the reveal can be tried. Zara never appears in Discover for the demo member.
 */
export const DEMO_MATCHES = [
  {
    userId: 'demo-me',
    otherId: 'demo-05',
    theirAnswer: 'Finally finding a bakery that does proper sourdough. Small win, big joy.',
    matchedAt: '2026-12-01T18:30:00Z',
    // Fictional opening messages; the second starts unread.
    messages: [
      { body: 'Hi! Your perfect Sunday sounds a lot like mine.', sentAt: '2026-12-01T19:02:00Z' },
      { body: 'Also: any good bakery tips near you? Asking for a friend (me).', sentAt: '2026-12-02T09:15:00Z' },
    ],
    readUntil: '2026-12-01T20:00:00Z',
  },
];

export const DEMO_LIKED_YOU = new Set(['demo-01', 'demo-04', 'demo-07']);

/**
 * FICTIONAL fixtures' private "Show me" answers, kept apart from the public profile view as on the
 * server. Spread so the demo member (a woman who wants to see everyone) sees all but one.
 */
export const DEMO_SHOW_ME: Record<string, ShowMe> = {
  'demo-01': 'everyone',
  'demo-02': 'women',
  'demo-03': 'everyone',
  'demo-04': 'everyone',
  'demo-05': 'men',
  'demo-06': 'women',
  'demo-07': 'everyone',
  'demo-08': 'women',
};
