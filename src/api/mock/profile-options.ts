import type { ProfileOptions } from '../types';

/**
 * The mock's copy of GET /profiles/options: same shape and limits as api-blinger, with a shorter
 * area list. The real list (about 70 UK town and city centres) is served by the API.
 */
export const MOCK_PROFILE_OPTIONS: ProfileOptions = {
  areas: [
    { id: 'central-london', label: 'Central London', lat: 51.513, lon: -0.124 },
    { id: 'north-london', label: 'North London', lat: 51.57, lon: -0.11 },
    { id: 'south-london', label: 'South London', lat: 51.45, lon: -0.11 },
    { id: 'east-london', label: 'East London', lat: 51.53, lon: -0.03 },
    { id: 'west-london', label: 'West London', lat: 51.5, lon: -0.25 },
    { id: 'birmingham', label: 'Birmingham', lat: 52.486, lon: -1.89 },
    { id: 'bristol', label: 'Bristol', lat: 51.454, lon: -2.588 },
    { id: 'leeds', label: 'Leeds', lat: 53.8, lon: -1.549 },
    { id: 'liverpool', label: 'Liverpool', lat: 53.408, lon: -2.991 },
    { id: 'manchester', label: 'Manchester', lat: 53.481, lon: -2.242 },
    { id: 'newcastle', label: 'Newcastle upon Tyne', lat: 54.978, lon: -1.618 },
    { id: 'nottingham', label: 'Nottingham', lat: 52.954, lon: -1.158 },
    { id: 'sheffield', label: 'Sheffield', lat: 53.381, lon: -1.47 },
    { id: 'edinburgh', label: 'Edinburgh', lat: 55.953, lon: -3.188 },
    { id: 'glasgow', label: 'Glasgow', lat: 55.864, lon: -4.252 },
    { id: 'cardiff', label: 'Cardiff', lat: 51.481, lon: -3.179 },
    { id: 'belfast', label: 'Belfast', lat: 54.597, lon: -5.93 },
  ],
  interestGroups: [
    {
      id: 'food',
      label: 'Food and drink',
      interests: ['Cooking', 'Baking', 'Coffee', 'Wine', 'Craft beer', 'Street food', 'Vegan food', 'Brunch'],
    },
    {
      id: 'arts',
      label: 'Music and arts',
      interests: [
        'Live music',
        'Dancing',
        'Singing',
        'Vinyl',
        'Film photography',
        'Art galleries',
        'Theatre',
        'Poetry',
        'Architecture',
        'Fashion',
      ],
    },
    {
      id: 'active',
      label: 'Outdoors and active',
      interests: [
        'Hiking',
        'Running',
        'Cycling',
        'Climbing',
        'Swimming',
        'Yoga',
        'Gym',
        'Football',
        'Basketball',
        'Martial arts',
        'Camping',
      ],
    },
    {
      id: 'mind',
      label: 'Ideas and culture',
      interests: ['Reading', 'Writing', 'Podcasts', 'History', 'Languages', 'Science', 'Astronomy', 'Film', 'Documentaries', 'Museums'],
    },
    {
      id: 'home',
      label: 'Home and play',
      interests: ['Board games', 'Video games', 'Puzzles', 'Crafts', 'Gardening', 'Plants', 'Dogs', 'Cats'],
    },
    {
      id: 'out',
      label: 'Going out and away',
      interests: ['Travel', 'Road trips', 'Festivals', 'Comedy', 'Karaoke', 'Nightlife'],
    },
    {
      id: 'community',
      label: 'Community and care',
      interests: ['Volunteering', 'Mentoring', 'Activism', 'Faith', 'Natural hair', 'Skincare'],
    },
  ],
  goals: ['long-term', 'something-casual', 'new-friends', 'figuring-it-out'],
  genders: [
    { id: 'man', label: 'Man' },
    { id: 'woman', label: 'Woman' },
  ],
  showMe: [
    { id: 'men', label: 'Men' },
    { id: 'women', label: 'Women' },
    { id: 'everyone', label: 'Everyone' },
  ],
  promptQuestions: [
    { id: 'perfect-sunday', question: 'A perfect Sunday looks like…' },
    { id: 'geek-out', question: 'I geek out about…' },
    { id: 'green-flags', question: 'Green flags I look for…' },
    { id: 'ask-me', question: 'Ask me about…' },
    { id: 'controversial', question: 'My most controversial opinion…' },
    { id: 'win-me-over', question: 'The way to win me over is…' },
    { id: 'together', question: 'Together we could…' },
    { id: 'small-thing', question: 'A small thing that makes my day…' },
    { id: 'family-taught', question: 'Something my family taught me…' },
    { id: 'first-date', question: 'My ideal first date…' },
  ],
  agreementVersion: '2026-12-04',
  limits: {
    minimumAge: 18,
    displayName: { min: 2, max: 40 },
    bio: { max: 500 },
    promptAnswer: { max: 300 },
    goals: { min: 1, max: 4 },
    interests: { min: 3, max: 10 },
    customInterests: { max: 3, minLength: 2, maxLength: 30 },
  },
};

export const MOCK_SELF_ID_CONSENT_VERSION = '2026-12-04';
