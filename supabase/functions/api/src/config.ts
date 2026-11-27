import type { Env } from "./types.ts";

function num(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/** Reads settings from environment variables. Only ANTHROPIC_API_KEY is required. */
export function readEnv(get: (name: string) => string | undefined): Env {
  return {
    anthropicApiKey: get("ANTHROPIC_API_KEY") ?? "",
    modelLesson: get("COTSI_MODEL_LESSON") || "claude-sonnet-5-5",
    modelPlan: get("COTSI_MODEL_PLAN") || "claude-sonnet-5-5",
    modelResearch: get("COTSI_MODEL_RESEARCH") || "claude-sonnet-5-5",
    modelVision: get("COTSI_MODEL_VISION") || "claude-haiku-5-5",
    dailyBudgetUsd: num(get("COTSI_DAILY_BUDGET_USD"), 10),
    userDailyUsd: num(get("COTSI_USER_DAILY_USD"), 1.5),
    jobAnalysesPerDay: num(get("COTSI_JOB_ANALYSES_PER_DAY"), 1),
    allowedOrigins: (get("COTSI_ALLOWED_ORIGINS") || "https://cotsi.siddheshthapa.com")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    // Supabase stops a free-plan function at 150 seconds, so give up a little earlier.
    requestTimeoutMs: num(get("COTSI_REQUEST_TIMEOUT_MS"), 140_000),
    devAuth: get("COTSI_DEV_AUTH") === "1",
    notReadyMessage:
      get("COTSI_NOT_READY_MESSAGE") ||
      "Cotsi is getting ready for launch. Lessons and CV analysis open very soon, and your account is all set.",
    // Who may use lessons and CV analysis: emails separated by commas, or * for everyone.
    // Empty means nobody yet, so adding the Claude key never opens the AI to the public by accident.
    memberEmails: (get("COTSI_MEMBERS") || "")
      .split(/[\s,;]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
    openaiApiKey: (get("OPENAI_API_KEY") ?? "").trim(),
    ttsModel: get("COTSI_TTS_MODEL") || "gpt-4o-mini-tts",
    // gpt-4o-mini-tts is about $0.015 per minute of speech, roughly 900 characters.
    ttsUsdPerMillion: num(get("COTSI_TTS_USD_PER_MILLION"), 17),
    sarvamApiKey: (get("SARVAM_API_KEY") ?? "").trim(),
    googleTtsApiKey: (get("GOOGLE_TTS_API_KEY") ?? "").trim(),
    membersOnlyMessage:
      get("COTSI_MEMBERS_ONLY_MESSAGE") ||
      "Cotsi is open to testers first. You're on the early access list, and you'll get an email when your access is ready.",
    // Who can open the early-access admin page. Defaults to Cotsi's owner (the contact on the Terms page).
    adminEmails: (get("COTSI_ADMINS") || "siddeshthapa02@gmail.com")
      .split(/[\s,;]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
    // The early-access page's sign-up script (early-access repo, projects.json → form_endpoint).
    // Set COTSI_WAITLIST_URL to "off" to stop adding people to the sheet.
    waitlistUrl: (() => {
      const v = (get("COTSI_WAITLIST_URL") ?? "").trim();
      if (v === "off") return "";
      return v || "https://script.google.com/macros/s/AKfycbwoM-VrGDlqSl6OBUr0QPmmoAdJ5zd1QXqPkKgBTyP4wMiyhWf_YIDXv_j7UlkEGeZkjQ/exec";
    })(),
  };
}
