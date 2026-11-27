// End-to-end tests of the API with the mock AI and an in-memory store.
//   deno test -A --config supabase/functions/api/deno.json tests/api_test.ts
import Anthropic from "@anthropic-ai/sdk";
import { extractState, handle, isMember, showsFromState, TERMS_VERSION } from "../supabase/functions/api/src/app.ts";

// deno-lint-ignore no-explicit-any
type Called = { status: number; json: any; events: any[]; headers: Headers };
import { describeError, isOutOfCredit } from "../supabase/functions/api/src/claude.ts";
import { readEnv } from "../supabase/functions/api/src/config.ts";
import { makeMockClaude } from "../supabase/functions/api/src/mock.ts";
import { MemoryStore } from "../supabase/functions/api/src/store.ts";
import { costOf } from "../supabase/functions/api/src/budget.ts";
import { lessonSession } from "../supabase/functions/api/src/prompts.ts";
import { boardName, plausibleRun, weekStart } from "../supabase/functions/api/src/game.ts";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`assertion failed: ${msg}`);
}

function setup(overrides: Record<string, string> = {}) {
  // The early-access sheet is off unless a test turns it on, so tests never reach the network.
  const env = readEnv((n) => ({ COTSI_MEMBERS: "*", COTSI_WAITLIST_URL: "off", ...overrides })[n]);
  env.allowedOrigins = ["https://cotsi.siddheshthapa.com"];
  const store = new MemoryStore();
  let clock = new Date("2026-11-10T10:00:00Z");
  const deps = {
    env,
    store,
    claude: makeMockClaude(0),
    verifyToken: (t: string) => Promise.resolve(t.startsWith("dev:") ? { id: t, email: `${t.slice(4)}@x.com`, name: "Riya Sharma" } : null),
    now: () => clock,
    aiReady: true as boolean,
    pushFetch: undefined as typeof fetch | undefined,
    ttsFetch: undefined as typeof fetch | undefined,
    waitlistFetch: undefined as typeof fetch | undefined,
  };
  const accepted = new Set<string>();
  const call = async (method: string, path: string, body?: unknown, token = "dev:riya"): Promise<Called> => {
    if (!accepted.has(token) && path !== "/terms" && !overrides.NO_AUTO_TERMS) {
      accepted.add(token);
      await call("PUT", "/terms", { version: TERMS_VERSION, adult: true }, token);
    }
    const res = await handle(
      new Request(`https://x.supabase.co/functions/v1/api${path}`, {
        method,
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json", origin: "https://cotsi.siddheshthapa.com" },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
      deps,
    );
    const type = res.headers.get("content-type") ?? "";
    if (type.includes("event-stream")) {
      const events = (await res.text()).split("\n\n").filter((l) => l.startsWith("data: ")).map((l) => JSON.parse(l.slice(6)));
      return { status: res.status, events, json: events.at(-1), headers: res.headers };
    }
    if (type.startsWith("audio/")) return { status: res.status, json: { bytes: (await res.arrayBuffer()).byteLength }, events: [], headers: res.headers };
    return { status: res.status, json: await res.json(), events: [], headers: res.headers };
  };
  return {
    call,
    store,
    deps,
    setClock: (d: string) => (clock = new Date(d)),
    tick: (ms: number) => (clock = new Date(clock.getTime() + ms)),
  };
}

const PDF = "JVBERi0xLjQK" + "A".repeat(400);
const PREFS = { hoursPerWeek: 6, horizonMonths: 3, location: "India", workMode: "remote" };

Deno.test("auth is required and CORS is set", async () => {
  const { call } = setup();
  const anon = await call("GET", "/me", undefined, "");
  assert(anon.status === 401, "401 without token");
  assert(anon.headers.get("access-control-allow-origin") === "https://cotsi.siddheshthapa.com", "cors header");
  const bad = await call("GET", "/me", undefined, "nope");
  assert(bad.status === 401, "401 with bad token");
  const health = await call("GET", "/health?deep", undefined, "");
  assert(health.json.ok && health.json.db === true && health.json.counters === true, "health checks the database");
});

Deno.test("topic lesson: create, kickoff, answer, state saved, kickoff hidden", async () => {
  const { call } = setup();
  await call("PUT", "/prefs", { style: "characters", shows: "Friends" });
  const created = await call("POST", "/tracks", { kind: "topic", title: "  How HTTPS works  " });
  assert(created.status === 200 && created.json.track.title === "How HTTPS works", "track created and trimmed");
  const id = created.json.track.id;

  const first = await call("POST", `/tracks/${id}/chat`, {});
  const text = first.events.filter((e) => e.t === "text").map((e) => e.d).join("");
  assert(text.includes("Leverage Map"), "streams the lesson");
  assert(first.json.t === "done" && first.json.track.state.map.trunk.length === 3, "map saved from state block");
  assert(first.json.track.state.nextReviewAt === "2026-11-11", "review scheduled for tomorrow");

  const second = await call("POST", `/tracks/${id}/chat`, { message: "It works because of the first idea" });
  assert(second.json.track.state.progress.done.includes(1), "progress updated");

  const got = await call("GET", `/tracks/${id}`);
  assert(got.json.messages.length === 3, "kickoff hidden: assistant, user, assistant");
  assert(got.json.messages[0].role === "assistant", "first visible message is the lesson");

  const empty = await call("POST", `/tracks/${id}/chat`, {});
  assert(empty.status === 400, "empty follow-up rejected");

  const me = await call("GET", "/me");
  assert(me.json.tracks.length === 1 && me.json.tracks[0].total === 3 && me.json.tracks[0].done === 1, "summary on /me");
  assert(me.json.usage.used > 0, "usage tracked");
});

Deno.test("no shows named: the lesson asks once, saves the answer, and points to Settings", async () => {
  const { call } = setup();
  const before = await call("GET", "/me");
  assert(before.json.prefs.style === "characters" && !before.json.prefs.shows, "new accounts start with no shows");
  const id = (await call("POST", "/tracks", { kind: "topic", title: "Compound interest" })).json.track.id;

  const first = await call("POST", `/tracks/${id}/chat`, {});
  const asked = first.events.filter((e) => e.t === "text").map((e) => e.d).join("");
  assert(/which show, movie or characters/i.test(asked) && /No characters, keep it plain/.test(asked), "asks before teaching");
  assert(!(await call("GET", "/me")).json.prefs.shows, "nothing saved yet");

  const second = await call("POST", `/tracks/${id}/chat`, { message: "Harry Potter" });
  const saved = second.events.filter((e) => e.t === "text").map((e) => e.d).join("");
  assert(/Settings/.test(saved) && saved.includes("Leverage Map"), "confirms, mentions Settings, then teaches");
  assert((await call("GET", "/me")).json.prefs.shows === "Harry Potter", "answer saved to preferences");

  // Once saved, a lesson can't change the learner's own choice.
  assert(showsFromState({ style: "characters", shows: "Harry Potter" }, { shows: "Something else" }) === null, "set shows are kept");
  assert(showsFromState({ style: "characters", shows: "" }, { style: "plain" })?.style === "plain", "'no characters' switches to plain");
  assert(showsFromState({ style: "characters", shows: "", mode: "listen" }, { shows: "X" }) === null, "listening mode never asks");

  const other = (await call("POST", "/tracks", { kind: "topic", title: "How HTTPS works" })).json.track.id;
  const next = await call("POST", `/tracks/${other}/chat`, {});
  assert(next.events.filter((e) => e.t === "text").map((e) => e.d).join("").includes("Leverage Map"), "later lessons don't ask again");
});

Deno.test("preferences: reading or listening, voice and speed are checked", async () => {
  const { call } = setup();
  const put = await call("PUT", "/prefs", { style: "characters", shows: "  The   Office ", mode: "listen", voice: "device:en-IN:Heera", rate: 9 });
  assert(put.json.prefs.mode === "listen" && put.json.prefs.voice === "device:en-IN:Heera", "mode and voice saved");
  assert(put.json.prefs.rate === undefined && put.json.prefs.shows === "The Office", "bad speed dropped, shows tidied");
  const odd = await call("PUT", "/prefs", { style: "characters", mode: "sing", rate: 1.25 });
  assert(odd.json.prefs.mode === undefined && odd.json.prefs.rate === 1.25, "unknown mode ignored");

  const track = { id: "t1", kind: "topic", title: "SQL", createdAt: "", updatedAt: "", state: {} } as const;
  const base = { today: "2026-11-17", name: "Riya", track: { ...track } };
  const listen = lessonSession({ ...base, mode: "learn", prefs: { style: "characters", shows: "Friends", mode: "listen" } });
  assert(/Style: plain, no characters\. Listening/.test(listen), "listening lessons are plain and read aloud");
  const noShows = { style: "characters" as const, shows: "" };
  assert(/hasn't named any shows yet/.test(lessonSession({ ...base, mode: "learn", prefs: noShows })), "full lessons ask");
  assert(/plain for this part/.test(lessonSession({ ...base, mode: "review", prefs: noShows })), "reviews don't stop to ask");
});

Deno.test("game: personal bests, weekly and all-time leaderboards, opting out", async () => {
  const { call, setClock } = setup();
  setClock("2026-11-18T10:00:00Z"); // a Wednesday; the week started Monday 16 Nov (India time)
  assert(weekStart(new Date("2026-11-18T10:00:00Z")) === "2026-11-16", "week starts Monday");
  assert(weekStart(new Date("2026-11-22T19:00:00Z")) === "2026-11-23", "late Sunday UTC is already Monday in India");
  assert(boardName("Riya Sharma") === "Riya S." && boardName("riya") === "riya" && boardName("") === "Learner", "names");

  // Runs that are impossible for the game are refused.
  assert(!plausibleRun(50, 10_000) && plausibleRun(15, 10_000) && !plausibleRun(2.5, 10_000) && !plausibleRun(0, 1000), "plausibility");
  const fake = await call("POST", "/game/run", { score: 900, ms: 5000 });
  assert(fake.status === 400 && fake.json.code === "bad_run", "too fast is rejected");

  let r = await call("POST", "/game/run", { score: 12, ms: 60_000 });
  assert(r.status === 200 && r.json.best === 12 && r.json.newBest, "first run is a best");
  r = await call("POST", "/game/run", { score: 7, ms: 60_000 });
  assert(r.json.best === 12 && !r.json.newBest, "a lower run keeps the best");

  await call("POST", "/game/run", { score: 20, ms: 60_000 }, "dev:arjun");
  await call("PUT", "/prefs", { style: "plain", mode: "listen", board: false }, "dev:meera");
  await call("POST", "/game/run", { score: 30, ms: 60_000 }, "dev:meera");

  let b = await call("GET", "/game/board");
  assert(b.json.all.rows.length === 2, "hidden learners aren't listed");
  assert(b.json.all.rows[0].name === "Riya S." && b.json.all.rows[0].score === 20 && !b.json.all.rows[0].me, "names are first name and initial");
  assert(b.json.all.rows[1].me && b.json.me.allRank === 2 && b.json.me.best === 12, "my row and rank");
  assert(!JSON.stringify(b.json).includes("dev:") && !JSON.stringify(b.json).includes("@x.com"), "no account ids or emails");

  // Next week: the weekly board starts empty; all-time keeps the scores.
  setClock("2026-11-24T10:00:00Z");
  b = await call("GET", "/game/board");
  assert(b.json.week.rows.length === 0 && b.json.all.rows.length === 2 && b.json.me.weekBest === 0, "weekly board resets");
  await call("POST", "/game/run", { score: 5, ms: 30_000 });
  b = await call("GET", "/game/board");
  assert(b.json.week.rows[0].score === 5 && b.json.me.weekRank === 1 && b.json.me.best === 12, "weekly best separate from all-time");

  // Opting out removes me; opting back in restores my bests.
  await call("PUT", "/prefs", { style: "plain", mode: "listen", board: false });
  b = await call("GET", "/game/board");
  assert(b.json.all.rows.every((x: { me: boolean }) => !x.me) && !b.json.me.shown, "hidden");
  await call("PUT", "/prefs", { style: "plain", mode: "listen" });
  b = await call("GET", "/game/board");
  assert(b.json.me.allRank === 2 && b.json.me.weekRank === 1, "shown again");

  // Each game has its own board; the runner's existing scores stay where they were.
  await call("POST", "/game/run", { score: 40, ms: 60_000, game: "comet" });
  const comet = await call("GET", "/game/board?game=comet");
  assert(comet.json.all.rows.length === 1 && comet.json.all.rows[0].score === 40 && comet.json.me.best === 40, "comet board");
  assert((await call("GET", "/game/board")).json.me.best === 12, "runner board unchanged");
  assert((await call("POST", "/game/run", { score: 200, ms: 60_000, game: "orbit" })).status === 400, "orbit can't score that fast");
  assert((await call("POST", "/game/run", { score: 3, ms: 60_000, game: "chess" })).status === 400, "unknown game");

  // Deleting the account removes the learner from the boards.
  await call("DELETE", "/me", undefined, "dev:arjun");
  b = await call("GET", "/game/board");
  assert(b.json.all.rows.length === 1, "deleted learner removed");
});

/** Stands in for OpenAI's speech endpoint: a few bytes of "audio" per request. */
function fakeOpenAI() {
  const calls: { url: string; headers: Headers; body: string }[] = [];
  const fn = (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), headers: new Headers(init?.headers), body: String(init?.body ?? "") });
    return Promise.resolve(new Response(new Uint8Array([73, 68, 51, 4]), { headers: { "content-type": "audio/mpeg" } }));
  };
  return { fn: fn as typeof fetch, calls };
}

Deno.test("read-aloud: off without an OpenAI key; with one, voices, previews and spend limits", async () => {
  const off = setup();
  assert((await off.call("GET", "/me")).json.voices.ready === false, "voices off without a key");
  const none = await off.call("POST", "/tts", { text: "Hello" });
  assert(none.status === 503 && none.json.code === "voices_off", "calm 'coming soon'");

  const { call, deps } = setup({ OPENAI_API_KEY: "test-key", COTSI_USER_DAILY_USD: "0.0001" });
  const ai = fakeOpenAI();
  deps.ttsFetch = ai.fn;
  assert((await call("GET", "/me")).json.voices.ready === true, "voices on with a key");

  const v = await call("GET", "/tts/voices");
  assert(v.json.voices[0].id === "marin-in" && v.json.voices[0].group === "en-IN" && v.json.default === "marin-in", "Indian accent first");

  const res = await call("POST", "/tts", { text: "Profit < cost", voice: "cedar-us", rate: 1.2 });
  assert(res.status === 200 && res.headers.get("content-type") === "audio/mpeg" && res.json.bytes === 4, "audio back");
  const sent = ai.calls[0];
  const body = JSON.parse(sent.body);
  assert(sent.url === "https://api.openai.com/v1/audio/speech" && sent.headers.get("Authorization") === "Bearer test-key", "key only goes to OpenAI");
  assert(body.voice === "cedar" && body.model === "gpt-4o-mini-tts" && body.input === "Profit < cost" && /American/.test(body.instructions) && /faster/.test(body.instructions), "request");
  assert((await call("GET", "/me")).json.usage.used > 0, "spend recorded");

  await call("POST", "/tts", { text: "Hi", voice: "nobody" }, "dev:sam");
  assert(JSON.parse(ai.calls[1].body).voice === "marin" && /Indian/.test(JSON.parse(ai.calls[1].body).instructions), "unknown voice falls back to default");

  assert((await call("POST", "/tts", { text: "More please" })).status === 429, "daily limit applies to voices");

  const p1 = await call("GET", "/tts/preview?voice=coral-in&rate=1", undefined, "dev:arjun");
  const made = ai.calls.length;
  const p2 = await call("GET", "/tts/preview?voice=coral-in&rate=1", undefined, "dev:meera");
  assert(p1.status === 200 && p2.status === 200 && ai.calls.length === made, "preview made once, then shared");
  assert((await call("GET", "/tts/preview?voice=xx&rate=1")).status === 400, "unknown voice refused");
});

Deno.test("topics and books: an overview, any page in any order, no tests, optional project", async () => {
  const { call } = setup();
  await call("PUT", "/prefs", { style: "plain" });
  const id = (await call("POST", "/tracks", { kind: "topic", title: "Compound interest" })).json.track.id;

  const early = await call("POST", `/tracks/${id}/chat`, { thread: "p1" });
  assert(early.status === 409, "pages wait for the overview");

  const made = await call("POST", `/tracks/${id}/outline`);
  const outline = made.json.track.state.outline;
  assert(made.status === 200 && outline.kind === "ideas" && outline.parts.length === 3, "overview of core ideas");
  assert(made.json.track.state.map.trunk.length === 3, "the review quiz gets a map");
  const again = await call("POST", `/tracks/${id}/outline`);
  assert(again.json.track.state.outline.parts[0].title === outline.parts[0].title, "asking twice keeps the first overview");

  // Any page, in any order: the third idea first.
  const third = await call("POST", `/tracks/${id}/chat`, { thread: "p3" });
  assert(third.json.t === "done" && third.json.track.state.partsDone.join() === "3", "page 3 opens first and is marked read");
  const first = await call("POST", `/tracks/${id}/chat`, { thread: "p1" });
  const text = first.events.filter((e) => e.t === "text").map((e) => e.d).join("");
  assert(!/your turn|which is right/i.test(text) && text.includes("What next?"), "next steps, not a quiz");
  assert(first.json.track.state.partsDone.join() === "1,3", "pages read are tracked");
  assert(first.json.track.state.cards.length >= 2, "each page adds review cards");
  assert((await call("POST", `/tracks/${id}/chat`, { thread: "p9" })).status === 404, "no page past the overview");

  const me = await call("GET", "/me");
  assert(me.json.tracks[0].unit === "ideas" && me.json.tracks[0].total === 3 && me.json.tracks[0].done === 2, "home shows pages read");

  const build = await call("POST", `/tracks/${id}/chat`, { thread: "build" });
  const brief = build.events.filter((e) => e.t === "text").map((e) => e.d).join("");
  assert(/I have my own idea/.test(brief) && /What are you on/.test(brief), "project asks which one and the device");

  // The prompt for these pages forbids tests and carries the overview.
  const track = me.json.tracks[0] && (await call("GET", `/tracks/${id}`)).json.track;
  const session = lessonSession({ today: "2026-11-18", name: "Riya", mode: "part", track, prefs: { style: "plain" }, part: 2 });
  assert(session.includes("Topic idea page") && session.includes("idea 2 of 3: Time beats amount") && session.includes("(read)"), "session names the page");

  const book = (await call("POST", "/tracks", { kind: "book", title: "Atomic Habits" })).json.track.id;
  const bo = await call("POST", `/tracks/${book}/outline`);
  assert(bo.json.track.state.outline.kind === "chapters" && bo.json.track.state.outline.parts.length === 5, "books list chapters");
  const ch = await call("POST", `/tracks/${book}/chat`, { thread: "p4" });
  assert(ch.events.map((e) => e.d ?? "").join("").includes("plateau"), "a chapter page teaches the chapter");
  assert((await call("GET", "/me")).json.tracks.find((t: { id: string }) => t.id === book).unit === "chapters", "home counts chapters");
});

Deno.test("lessons in Hindi or Marathi: setting, prompt, overview and voice", async () => {
  const { call, deps } = setup();
  await call("PUT", "/prefs", { style: "plain", lang: "mr" });
  assert((await call("GET", "/me")).json.prefs.lang === "mr", "Marathi saved");
  await call("PUT", "/prefs", { style: "plain", lang: "fr" });
  assert(!(await call("GET", "/me")).json.prefs.lang, "unknown languages fall back to English");
  await call("PUT", "/prefs", { style: "plain", lang: "hi" });

  const seen: string[] = [];
  const mock = deps.claude;
  deps.claude = (opts) => {
    seen.push(opts.system.map((b) => b.text).join("\n") + JSON.stringify(opts.messages));
    return mock(opts);
  };
  const id = (await call("POST", "/tracks", { kind: "topic", title: "Compound interest" })).json.track.id;
  const o = (await call("POST", `/tracks/${id}/outline`)).json.track.state.outline;
  assert(/Hindi \(Devanagari script\)/.test(seen[0]) && o.parts[0].title === "ब्याज पर भी ब्याज", "overview asked for and written in Hindi");
  const page = await call("POST", `/tracks/${id}/chat`, { thread: "p1" });
  assert(seen[1].includes("Language: Hindi") && page.events.map((e) => e.d ?? "").join("").includes("चक्रवृद्धि"), "lesson taught in Hindi");

  // Read-aloud: Hindi text is spoken as Hindi (or Marathi); English text stays English.
  const asked: string[] = [];
  const sarvam: { speaker: string; text: string }[] = [];
  deps.ttsFetch = ((u: unknown, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body));
    if (String(u).includes("sarvam")) {
      sarvam.push(body);
      return Promise.resolve(Response.json({ audios: [btoa("ID3mp3")] }));
    }
    asked.push(body.instructions);
    return Promise.resolve(new Response(new Uint8Array(10), { headers: { "content-type": "audio/mpeg" } }));
  }) as typeof fetch;
  deps.env.openaiApiKey = "test";
  await call("POST", "/tts", { text: "ब्याज पर भी ब्याज।", voice: "marin-in", lang: "hi" });
  await call("POST", "/tts", { text: "Interest earns interest.", voice: "marin-in", lang: "mr" });
  assert(/Hindi/.test(asked[0]) && /Indian accent/.test(asked[1]) && !/Hindi|Marathi/.test(asked[1]), "voice follows the text's language");

  // Marathi never goes to OpenAI: it waits for Sarvam (or Google).
  const soon = await call("POST", "/tts", { text: "व्याजावरही व्याज.", voice: "marin-in", lang: "mr" });
  assert(soon.status === 503 && soon.json.code === "voices_off_lang" && asked.length === 2, "no Marathi voice yet, and OpenAI isn't used");
  assert((await call("GET", "/tts/voices")).json.marathi === false, "the app knows Marathi isn't ready");
  deps.env.sarvamApiKey = "sk";
  const mr = await call("POST", "/tts", { text: "व्याजावरही व्याज.", voice: "cedar-in", lang: "mr" });
  assert(mr.status === 200 && sarvam[0].speaker === "shubh" && sarvam[0].text === "व्याजावरही व्याज." && asked.length === 2, "Marathi goes to Sarvam, male voice kept");
  const prev = await call("GET", "/tts/preview?voice=marin-in&rate=1&lang=mr");
  assert(prev.status === 200 && sarvam[1].speaker === "priya", "Marathi previews use Sarvam too");
  const hiPrev = await call("GET", "/tts/preview?voice=marin-in&rate=1&lang=hi");
  assert(hiPrev.status === 200 && /Hindi/.test(asked[2]), "Hindi previews stay with OpenAI");
});

Deno.test("voice comparison: three providers, made once, members only", async () => {
  const { call, deps } = setup();
  const hits: string[] = [];
  const b64 = btoa("ID3fakemp3");
  deps.ttsFetch = ((u: string | URL, init?: RequestInit) => {
    const url = String(u);
    hits.push(url);
    const headers = new Headers(init?.headers);
    if (url.includes("sarvam")) {
      const body = JSON.parse(String(init?.body));
      assert(headers.get("api-subscription-key") === "sk" && body.language_code === "mr-IN" && body.model === "bulbul:v3", "Sarvam request");
      return Promise.resolve(Response.json({ audios: [b64] }));
    }
    if (url.includes("/v1/voices")) {
      assert(headers.get("X-Goog-Api-Key") === "gk", "Google key header");
      return Promise.resolve(Response.json({ voices: [
        { name: "hi-IN-Standard-A", ssmlGender: "FEMALE", languageCodes: ["hi-IN"] },
        { name: "hi-IN-Chirp3-HD-Aoede", ssmlGender: "FEMALE", languageCodes: ["hi-IN"] },
        { name: "hi-IN-Chirp3-HD-Charon", ssmlGender: "MALE", languageCodes: ["hi-IN"] },
      ] }));
    }
    if (url.includes("text:synthesize")) return Promise.resolve(Response.json({ audioContent: b64 }));
    return Promise.resolve(new Response(new Uint8Array(8), { headers: { "content-type": "audio/mpeg" } }));
  }) as typeof fetch;
  deps.env.openaiApiKey = "ok";
  const info = await call("GET", "/tts/compare");
  assert(info.json.providers.openai && !info.json.providers.sarvam && info.json.samples.mr.includes("चक्रवाढ"), "lists providers and samples");
  const off = await call("GET", "/tts/compare/clip?provider=sarvam&lang=mr&gender=female");
  assert(off.status === 503 && off.json.code === "not_set_up", "unset providers say so");

  deps.env.sarvamApiKey = "sk";
  deps.env.googleTtsApiKey = "gk";
  const sarvam = await call("GET", "/tts/compare/clip?provider=sarvam&lang=mr&gender=female");
  assert(sarvam.status === 200 && sarvam.headers.get("x-voice") === "bulbul:v3 · priya", "Sarvam clip");
  const google = await call("GET", "/tts/compare/clip?provider=google&lang=hi&gender=female");
  assert(google.status === 200 && google.headers.get("x-voice") === "hi-IN-Chirp3-HD-Aoede", "Google picks its best voice");
  const before = hits.length;
  await call("GET", "/tts/compare/clip?provider=google&lang=hi&gender=female", undefined, "dev:other");
  assert(hits.length === before, "made once, shared");
  assert((await call("GET", "/tts/compare/clip?provider=x&lang=hi&gender=male")).status === 400, "bad sample rejected");
});

Deno.test("older lessons reuse their map as the overview, at no cost", async () => {
  const { call } = setup();
  await call("PUT", "/prefs", { style: "plain" });
  const id = (await call("POST", "/tracks", { kind: "topic", title: "How HTTPS works" })).json.track.id;
  await call("POST", `/tracks/${id}/chat`, {});
  await call("POST", `/tracks/${id}/chat`, { message: "₹11,000" });
  const usedBefore = (await call("GET", "/me")).json.usage.used;
  const made = await call("POST", `/tracks/${id}/outline`);
  const o = made.json.track.state.outline;
  assert(o.legacy === true && o.parts.length === 3 && made.json.track.state.partsDone.join() === "1", "map becomes the overview, progress kept");
  assert((await call("GET", "/me")).json.usage.used === usedBefore, "no AI call");
  assert((await call("GET", `/tracks/${id}?thread=main`)).json.messages.length > 0, "the earlier lesson is still there");
});

Deno.test("pictures: read once by the small model, described for the lesson", async () => {
  const { call, deps } = setup();
  await call("PUT", "/prefs", { style: "plain" });
  const seen: { model: string; content: unknown }[] = [];
  const mock = deps.claude;
  deps.claude = (opts) => {
    seen.push({ model: opts.model, content: opts.messages });
    return mock(opts);
  };
  const id = (await call("POST", "/tracks", { kind: "topic", title: "Python basics" })).json.track.id;
  await call("POST", `/tracks/${id}/outline`);
  await call("POST", `/tracks/${id}/chat`, { thread: "p1" });

  const bad = await call("POST", `/tracks/${id}/chat`, { thread: "p1", image: { data: "aGVsbG8=" } });
  assert(bad.status === 400 && /photo or screenshot/.test(bad.json.error), "only real pictures");
  const huge = await call("POST", `/tracks/${id}/chat`, { thread: "p1", image: { data: "/9j/" + "A".repeat(2_000_000) } });
  assert(huge.status === 400 && /too large/.test(huge.json.error), "size limit");

  seen.length = 0;
  const thumb = "data:image/jpeg;base64,/9j/AAAA";
  const sent = await call("POST", `/tracks/${id}/chat`, { thread: "p1", message: "Why this error?", image: { data: "/9j/" + "A".repeat(500), thumb } });
  assert(sent.json.t === "done" && sent.events.some((e) => e.t === "status" && /picture/.test(e.d)), "says it's looking");
  assert(seen[0].model === "claude-haiku-5-5", "the small model reads the picture");
  assert(JSON.stringify(seen[0].content).includes('"type":"image"'), "it gets the picture");
  assert(seen[1].model === "claude-sonnet-5-5", "the lesson model answers");
  const lessonSaw = JSON.stringify(seen[1].content);
  assert(lessonSaw.includes("TypeError") && lessonSaw.includes("Why this error?") && !lessonSaw.includes("/9j/"), "the lesson gets the description, not the picture");

  const got = await call("GET", `/tracks/${id}?thread=p1`);
  const mine = got.json.messages.find((m: { image?: unknown }) => m.image);
  assert(mine.image.thumb === thumb && mine.image.desc.includes("TypeError"), "the preview and description are kept");

  // Later replies reuse the description, without reading the picture again.
  seen.length = 0;
  await call("POST", `/tracks/${id}/chat`, { thread: "p1", message: "Thanks" });
  assert(seen.length === 1 && JSON.stringify(seen).includes("TypeError"), "no second picture read");

  const onlyPicture = await call("POST", `/tracks/${id}/chat`, { thread: "p1", image: { data: "iVBORw0KGgo" + "A".repeat(100) } });
  assert(onlyPicture.json.t === "done", "a picture alone is enough");
  assert((await call("GET", "/me")).json.usage.used > 0, "picture reads count toward the daily limit");
});

Deno.test("review thread uses saved state and reschedules", async () => {
  const { call } = setup();
  const id = (await call("POST", "/tracks", { kind: "book", title: "Atomic Habits" })).json.track.id;
  await call("POST", `/tracks/${id}/chat`, {});
  const review = await call("POST", `/tracks/${id}/chat`, { thread: "review-20261111" });
  assert(review.json.t === "done", "review runs");
  assert(review.json.track.state.nextReviewAt === "2026-11-13", "next review in 3 days");
  assert(review.json.track.state.map.trunk.length === 3, "review doesn't erase the map");
});

Deno.test("job path: profile, scans, recommend, choose, plan, milestone, research", async () => {
  const { call } = setup();
  await call("PUT", "/prefs", { style: "characters", shows: "Friends" });
  const notPdf = await call("POST", "/job/profile", { pdfBase64: "AAAA", prefs: PREFS });
  assert(notPdf.status === 400, "non-PDF rejected");
  const early = await call("POST", "/job/scan", { signal: "hiring" });
  assert(early.status === 409, "scan needs a profile");

  const prof = await call("POST", "/job/profile", { pdfBase64: PDF, prefs: PREFS });
  assert(prof.status === 200 && prof.json.draft.profile.first_name === "Riya", "profile extracted");
  const again = await call("POST", "/job/profile", { pdfBase64: PDF, prefs: PREFS });
  assert(again.status === 429 && again.json.code === "analysis_limit", "one analysis per day");

  for (const signal of ["hiring", "money", "launches", "momentum"]) {
    const scan = await call("POST", "/job/scan", { signal });
    assert(scan.json.t === "done" && scan.json.text.includes("Strongest signal"), `scan ${signal}`);
    assert(scan.events.some((e) => e.t === "status"), "scan reports search status");
  }
  const recs = await call("POST", "/job/recommend");
  assert(recs.status === 200 && recs.json.draft.recs.roles.length === 3, "three roles");
  assert(recs.json.draft.recs.roles[0].evidence.length === 1, "evidence link kept when it appears in scans");

  const chosen = await call("POST", "/job/choose", { index: 0 });
  const id = chosen.json.track.id;
  assert(chosen.json.track.kind === "job", "job track created");

  const tooEarly = await call("POST", `/tracks/${id}/chat`, { thread: "m1" });
  assert(tooEarly.status === 409, "milestone needs a roadmap");

  const q = await call("POST", `/tracks/${id}/chat`, { thread: "plan" });
  assert(q.events.map((e) => e.d ?? "").join("").includes("cotsi-choices"), "plan asks diagnostics");
  const roadmap = await call("POST", `/tracks/${id}/chat`, { thread: "plan", message: "The number of open tickets; Line chart" });
  assert(roadmap.json.track.state.roadmap.milestones.length === 6, "roadmap saved");

  const r = roadmap.json.track.state.roadmap;
  assert(r.milestones[0].topics.length === 4 && r.milestones[4].capstone === true, "topics and capstone saved");
  assert(r.start_points.length === 2, "start points saved");

  // Strict order: later topics and the hands-on build are locked.
  const locked = await call("POST", `/tracks/${id}/chat`, { thread: "m1t2l" });
  assert(locked.status === 403 && locked.json.code === "locked", "topic 2 waits for topic 1");
  const lockedBuild = await call("POST", `/tracks/${id}/chat`, { thread: "m1" });
  assert(lockedBuild.status === 403 && lockedBuild.json.code === "locked", "the build waits for the topics");

  // Learn: done once the checks are answered.
  await call("POST", `/tracks/${id}/chat`, { thread: "m1t1l" });
  const learned = await call("POST", `/tracks/${id}/chat`, { thread: "m1t1l", message: "One ticket" });
  assert(learned.json.track.job.topics["1.1"].via === "learn", "topic 1 learned");

  // Revise: a run-through and a test; 5 of 5 passes.
  await call("POST", `/tracks/${id}/chat`, { thread: "m1t2r" });
  const revised = await call("POST", `/tracks/${id}/chat`, { thread: "m1t2r", message: "1... 2... 3... 4... 5..." });
  assert(revised.json.track.job.topics["1.2"].via === "revise", "topic 2 passed by revising");

  // I already know this: 3 of 5 fails, so only Learn is allowed.
  await call("POST", `/tracks/${id}/chat`, { thread: "m1t3q" });
  const failed = await call("POST", `/tracks/${id}/chat`, { thread: "m1t3q", message: "1... 2... 3... 4... 5..." });
  assert(!failed.json.track.job.topics["1.3"] && failed.json.track.job.mustLearn.includes("1.3"), "a failed test means Learn");
  const retest = await call("POST", `/tracks/${id}/chat`, { thread: "m1t3r" });
  assert(retest.status === 403 && retest.json.code === "locked", "no retest before learning");
  await call("POST", `/tracks/${id}/chat`, { thread: "m1t3l" });
  const relearned = await call("POST", `/tracks/${id}/chat`, { thread: "m1t3l", message: "It matches rows" });
  assert(relearned.json.track.job.topics["1.3"].via === "learn" && !relearned.json.track.job.mustLearn.includes("1.3"), "learned after failing");
  assert(relearned.json.track.job.started["1.3"] === "know", "how they started is remembered");

  const passMe = await call("POST", `/tracks/${id}/chat`, { thread: "m1t4q" });
  assert(passMe.status === 200, "topic 4 is open");
  await call("POST", `/tracks/${id}/chat`, { thread: "m1t4l" });
  await call("POST", `/tracks/${id}/chat`, { thread: "m1t4l", message: "Counts per group" });

  await call("POST", `/tracks/${id}/chat`, { thread: "m1" });
  const done = await call("POST", `/tracks/${id}/chat`, { thread: "m1", message: "Here is my query and answer" });
  assert(done.json.track.job.milestonesDone.includes(1), "milestone marked done");
  const next = await call("POST", `/tracks/${id}/chat`, { thread: "m2t1l" });
  assert(next.status === 200, "milestone 2's first topic opens after milestone 1");
  const bad = await call("POST", `/tracks/${id}/chat`, { thread: "m9" });
  assert(bad.status === 404, "unknown milestone");

  const hunt = await call("POST", `/tracks/${id}/chat`, { thread: "hunt" });
  assert(hunt.json.sources.length === 3 && hunt.events.some((e) => e.t === "status"), "job hunt returns sources");
  const edge = await call("POST", `/tracks/${id}/chat`, { thread: "edge" });
  assert(edge.json.t === "done", "unfair advantage runs");
  const me = await call("GET", "/me");
  const t0 = me.json.tracks[0];
  assert(t0.unit === "steps" && t0.total === 22 && t0.done === 5, `job progress on /me (${t0.done} of ${t0.total})`);
});

Deno.test("budget caps: per-user and whole-site, reset next day", async () => {
  const { call, setClock } = setup({ COTSI_USER_DAILY_USD: "0.03", COTSI_DAILY_BUDGET_USD: "0.05" });
  const id = (await call("POST", "/tracks", { kind: "topic", title: "Recursion" })).json.track.id;
  await call("POST", `/tracks/${id}/chat`, {});
  await call("POST", `/tracks/${id}/chat`, { message: "a" });
  const capped = await call("POST", `/tracks/${id}/chat`, { message: "b" });
  assert(capped.status === 429 && capped.json.code === "user_limit", "user cap reached");

  const id2 = (await call("POST", "/tracks", { kind: "topic", title: "Recursion" }, "dev:sam")).json.track.id;
  await call("POST", `/tracks/${id2}/chat`, {}, "dev:sam");
  const site = await call("POST", `/tracks/${id2}/chat`, { message: "a" }, "dev:sam");
  assert(site.status === 429 && site.json.code === "site_full", "site cap reached");

  setClock("2026-11-11T00:05:00Z");
  const next = await call("POST", `/tracks/${id}/chat`, { message: "b" });
  assert(next.json.t === "done", "caps reset the next day");
});

Deno.test("a started CV analysis can finish past the per-person cap", async () => {
  const { call } = setup({ COTSI_USER_DAILY_USD: "0.03" });
  const prefs = { hoursPerWeek: 5, horizonMonths: 3, location: "India", workMode: "either" };
  const profile = await call("POST", "/job/profile", { text: "Customer support lead. ".repeat(20), prefs });
  assert(profile.status === 200, "profile read");
  for (const signal of ["hiring", "money", "launches", "momentum"]) {
    const scan = await call("POST", "/job/scan", { signal });
    assert(scan.json.t === "done", `scan ${signal} finished past the cap`);
  }
  const recs = await call("POST", "/job/recommend");
  assert(recs.status === 200 && recs.json.draft.recs, "ranking finished past the cap");
  const id = (await call("POST", "/tracks", { kind: "topic", title: "Recursion" })).json.track.id;
  const lesson = await call("POST", `/tracks/${id}/chat`, {});
  assert(lesson.status === 429 && lesson.json.code === "user_limit", "ordinary lessons still respect the cap");
});

Deno.test("without an API key: sign-in works, lessons say launching soon", async () => {
  const { call, deps } = setup();
  deps.aiReady = false;
  const me = await call("GET", "/me");
  assert(me.status === 200 && me.json.ai.ready === false && me.json.ai.message, "me reports not ready");
  const id = (await call("POST", "/tracks", { kind: "topic", title: "Recursion" })).json.track.id;
  const lesson = await call("POST", `/tracks/${id}/chat`, {});
  assert(lesson.status === 503 && lesson.json.code === "not_ready", "lesson waits for launch");
  const cv = await call("POST", "/job/profile", { text: "Customer support lead. ".repeat(20), prefs: PREFS });
  assert(cv.status === 503 && cv.json.code === "not_ready", "CV analysis waits for launch");
  deps.aiReady = true;
  const later = await call("POST", "/job/profile", { text: "Customer support lead. ".repeat(20), prefs: PREFS });
  assert(later.status === 200, "the waiting attempt didn't use up the daily analysis");
});

Deno.test("only founding members on the list can use the AI", async () => {
  const { call, deps } = setup({ COTSI_MEMBERS: "Riya@X.com, someone@else.com" });
  const me = await call("GET", "/me");
  assert(me.json.ai.ready === true, "a listed member is ready (email match ignores case)");
  const id = (await call("POST", "/tracks", { kind: "topic", title: "Recursion" })).json.track.id;
  assert((await call("POST", `/tracks/${id}/chat`, {})).status === 200, "a member gets lessons");

  const other = await call("GET", "/me", undefined, "dev:sam");
  assert(other.status === 200 && other.json.ai.ready === false, "someone not on the list can sign in");
  assert(/early access list/.test(other.json.ai.message) && !/\bfree\b/i.test(other.json.ai.message), "and sees the early-access note");
  const theirs = (await call("POST", "/tracks", { kind: "topic", title: "Recursion" }, "dev:sam")).json.track.id;
  const lesson = await call("POST", `/tracks/${theirs}/chat`, {}, "dev:sam");
  assert(lesson.status === 403 && lesson.json.code === "members_only", "but can't start a lesson");
  const cv = await call("POST", "/job/profile", { text: "Customer support lead. ".repeat(20), prefs: PREFS }, "dev:sam");
  assert(cv.status === 403 && cv.json.code === "members_only", "or a CV analysis");

  deps.aiReady = false;
  const waiting = await call("POST", `/tracks/${theirs}/chat`, {}, "dev:sam");
  assert(waiting.status === 503 && waiting.json.code === "not_ready", "with no key, everyone sees the launching note first");

  const closed = setup({ COTSI_MEMBERS: "" });
  const nobody = await closed.call("GET", "/me");
  assert(nobody.json.ai.ready === false, "an empty list lets nobody in, so adding the key never opens the AI by accident");
  assert(isMember(["*"], "anyone@x.com") && !isMember(["a@x.com"], "") && !isMember([], "a@x.com"), "isMember");
});

Deno.test("an empty Claude account shows a calm 'paused' note, not 'rephrase'", () => {
  const low = Anthropic.APIError.generate(
    400,
    { type: "error", error: { type: "invalid_request_error", message: "Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits." } },
    undefined,
    new Headers(),
  );
  assert(isOutOfCredit(low), "credit balance error recognised");
  assert(describeError(low).status === 503 && /paused/.test(describeError(low).message), "learner sees the paused note");
  const cap = Anthropic.APIError.generate(
    429,
    { type: "error", error: { type: "rate_limit_error", message: "You have reached your API usage limits", details: { error_code: "enforced_spend_limit_reached" } } },
    undefined,
    new Headers(),
  );
  assert(isOutOfCredit(cap), "spend cap recognised");
  const busy = Anthropic.APIError.generate(
    429,
    { type: "error", error: { type: "rate_limit_error", message: "Number of request tokens has exceeded your per-minute rate limit" } },
    undefined,
    new Headers(),
  );
  assert(!isOutOfCredit(busy) && /busy/.test(describeError(busy).message), "an ordinary rate limit still says busy");
  const bad = Anthropic.APIError.generate(
    400,
    { type: "error", error: { type: "invalid_request_error", message: "messages: text content blocks must be non-empty" } },
    undefined,
    new Headers(),
  );
  assert(!isOutOfCredit(bad), "other bad requests are unchanged");
});

Deno.test("streak, dream and daily reminders", async () => {
  const { call, deps, store, tick } = setup();
  const me0 = await call("GET", "/me?tz=Asia/Kolkata");
  assert(me0.json.streak.current === 0 && me0.json.dream === null && me0.json.reminder.on === false, "starts empty");

  const id = (await call("POST", "/tracks", { kind: "topic", title: "Recursion" })).json.track.id;
  await call("POST", `/tracks/${id}/chat`, {});
  assert((await call("GET", "/me")).json.streak.current === 0, "opening a lesson doesn't count");
  await call("POST", `/tracks/${id}/chat`, { message: "A function calling itself" });
  const me1 = (await call("GET", "/me")).json;
  assert(me1.streak.current === 1 && me1.streak.doneToday, "answering counts today");

  assert((await call("PUT", "/dream", { kind: "other" })).status === 400, "'something else' needs words");
  const dream = await call("PUT", "/dream", { kind: "bike", text: "Royal Enfield" });
  assert(dream.status === 200 && (await call("GET", "/me")).json.dream.text === "Royal Enfield", "dream saved");

  const key = await call("GET", "/push/key");
  assert(key.status === 200 && key.json.key.length > 80, "push key made on first use");
  assert((await call("GET", "/push/key")).json.key === key.json.key, "and kept");
  const bad = await call("PUT", "/push", { subscription: { endpoint: "https://evil.example.com/x", keys: { p256dh: "a", auth: "b" } }, hour: 20 });
  assert(bad.status === 400, "only real push services");

  // A real browser subscription key pair, so the encryption step runs for real.
  const ua = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
  const p256dh = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey("raw", ua.publicKey)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh, auth: "BTBZMqHH6r4Tts7J_aSIgg" } };
  const on = await call("PUT", "/push", { subscription: sub, hour: 20, tz: "Asia/Kolkata" });
  assert(on.status === 200 && (await call("GET", "/me")).json.reminder.hour === 20, "reminder on at 8 pm");

  const sent: { url: string; auth: string }[] = [];
  deps.pushFetch = (url, init) => {
    sent.push({ url: String(url), auth: String((init?.headers as Record<string, string>).Authorization) });
    return Promise.resolve(new Response(null, { status: 201 }));
  };
  const cron = () => handle(new Request("https://x.supabase.co/functions/v1/api/cron/reminders", { method: "POST" }), deps).then((r) => r.json());

  // The test clock starts at 10:00 UTC = 15:30 in India: before the reminder hour.
  assert((await cron()).sent === 0 && sent.length === 0, "nothing before 8 pm");
  assert((await cron()).throttled === true, "calls within 10 minutes are ignored");
  tick(5 * 3600_000); // 20:30 in India, and they already learned today
  const r1 = await cron();
  assert(r1.sent === 0 && r1.learned === 1, "no nudge for someone who learned today");
  tick(24 * 3600_000); // next day 20:30: hasn't learned yet
  const r2 = await cron();
  assert(r2.sent === 1 && sent[0].url === sub.endpoint && sent[0].auth.startsWith("vapid t="), "reminder sent");
  tick(3600_000);
  assert((await cron()).sent === 0, "only one reminder a day");

  deps.pushFetch = () => Promise.resolve(new Response(null, { status: 410 }));
  tick(24 * 3600_000);
  const r3 = await cron();
  assert(r3.gone === 1 && (await call("GET", "/me")).json.reminder.on === false, "a blocked browser turns reminders off");

  await call("PUT", "/push", { subscription: sub, hour: 7 });
  await call("DELETE", "/me");
  assert((await store.list("_global", "push:")).length === 0, "deleting the account removes the reminder");
});

Deno.test("the Terms of Use must be accepted before the AI answers", async () => {
  const { call } = setup({ NO_AUTO_TERMS: "1" });
  const me = await call("GET", "/me");
  assert(me.json.terms.accepted === false && me.json.terms.version === TERMS_VERSION, "not yet accepted");
  const id = (await call("POST", "/tracks", { kind: "topic", title: "Recursion" })).json.track.id;
  const blocked = await call("POST", `/tracks/${id}/chat`, {});
  assert(blocked.status === 403 && blocked.json.code === "terms", "lessons wait for acceptance");
  assert((await call("PUT", "/terms", { version: TERMS_VERSION })).status === 400, "must confirm 18+");
  assert((await call("PUT", "/terms", { version: "old", adult: true })).status === 409, "must accept the current version");
  assert((await call("PUT", "/terms", { version: TERMS_VERSION, adult: true })).status === 200, "accepted");
  assert((await call("GET", "/me")).json.terms.accepted === true, "me shows accepted");
  assert((await call("POST", `/tracks/${id}/chat`, {})).status === 200, "lessons open");
});

Deno.test("users are isolated; delete removes everything", async () => {
  const { call, store } = setup();
  const id = (await call("POST", "/tracks", { kind: "topic", title: "Recursion" })).json.track.id;
  await call("POST", `/tracks/${id}/chat`, {});
  const other = await call("GET", `/tracks/${id}`, undefined, "dev:sam");
  assert(other.status === 404, "another user can't read the track");
  await call("DELETE", "/me");
  assert((await store.list("dev:riya", "")).length === 0, "all data deleted");
});

Deno.test("level-check start points and learner notes reach later lessons", () => {
  // deno-lint-ignore no-explicit-any
  const track: any = {
    id: "t1", kind: "job", title: "Data Analyst", createdAt: "", updatedAt: "",
    state: {
      notes: ["On Windows 11 laptop", "Has no SQL software yet"],
      roadmap: { outcome: "o", capstone: "c", start_points: ["SQL: from what a table is"], milestones: [{ n: 1, title: "SQL basics", hours: 6 }] },
    },
    job: {
      profile: { first_name: "", headline: "", location_country: "UK", years_experience: 1, current_role: "", fields: [], skills: [], education: "", languages: [], achievements: [], strengths: [], summary: "", is_cv: true, not_cv_reason: "" },
      prefs: { hoursPerWeek: 6, horizonMonths: 3, location: "UK", workMode: "either" },
      role: { title: "Data Analyst", one_liner: "", why_rising: "", signals: [], evidence: [], fit_score: 1, fit_reasons: [], have: [], gaps: ["SQL"], weeks_to_ready: 8, pay_note: "", confidence: "medium", first_step: "" },
    },
  };
  const s = lessonSession({ today: "2026-11-17", name: "Hitesh", mode: "milestone", track, prefs: { style: "plain" }, milestone: 1 });
  assert(s.includes("SQL: from what a table is"), "milestones know where each weak skill starts");
  assert(s.includes("Has no SQL software yet"), "notes are handed back");
  assert(s.includes("guide every step") && !s.includes("CAPSTONE"), "ordinary milestones are guided step by step");
  track.state.roadmap.milestones.push({ n: 2, title: "Capstone: stock planner", hours: 20 });
  const cap = lessonSession({ today: "2026-11-17", name: "Hitesh", mode: "milestone", track, prefs: { style: "plain" }, milestone: 2 });
  assert(cap.includes("CAPSTONE"), "the capstone asks for minimal help");
});

Deno.test("helpers", () => {
  assert(extractState("x\n```cotsi-state\n{\"phase\":\"done\"}\n```")?.phase === "done", "state parsed");
  assert(extractState("```cotsi-state\n{bad\n```") === null, "bad JSON ignored");
  const c = costOf("claude-sonnet-5-5", { input_tokens: 1000, output_tokens: 1000, cache_read_input_tokens: 10000 });
  assert(Math.abs(c - (0.002 + 0.01 + 0.001)) < 1e-9, "sonnet pricing");
  const o = costOf("claude-opus-5-5", { input_tokens: 100000, output_tokens: 2000, server_tool_use: { web_search_requests: 3 } });
  assert(Math.abs(o - (0.4 + 0.04 + 0.03)) < 1e-9, "opus pricing with searches");
});

Deno.test("people who sign in without access join the early-access list, and the admin page lets them in", async () => {
  const { call, deps, tick } = setup({ COTSI_MEMBERS: "tester@x.com", COTSI_ADMINS: "boss@x.com", COTSI_WAITLIST_URL: "https://sheet.example/exec" });
  const sent: URLSearchParams[] = [];
  const count = () => sent.length;
  let fail = true;
  deps.waitlistFetch = ((_url: string, init?: RequestInit) => {
    if (fail) return Promise.reject(new Error("sheet down"));
    sent.push(new URLSearchParams(String(init?.body)));
    return Promise.resolve(Response.json({ ok: true, status: "added", position: 7 }));
  }) as typeof fetch;

  // The sheet is down: they still see the page, and they're on Cotsi's own list.
  let me = await call("GET", "/me", undefined, "dev:new");
  assert(me.status === 200 && me.json.access.member === false, "not a member");
  assert(me.json.access.waitlist && me.json.access.waitlist.position === null, "waiting, no number yet");
  fail = false;
  await call("GET", "/me", undefined, "dev:new");
  assert(count() === 0, "no retry within the hour");
  tick(3600_000 + 1000);
  me = await call("GET", "/me", undefined, "dev:new");
  assert(count() === 1, "sent once the hour passed");
  const p = sent[0];
  assert(p.get("project") === "cotsi" && p.get("email") === "new@x.com" && p.get("name") === "Riya Sharma", "sheet row: project, email, name");
  assert(/Cotsi/.test(p.get("ref") ?? ""), "source says it came from Cotsi");
  assert(me.json.access.waitlist.position === 7, "their place on the list");
  await call("GET", "/me", undefined, "dev:new");
  assert(count() === 1, "sent only once");

  // No lessons or CV analysis while waiting.
  const job = await call("POST", "/job/profile", { pdfBase64: PDF, prefs: PREFS }, "dev:new");
  assert(job.status === 403 && job.json.code === "members_only", "AI stays locked");

  // Added to COTSI_MEMBERS later: they leave the waiting list on their next visit.
  {
    const late = setup({ COTSI_MEMBERS: "tester@x.com", COTSI_ADMINS: "boss@x.com" });
    await late.call("GET", "/me", undefined, "dev:later");
    assert((await late.call("GET", "/admin/access", undefined, "dev:boss")).json.waiting.length === 1, "waiting at first");
    late.deps.env.memberEmails.push("later@x.com");
    const now = await late.call("GET", "/me", undefined, "dev:later");
    assert(now.json.access.member === true, "member now");
    assert((await late.call("GET", "/admin/access", undefined, "dev:boss")).json.waiting.length === 0, "gone from the waiting list");
  }

  // Testers and admins never join the list.
  const tester = await call("GET", "/me", undefined, "dev:tester");
  assert(tester.json.access.member === true && tester.json.access.waitlist === null && count() === 1, "tester skips the list");
  const boss = await call("GET", "/me", undefined, "dev:boss");
  assert(boss.json.access.member && boss.json.access.admin, "admin has access and the page");

  // Only the admin can see the list.
  assert((await call("GET", "/admin/access", undefined, "dev:new")).status === 403, "not for learners");
  let admin = await call("GET", "/admin/access", undefined, "dev:boss");
  assert(admin.status === 200 && admin.json.waiting.length === 1 && admin.json.waiting[0].email === "new@x.com", "waiting list");
  assert(admin.json.testers.includes("tester@x.com"), "testers from Supabase shown");

  // Give access: they're in on their next visit, and move to "has access".
  admin = await call("POST", "/admin/access", { id: "dev:new", on: true }, "dev:boss");
  assert(admin.json.waiting.length === 0 && admin.json.granted[0].email === "new@x.com", "moved to has access");
  me = await call("GET", "/me", undefined, "dev:new");
  assert(me.json.access.member === true && me.json.ai.ready === true, "access works");
  assert((await call("POST", "/admin/access", { id: "dev:new", on: true }, "dev:new")).status === 403, "learners can't give access");

  // Take it back, then they delete their account: gone from both lists.
  admin = await call("POST", "/admin/access", { id: "dev:new", on: false }, "dev:boss");
  assert(admin.json.granted.length === 0 && admin.json.waiting.length === 1, "back on the waiting list");
  assert((await call("GET", "/me", undefined, "dev:new")).json.access.member === false, "access removed");
  await call("DELETE", "/me", undefined, "dev:new");
  admin = await call("GET", "/admin/access", undefined, "dev:boss");
  assert(admin.json.waiting.length === 0 && admin.json.granted.length === 0, "deleted accounts leave the lists");
  assert((await call("POST", "/admin/access", { id: "dev:new", on: true }, "dev:boss")).status === 404, "can't give access to a deleted account");
});

Deno.test("interests are saved cleanly", async () => {
  const { call } = setup();
  const put = await call("PUT", "/prefs", { style: "characters", interests: ["tech", "tech/networking", "book/money", "book/money", "<b>bad</b>", "a/b/c"] });
  assert(put.status === 200, "prefs saved");
  const me = await call("GET", "/me");
  assert(JSON.stringify(me.json.prefs.interests) === JSON.stringify(["tech", "tech/networking", "book/money"]), "only clean, unique ids kept");
  await call("PUT", "/prefs", { style: "plain" });
  assert((await call("GET", "/me")).json.prefs.interests.length === 3, "a save without interests keeps them");
  await call("PUT", "/prefs", { style: "plain", interests: [] });
  assert((await call("GET", "/me")).json.prefs.interests.length === 0, "clearing them on purpose works");
});

Deno.test("lessons can be prioritized (one), pinned, moved within the pins, and renamed", async () => {
  const { call } = setup();
  const make = async (title: string) => (await call("POST", "/tracks", { kind: "topic", title })).json.track.id as string;
  const [a, b, c, d] = [await make("Algebra"), await make("Biology"), await make("Chess"), await make("Drawing")];
  const act = async (id: string, action: string) => (await call("POST", `/tracks/${id}/arrange`, { action })).json;
  const order = (r: { priority: string | null; pins: string[] }) => [r.priority ?? "-", ...r.pins].join(",");

  assert(order(await act(a, "pin")) === `-,${a}`, "pin a");
  assert(order(await act(b, "pin")) === `-,${b},${a}`, "a new pin goes to the top of the pins");
  assert(order(await act(b, "down")) === `-,${a},${b}`, "move down");
  assert(order(await act(b, "down")) === `-,${a},${b}`, "can't move past the end");
  assert(order(await act(b, "up")) === `-,${b},${a}`, "move up");
  assert(order(await act(c, "prioritize")) === `${c},${b},${a}`, "prioritize c: very top");
  assert(order(await act(d, "prioritize")) === `${d},${c},${b},${a}`, "only one priority: c stays pinned, on top of the pins");
  assert(order(await act(d, "unprioritize")) === `-,${d},${c},${b},${a}`, "removing priority keeps it pinned");
  assert(order(await act(c, "unpin")) === `-,${d},${b},${a}`, "unpin");
  assert((await call("POST", `/tracks/${a}/arrange`, { action: "fly" })).status === 400, "unknown action");
  assert((await call("POST", `/tracks/${a}/arrange`, { action: "pin" }, "dev:sam")).status === 404, "not someone else's lesson");

  await act(b, "prioritize");
  let me = await call("GET", "/me");
  assert(me.json.priority === b && me.json.pins.join() === [d, a].join(), "me shows the arrangement");
  await call("DELETE", `/tracks/${b}`);
  me = await call("GET", "/me");
  assert(me.json.priority === null && !me.json.pins.includes(b), "a deleted lesson leaves the arrangement");

  const renamed = await call("PUT", `/tracks/${a}/name`, { name: "  My   money basics " });
  assert(renamed.json.track.label === "My money basics" && renamed.json.track.title === "Algebra", "rename keeps the original title for teaching");
  me = await call("GET", "/me");
  assert(me.json.tracks.find((t: { id: string }) => t.id === a).label === "My money basics", "the list shows the new name");
  await call("PUT", `/tracks/${a}/name`, { name: "" });
  assert((await call("GET", `/tracks/${a}`)).json.track.label === undefined, "empty name puts the title back");
  assert((await call("PUT", `/tracks/${a}/name`, { name: "x" }, "dev:sam")).status === 404, "can't rename someone else's");
});
