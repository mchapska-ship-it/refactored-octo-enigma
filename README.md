# 🌴 Who's in Town — Weekend Availability Tracker

A shared annual calendar for a group of friends to track who's around on
weekends. Everyone marks the trips when they're **out of town**; the app rolls
that up into a weekend-by-weekend view of **who's still in the city**. Great for
"is anyone around this Saturday?" and, for closer groups, sharing trip details
like destinations and notes ("Emma's bachelorette 🥂").

Built as a plain static site (HTML/CSS/JS, no build step) with an optional
[Supabase](https://supabase.com) backend for real-time sharing across everyone
on the link.

- **No accounts.** Open the link, type your name, you're in. Remembered on your device.
- **Live.** When Supabase is connected, everyone sees updates in real time.
- **Trip notes.** Optional destination + notes per blockout, for the more intimate groups.
- **Runs anywhere.** Netlify, Vercel, GitHub Pages, or just open `index.html`.

---

## Try it right now (demo mode)

Open `index.html` in a browser (or run a tiny local server — see below). With no
Supabase keys set, it runs in **demo mode**: everything works, but data lives
only in *your* browser. Perfect for kicking the tires before going live.

```bash
# from the project folder
python3 -m http.server 8000
# then visit http://localhost:8000
```

---

## Go live in ~5 minutes (shared calendar for the group)

### 1. Create a free Supabase project
1. Sign up at [supabase.com](https://supabase.com) → **New project** (the free tier is plenty).
2. Wait for it to finish provisioning.

### 2. Create the tables
1. In your project, open **SQL Editor → New query**.
2. Copy the entire contents of [`supabase/schema.sql`](supabase/schema.sql), paste, and click **Run**.

### 3. Add your keys
1. Go to **Project Settings → API**.
2. Copy the **Project URL** and the **anon / public** key.
3. Paste them into [`config.js`](config.js):

   ```js
   window.APP_CONFIG = {
     SUPABASE_URL: "https://YOUR-PROJECT.supabase.co",
     SUPABASE_ANON_KEY: "eyJhbGci...your anon key...",
     CALENDAR_NAME: "LA Girls — Who's in Town",
     // ...
   };
   ```

   > These two values are meant to live in the browser — the anon key is safe to
   > publish. Access is controlled by the row-level security policies in the SQL.

### 4. Deploy
Any static host works. Easiest options:

- **Netlify / Vercel:** drag-and-drop the folder, or connect this repo. No build command; publish directory is the project root.
- **GitHub Pages:** push to GitHub → repo **Settings → Pages** → deploy from the branch root.

Send the deployed link to your friends. Done. 💌

---

## How it works day to day

- **Add yourself:** tap **Who are you?** and enter your name (or claim an existing one).
- **Mark a weekend:** click any weekend → *"tap to mark myself away"*. One tap.
- **Add a real trip:** **+ Add a trip** → pick leaving/back dates, optional
  destination and a note. Trips can span multiple weekends; the calendar figures
  out which weekends you're gone.
- **See who's around:** each weekend card shows the **in-town count** and little
  avatars of who's away. Click for the full in/out list with everyone's notes.
- **Share:** the **Share** button copies the link.

## Separate calendars / sub-groups

The calendar is keyed by a `?g=` slug in the URL, so you can run more than one
group from the same deployment:

- `https://your-site.com/` → the main group (`g=main`)
- `https://your-site.com/?g=emma-bach` → a private bachelorette calendar

Each slug is its own independent calendar and its own shared secret. Share the
specific link with the specific people.

## Customizing

Everything friendly to tweak lives in [`config.js`](config.js): the calendar
name, tagline, home city, and the palette of avatar colors.

## Bonus: a personal calendar (just for you)

Alongside the shared friends tracker, this repo also ships a small **personal
calendar** at [`personal-calendar.html`](personal-calendar.html) — open it in a
browser and you're in. It's for tracking the big stuff worth seeing at a glance:

- ✈️ **Personal travel**
- 💼 **Work travel**
- 🎉 **Social events in LA**

…and deliberately not work calls or little day-to-day items. It's single-user
and self-contained: events are saved in your browser's local storage, no backend
or login. A month view with color-coded, multi-day trip spans plus an
**Upcoming** list, quick add/edit, and type filters. Fully independent of the
shared tracker above.

## Files

| File | What it is |
|------|------------|
| `index.html` | Page shell + script includes |
| `styles.css` | All styling |
| `config.js` | Your Supabase keys + calendar settings |
| `store.js` | Data layer (Supabase **or** local demo, same interface) |
| `app.js` | Calendar UI + interactions |
| `supabase/schema.sql` | Database tables, security policies, realtime |
| `personal-calendar.html` / `.css` / `.js` | Standalone personal calendar (travel + social), local-only |

## A note on privacy

This is designed for a trusted friend group. Anyone with a group's link can view
and edit that group's calendar — that's what makes it frictionless (no logins).
Keep the link within the group. If you later want stronger guarantees, the
natural upgrade is to add Supabase Auth and tighten the policies in
`supabase/schema.sql`.
