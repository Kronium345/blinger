import { isReplyContext, type CoachSuggestion, type ConversationCoachInput, type DatePlannerInput, type ProfileCoachInput } from '../types';

/**
 * Deterministic stand-ins for Spark Coach output while no AI provider is connected. Like the real
 * prompts (backend spec §11) they only rearrange what the member wrote or chose: no invented
 * achievements, no claims about other people, no pickup lines, nothing sent anywhere.
 */

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
const firstSentence = (s: string) => clean(s).split(/(?<=[.!?])\s/)[0] ?? '';
const list = (items: string[]) =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
const lower = (items: string[]) => items.map((i) => i.toLowerCase());

let counter = 0;
const id = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}`;

export function profileCoachTemplates({ bio, interests, tone }: ProfileCoachInput): CoachSuggestion[] {
  const base = clean(bio);
  const lead = firstSentence(base) || 'I’m new here and keen to meet people who share my interests.';
  const things = lower(interests.slice(0, 3));
  const opener = { warm: 'Happiest when', playful: 'Ask me about', thoughtful: 'Most at home with', direct: 'Into' }[tone];
  const close = {
    warm: 'Looking for someone kind to share it with.',
    playful: 'Bonus points if you have a strong opinion about one of them.',
    thoughtful: 'Hoping to meet someone curious about the same things.',
    direct: 'Looking for someone who wants the same.',
  }[tone];

  const options: CoachSuggestion[] = [
    {
      id: id('profile'),
      text: things.length ? `${lead} ${opener} ${list(things)}. ${close}` : `${lead} ${close}`,
      note: 'Kept your first line, added your interests, closed with what you’re looking for.',
    },
    {
      id: id('profile'),
      text: things.length ? `${list(things).replace(/^./, (c) => c.toUpperCase())}: that’s most of my week. ${lead}` : lead,
      note: 'Leads with your interests so they’re seen first.',
    },
  ];
  if (base.length > lead.length) {
    options.push({
      id: id('profile'),
      text: base.length > 280 ? `${base.slice(0, 277).trimEnd()}…` : base,
      note: base.length > 280 ? 'Your own words, trimmed to a readable length.' : 'Your own words, unchanged: sometimes that’s best.',
    });
  }
  return options;
}

export function conversationCoachTemplates({ context: raw, sharedInterests }: ConversationCoachInput): CoachSuggestion[] {
  const reply = isReplyContext(raw);
  const context = reply ? raw.replace(/^They wrote: /, '') : raw;
  const shared = lower(sharedInterests);
  const topic = shared[0];
  const ctx = firstSentence(context);
  if (reply) {
    return [
      {
        id: id('convo'),
        text: ctx ? `That’s a good point about “${ctx.slice(0, 60)}”. What made you think of it?` : 'Tell me more, I’d like to hear the rest of that.',
        note: 'Picks up what they said and asks a question back.',
      },
      {
        id: id('convo'),
        text: topic ? `Ha, fair. Totally unrelated, but how did you get into ${topic}?` : 'Ha, fair. What’s the best part of your week been so far?',
        note: topic ? `Moves to something you both listed: ${topic}.` : 'An easy, open question.',
      },
    ];
  }
  return [
    {
      id: id('convo'),
      text: topic ? `Hi! I saw ${topic} on your profile too. What got you into it?` : 'Hi! Your prompt made me smile. What’s the story behind it?',
      note: topic ? 'Opens with an interest you share.' : 'Opens with their prompt rather than their photos.',
    },
    {
      id: id('convo'),
      text: shared.length > 1 ? `We’ve both got ${list(shared.slice(0, 2))} on our profiles. Which one wins on a free Saturday?` : 'What does a good weekend look like for you?',
      note: 'A light question that’s easy to answer.',
    },
  ];
}


const IDEAS: { match: RegExp; title: string; description: string }[] = [
  { match: /coffee|tea|brunch/, title: 'Coffee and a walk', description: 'Meet at a busy café, then a short walk somewhere public.' },
  { match: /music|gig|jazz|concert/, title: 'Early live music', description: 'An early-evening set at a local venue, with a drink before.' },
  { match: /art|museum|gallery|design|architecture/, title: 'Gallery hour', description: 'A free or low-cost exhibition, then talk about favourites.' },
  { match: /food|cook|market|baking/, title: 'Food market lunch', description: 'Share a few dishes at a weekend food market.' },
  { match: /climb|run|cycl|hike|walk|yoga/, title: 'Active and easy', description: 'A beginner-friendly climb, park run or walk, with a drink after.' },
  { match: /book|read|poetry|writing/, title: 'Bookshop browse', description: 'Pick a book for each other at an independent bookshop.' },
  { match: /film|cinema|photo/, title: 'Matinee and a chat', description: 'An afternoon screening, then compare notes over a drink.' },
  { match: /game|board|quiz/, title: 'Board game café', description: 'A couple of rounds at a board game café or pub quiz.' },
];

export function datePlannerTemplates({ area, budgetPerPerson, interests, accessibilityNeeds: accessibility }: DatePlannerInput): CoachSuggestion[] {
  const symbol = budgetPerPerson.currency === 'EUR' ? '€' : '£';
  const text = lower(interests).join(' ');
  const picked = IDEAS.filter((i) => i.match.test(text)).slice(0, 3);
  const fallback = [IDEAS[0], IDEAS[2], IDEAS[3]];
  const ideas = (picked.length ? picked : fallback).slice(0, 3);
  const place = clean(area) || 'your area';
  return ideas.map((idea) => ({
    id: id('date'),
    text: `${idea.title} in ${place}. ${idea.description}`,
    estimatedCost: `Estimate: up to about ${symbol}${budgetPerPerson.amount} each`,
    note: accessibility?.trim()
      ? `Check the venue meets: ${clean(accessibility).slice(0, 80)}. Pick somewhere public and tell a friend your plans.`
      : 'Pick somewhere public and tell a friend your plans.',
  }));
}
