// What a learner is into, asked once after sign-up (and changeable any time), so the "Learn a topic"
// and "Understand a book" pages can suggest things to learn. Ready-made lists: free, instant, and
// the same for everyone with the same interests. Saved as ids in prefs.interests, e.g.
// "tech", "tech/networking", "book/money".

export type Area = { id: string; name: string; subs: { id: string; name: string; topics: string[] }[] };
export type Genre = { id: string; name: string; books: string[] };

export const AREAS: Area[] = [
  {
    id: "tech",
    name: "Tech",
    subs: [
      { id: "networking", name: "Networking", topics: ["How the internet works", "What an IP address is", "How Wi-Fi works", "DNS, simply explained"] },
      { id: "coding", name: "Coding", topics: ["Python basics", "How websites work", "Git and GitHub", "What an API is"] },
      { id: "ai", name: "AI", topics: ["How ChatGPT works", "Writing good prompts", "Machine learning basics", "What AI agents are"] },
      { id: "security", name: "Cybersecurity", topics: ["How passwords get stolen", "Spotting phishing", "How encryption works", "Two-factor authentication"] },
      { id: "data", name: "Data", topics: ["Excel formulas that save hours", "SQL basics", "Making charts people understand", "Statistics basics"] },
      { id: "cloud", name: "Cloud", topics: ["What the cloud really is", "AWS basics", "Docker containers"] },
    ],
  },
  {
    id: "money",
    name: "Money & business",
    subs: [
      { id: "finance", name: "Personal finance", topics: ["Budgeting that sticks", "Compound interest", "How a CIBIL score works", "Income tax basics in India"] },
      { id: "investing", name: "Investing", topics: ["Mutual funds and SIPs", "How the stock market works", "Index funds", "Reading a company's results"] },
      { id: "startups", name: "Startups", topics: ["How startups raise money", "Product-market fit", "Unit economics"] },
      { id: "marketing", name: "Marketing", topics: ["Growing on Instagram", "SEO basics", "Personal branding", "Copywriting that sells"] },
      { id: "sales", name: "Sales", topics: ["Cold messages that get replies", "Handling objections", "How to close a deal"] },
    ],
  },
  {
    id: "communication",
    name: "Communication",
    subs: [
      { id: "speaking", name: "Speaking", topics: ["Public speaking", "Storytelling", "Speaking with confidence in interviews"] },
      { id: "listening", name: "Listening", topics: ["Active listening", "Asking good questions", "Reading body language"] },
      { id: "writing", name: "Writing", topics: ["Writing clear emails", "LinkedIn posts people read", "Business writing"] },
      { id: "negotiation", name: "Negotiation", topics: ["Negotiating your salary", "Saying no politely", "Win-win negotiation"] },
      { id: "english", name: "English", topics: ["English for interviews", "Common English grammar mistakes", "Building your vocabulary"] },
    ],
  },
  {
    id: "career",
    name: "Career",
    subs: [
      { id: "interviews", name: "Interviews", topics: ["Answering 'Tell me about yourself'", "The STAR method", "Group discussions"] },
      { id: "productivity", name: "Productivity", topics: ["Deep work", "Time blocking", "Beating procrastination"] },
      { id: "leadership", name: "Leadership", topics: ["Giving feedback", "Running a good meeting", "Managing your first team"] },
    ],
  },
  {
    id: "creative",
    name: "Creative",
    subs: [
      { id: "photography", name: "Photography", topics: ["The exposure triangle", "Composition rules", "Phone photography", "Lighting basics"] },
      { id: "blogging", name: "Blogging", topics: ["Starting a blog", "Writing headlines people click", "SEO for bloggers"] },
      { id: "video", name: "Video", topics: ["Reels that hold attention", "Video editing basics", "Starting a YouTube channel"] },
      { id: "design", name: "Design", topics: ["Colour theory", "Typography basics", "Designing in Canva"] },
    ],
  },
  {
    id: "mind",
    name: "Mind & games",
    subs: [
      { id: "chess", name: "Chess", topics: ["Chess openings", "Basic chess tactics", "Chess endgames"] },
      { id: "psychology", name: "Psychology", topics: ["Cognitive biases", "How habits form", "Why we procrastinate"] },
      { id: "philosophy", name: "Philosophy", topics: ["Stoicism", "Ethics, simply explained", "The meaning of life, by thinkers"] },
    ],
  },
  {
    id: "science",
    name: "Science & world",
    subs: [
      { id: "space", name: "Space", topics: ["Black holes", "How rockets work", "The life of a star"] },
      { id: "economics", name: "Economics", topics: ["Inflation", "How interest rates work", "GDP, simply explained"] },
      { id: "history", name: "History", topics: ["The Indian independence movement", "The Mughal Empire", "What caused World War II"] },
      { id: "scifi", name: "Science behind sci-fi", topics: ["Time travel and relativity", "How AI in movies compares to real AI", "Could we live on Mars?"] },
    ],
  },
];

export const GENRES: Genre[] = [
  { id: "money", name: "Money", books: ["The Psychology of Money by Morgan Housel", "Rich Dad Poor Dad by Robert Kiyosaki", "Let's Talk Money by Monika Halan", "The Richest Man in Babylon by George S. Clason"] },
  { id: "life", name: "Life lessons", books: ["Atomic Habits by James Clear", "Ikigai by Héctor García and Francesc Miralles", "Man's Search for Meaning by Viktor Frankl", "The Alchemist by Paulo Coelho"] },
  { id: "business", name: "Business", books: ["Zero to One by Peter Thiel", "The Lean Startup by Eric Ries", "Shoe Dog by Phil Knight", "Connect the Dots by Rashmi Bansal"] },
  { id: "mind", name: "Mind & psychology", books: ["Thinking, Fast and Slow by Daniel Kahneman", "Influence by Robert Cialdini", "Deep Work by Cal Newport", "The Power of Habit by Charles Duhigg"] },
  { id: "gods", name: "Mythology & gods", books: ["The Immortals of Meluha by Amish Tripathi", "Jaya by Devdutt Pattanaik", "The Palace of Illusions by Chitra Banerjee Divakaruni", "The Bhagavad Gita"] },
  { id: "scifi", name: "Sci-fi", books: ["Project Hail Mary by Andy Weir", "Dune by Frank Herbert", "The Martian by Andy Weir", "Foundation by Isaac Asimov"] },
  { id: "fantasy", name: "Fantasy", books: ["The Hobbit by J.R.R. Tolkien", "Harry Potter and the Philosopher's Stone by J.K. Rowling", "Mistborn: The Final Empire by Brandon Sanderson", "The Name of the Wind by Patrick Rothfuss"] },
  { id: "romance", name: "Romance", books: ["Pride and Prejudice by Jane Austen", "2 States by Chetan Bhagat", "The Notebook by Nicholas Sparks", "Me Before You by Jojo Moyes"] },
  { id: "thriller", name: "Thriller & horror", books: ["The Silent Patient by Alex Michaelides", "Gone Girl by Gillian Flynn", "Dracula by Bram Stoker", "It by Stephen King"] },
  { id: "history", name: "History", books: ["Sapiens by Yuval Noah Harari", "India After Gandhi by Ramachandra Guha", "Guns, Germs, and Steel by Jared Diamond", "The Discovery of India by Jawaharlal Nehru"] },
  { id: "lives", name: "Biographies", books: ["Wings of Fire by A.P.J. Abdul Kalam", "Steve Jobs by Walter Isaacson", "The Story of My Experiments with Truth by M.K. Gandhi", "Becoming by Michelle Obama"] },
  { id: "future", name: "Tech & the future", books: ["Life 3.0 by Max Tegmark", "The Innovators by Walter Isaacson", "The Coming Wave by Mustafa Suleyman", "Superintelligence by Nick Bostrom"] },
];

/** A different handful each day, taking turns across everything the learner picked. */
function rotate(groups: string[][], count: number, seed: number): string[] {
  const out: string[] = [];
  const queues = groups.map((g, i) => {
    const start = (seed + i) % g.length;
    return [...g.slice(start), ...g.slice(0, start)];
  });
  const offset = groups.length ? seed % groups.length : 0;
  for (let round = 0; out.length < count && queues.some((q) => q.length); round++) {
    for (let i = 0; i < queues.length && out.length < count; i++) {
      const q = queues[(i + offset) % queues.length];
      const next = q.shift();
      if (next && !out.includes(next)) out.push(next);
    }
  }
  return out;
}

function daySeed(): number {
  return Math.floor(Date.now() / 86400000);
}

/** Topic suggestions from the chosen areas: a chosen sub-area's topics, or every sub-area's if only the area is picked. */
export function suggestTopics(interests: string[] | undefined, count = 6): string[] {
  const picked = new Set(interests ?? []);
  const groups: string[][] = [];
  for (const area of AREAS) {
    const subs = area.subs.filter((s) => picked.has(`${area.id}/${s.id}`));
    if (subs.length) subs.forEach((s) => groups.push(s.topics));
    else if (picked.has(area.id)) groups.push(area.subs.map((s) => s.topics[0]), area.subs.map((s) => s.topics[1] ?? s.topics[0]));
  }
  return rotate(groups, count, daySeed());
}

export function suggestBooks(interests: string[] | undefined, count = 6): string[] {
  const picked = new Set(interests ?? []);
  return rotate(GENRES.filter((g) => picked.has(`book/${g.id}`)).map((g) => g.books), count, daySeed());
}

/** "Tech › Networking, Chess, Money books" for a one-line summary. */
export function interestSummary(interests: string[] | undefined): string {
  const picked = new Set(interests ?? []);
  const parts: string[] = [];
  for (const area of AREAS) {
    const subs = area.subs.filter((s) => picked.has(`${area.id}/${s.id}`));
    if (subs.length) parts.push(...subs.map((s) => s.name));
    else if (picked.has(area.id)) parts.push(area.name);
  }
  const genres = GENRES.filter((g) => picked.has(`book/${g.id}`)).map((g) => g.name);
  if (genres.length) parts.push(`${genres.join(", ")} books`);
  return parts.join(", ");
}
