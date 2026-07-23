// ─────────────────────────────────────────────────────────────────────────
//  Weekend Availability Tracker — configuration
//  Fill in your Supabase keys below to turn on the shared, live calendar.
//  Leave them blank to run in local demo mode (data stays in your browser).
//  Full setup walkthrough: see README.md
// ─────────────────────────────────────────────────────────────────────────
window.APP_CONFIG = {
  // Paste these two values from your Supabase project
  // (Project Settings → API). Both are safe to ship in a static site.
  SUPABASE_URL: "https://tsragugquuipddyygzqb.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_U52LSfg0uOUxZ3SfcJdpyA_25Uai_sv",

  // Shown at the top of the calendar.
  CALENDAR_NAME: "LA Girls — Who's in Town",

  // A little welcome line under the title.
  TAGLINE: "Mark the weekends you're out of town. See who's around.",

  // The "home" city everyone is measured against (just for copy).
  HOME_CITY: "LA",

  // Avatar colors, handed out to friends in order as they join.
  MEMBER_COLORS: [
    "#F49AAE", "#F7B267", "#F4D35E", "#8FD694",
    "#7EC4E6", "#B39DDB", "#F48FB1", "#5FD0C5",
    "#FF9E80", "#A5D6A7", "#90CAF9", "#CE93D8"
  ]
};
