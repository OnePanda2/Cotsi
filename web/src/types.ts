export type Prefs = {
  style: "characters" | "plain";
  shows?: string;
  visuals?: boolean;
  bookScenes?: boolean;
  /** Reading (characters) or listening (read aloud, no characters). Unset until they choose. */
  mode?: "read" | "listen";
  voice?: string;
  rate?: number;
  /** false hides the learner from the game leaderboards. */
  board?: boolean;
  /** Lessons in Hindi or Marathi; unset means English. */
  lang?: "hi" | "mr";
  /** What they're into (see interests.ts), for suggestions. Unset until asked. */
  interests?: string[];
};

export type TrackSummary = {
  id: string;
  kind: "topic" | "book" | "job";
  title: string;
  /** The learner's own name for it, if they renamed it. */
  label?: string | null;
  phase: string | null;
  unit?: "ideas" | "chapters" | "milestones" | "steps";
  total: number;
  done: number;
  nextReviewAt: string | null;
  updatedAt: string;
};

export type Me = {
  user: { email: string; name: string };
  voices?: { ready: boolean };
  prefs: Prefs;
  tracks: TrackSummary[];
  today: string;
  usage: { used: number };
  ai?: { ready: boolean; message?: string };
  streak?: { current: number; best: number; doneToday: boolean; week: { day: string; on: boolean }[] };
  dream?: Dream | null;
  reminder?: { on: boolean; hour?: number };
  terms?: { version: string; accepted: boolean };
  /** Their one priority lesson (top of the side panel, Home's Continue card), then the pinned ones in order. */
  priority?: string | null;
  pins?: string[];
  /** member: can use Cotsi; admin: can open the early-access page; waitlist: their place while waiting. */
  access?: { member: boolean; admin: boolean; waitlist: { position: number | null } | null };
};

export type DreamKind = "laptop" | "bike" | "car" | "home" | "family" | "travel" | "savings" | "other";
export type Dream = { kind: DreamKind; text?: string };

export type Roadmap = {
  outcome: string;
  capstone: string;
  weeks?: number;
  start_points?: string[];
  milestones: {
    n: number;
    title: string;
    hours?: number;
    done_means?: string[];
    boss?: boolean;
    capstone?: boolean;
    topics?: string[];
  }[];
};

export type RoleRec = {
  title: string;
  one_liner: string;
  why_rising: string;
  signals: string[];
  evidence: { title: string; url: string }[];
  fit_score: number;
  fit_reasons: string[];
  have: string[];
  gaps: string[];
  weeks_to_ready: number;
  pay_note: string;
  confidence: "high" | "medium" | "low";
  first_step: string;
};

export type Profile = {
  first_name: string;
  headline: string;
  location_country: string;
  years_experience: number;
  current_role: string;
  fields: string[];
  skills: { name: string; level: string }[];
  education: string;
  strengths: string[];
  summary: string;
};

export type JobPrefs = {
  hoursPerWeek: number;
  horizonMonths: 3 | 6;
  location: string;
  workMode: "remote" | "on-site" | "either";
  note?: string;
};

export type JobDraft = {
  profile?: Profile;
  prefs?: JobPrefs;
  recs?: { roles: RoleRec[]; watchlist: { title: string; note: string }[]; caveat: string };
};

export type Source = { url: string; title: string };
export type ScanResult = { text: string; sources: Source[] };

export type Track = {
  id: string;
  kind: "topic" | "book" | "job";
  title: string;
  label?: string;
  depth?: string;
  updatedAt: string;
  state: {
    phase?: string;
    map?: { topic?: string; goal?: string; trunk?: { title: string; unlocks?: string }[]; anchor?: string };
    progress?: { current?: number; done?: number[]; weak?: string[]; unchecked?: string[] };
    cards?: { q: string; a: string }[];
    roadmap?: Roadmap;
    nextReviewAt?: string;
    outline?: Outline;
    partsDone?: number[];
    projectDone?: boolean;
  };
  job?: {
    profile: Profile;
    prefs: JobPrefs;
    role: RoleRec;
    milestonesDone?: number[];
    topics?: Record<string, { via: "learn" | "revise" | "know"; at: string }>;
    mustLearn?: string[];
    started?: Record<string, "learn" | "revise" | "know">;
  };
};

/** Topics and books: core ideas (or chapters), each its own page, in any order. */
export type Outline = {
  kind: "ideas" | "chapters";
  anchor: string;
  parts: { title: string; gist: string }[];
  project: string;
  approx?: boolean;
  legacy?: boolean;
};

export type Message = {
  role: "user" | "assistant";
  text: string;
  at: string;
  sources?: Source[];
  /** A picture the learner shared: a small preview, and what Cotsi read from it. */
  image?: { thumb: string; desc?: string };
};
