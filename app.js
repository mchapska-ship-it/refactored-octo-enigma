// ─────────────────────────────────────────────────────────────────────────
//  Weekend Availability Tracker — app logic
// ─────────────────────────────────────────────────────────────────────────
(function () {
  "use strict";

  const cfg = window.APP_CONFIG || {};
  const store = window.createStore();

  // ── App state ─────────────────────────────────────────────────────────
  const state = {
    members: [],
    trips: [],
    year: new Date().getFullYear(),
    meId: localStorage.getItem("weekend-tracker:me:" + store.groupId) || null
  };

  // ── Small helpers ─────────────────────────────────────────────────────
  const $ = (sel, root = document) => root.querySelector(sel);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const initials = (name) =>
    name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

  // ── Date helpers (date-only, no timezone surprises) ───────────────────
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function iso(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }
  function parseISO(s) {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d, 12, 0, 0); // noon avoids DST edge cases
  }
  function addDays(d, n) {
    const r = new Date(d);
    r.setDate(r.getDate() + n);
    return r;
  }
  function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  // Every weekend (Saturday) of a year, each with its Saturday + Sunday.
  function weekendsOfYear(year) {
    const out = [];
    let d = new Date(year, 0, 1, 12);
    while (d.getDay() !== 6) d = addDays(d, 1); // first Saturday
    while (d.getFullYear() === year) {
      const sat = d;
      const sun = addDays(d, 1);
      out.push({ sat, sun, key: iso(sat) });
      d = addDays(d, 7);
    }
    return out;
  }

  // Is a member away for a given weekend? (any trip overlapping Sat–Sun)
  function tripsOverlappingWeekend(weekend) {
    const satISO = iso(weekend.sat);
    const sunISO = iso(weekend.sun);
    return state.trips.filter(
      (t) => t.start_date <= sunISO && t.end_date >= satISO
    );
  }

  function labelForWeekend(w) {
    const a = `${MONTHS[w.sat.getMonth()]} ${w.sat.getDate()}`;
    const b = w.sat.getMonth() === w.sun.getMonth()
      ? `${w.sun.getDate()}`
      : `${MONTHS[w.sun.getMonth()]} ${w.sun.getDate()}`;
    return `${a}–${b}`;
  }

  function memberById(id) {
    return state.members.find((m) => m.id === id);
  }
  function me() {
    return state.meId ? memberById(state.meId) : null;
  }

  // The Saturday of the current (or upcoming) weekend, for highlighting.
  function thisWeekendKey() {
    let d = new Date();
    d.setHours(12, 0, 0, 0);
    // If it's Sunday, still "this weekend" (back up to Saturday).
    while (d.getDay() !== 6) d = addDays(d, d.getDay() === 0 ? -1 : 1);
    return iso(d);
  }

  // ── Data loading ──────────────────────────────────────────────────────
  async function refresh() {
    [state.members, state.trips] = await Promise.all([
      store.getMembers(),
      store.getTrips()
    ]);
    render();
  }

  // ── Rendering ─────────────────────────────────────────────────────────
  const root = $("#app");

  function render() {
    root.innerHTML = "";
    root.appendChild(renderHeader());
    root.appendChild(renderRoster());
    root.appendChild(renderGrid());
    root.appendChild(renderFooter());
  }

  function renderHeader() {
    const header = el("header", "header");

    const titleWrap = el("div", "title-wrap");
    titleWrap.appendChild(el("h1", "title", cfg.CALENDAR_NAME || "Who's in Town"));
    if (cfg.TAGLINE) titleWrap.appendChild(el("p", "tagline", cfg.TAGLINE));
    header.appendChild(titleWrap);

    const controls = el("div", "controls");

    // Year switcher
    const yearNav = el("div", "year-nav");
    const prev = el("button", "icon-btn", "‹");
    prev.title = "Previous year";
    prev.onclick = () => { state.year--; render(); };
    const label = el("span", "year-label", String(state.year));
    const next = el("button", "icon-btn", "›");
    next.title = "Next year";
    next.onclick = () => { state.year++; render(); };
    yearNav.append(prev, label, next);
    controls.appendChild(yearNav);

    // Me chip
    const person = me();
    const meBtn = el("button", "chip me-chip");
    if (person) {
      const dot = el("span", "dot");
      dot.style.background = person.color;
      meBtn.append(dot, document.createTextNode(person.name));
      meBtn.title = "This is you — click to switch";
    } else {
      meBtn.textContent = "Who are you?";
      meBtn.classList.add("primary");
    }
    meBtn.onclick = openIdentityModal;
    controls.appendChild(meBtn);

    // Add trip
    const addBtn = el("button", "chip primary", "+ Add a trip");
    addBtn.onclick = () => openTripModal();
    controls.appendChild(addBtn);

    // My trips
    if (person) {
      const mineBtn = el("button", "chip", "My trips");
      mineBtn.onclick = openMyTripsModal;
      controls.appendChild(mineBtn);
    }

    // Share
    const shareBtn = el("button", "chip", "Share");
    shareBtn.onclick = share;
    controls.appendChild(shareBtn);

    header.appendChild(controls);
    return header;
  }

  function renderRoster() {
    const bar = el("div", "roster");
    if (!state.members.length) {
      bar.appendChild(el("span", "roster-empty", "No one's here yet — be the first to add yourself."));
      return bar;
    }
    bar.appendChild(el("span", "roster-label", `${state.members.length} friend${state.members.length > 1 ? "s" : ""}:`));
    state.members.forEach((m) => {
      const chip = el("span", "chip roster-chip");
      const dot = el("span", "dot");
      dot.style.background = m.color;
      chip.append(dot, document.createTextNode(m.name));
      bar.appendChild(chip);
    });
    return bar;
  }

  function renderGrid() {
    const wrap = el("div", "grid-wrap");
    const weekends = weekendsOfYear(state.year);
    const todayKey = thisWeekendKey();

    let currentMonth = -1;
    let monthSection = null;

    weekends.forEach((w) => {
      if (w.sat.getMonth() !== currentMonth) {
        currentMonth = w.sat.getMonth();
        monthSection = el("section", "month");
        monthSection.appendChild(el("h2", "month-name", MONTHS[currentMonth] + " " + state.year));
        const cards = el("div", "cards");
        monthSection._cards = cards;
        monthSection.appendChild(cards);
        wrap.appendChild(monthSection);
      }

      const away = tripsOverlappingWeekend(w);
      const awayIds = new Set(away.map((t) => t.member_id));
      const inTown = state.members.filter((m) => !awayIds.has(m.id));

      const card = el("button", "card");
      if (w.key === todayKey) card.classList.add("is-now");

      const person = me();
      if (person) {
        card.classList.add(awayIds.has(person.id) ? "me-away" : "me-in");
      }

      card.appendChild(el("div", "card-date", labelForWeekend(w)));
      if (w.key === todayKey) card.appendChild(el("span", "now-badge", "this weekend"));

      // Who's in town — the headline number.
      const count = el("div", "in-count");
      count.append(
        el("span", "in-num", String(inTown.length)),
        el("span", "in-word", inTown.length === 1 ? " in town" : " in town")
      );
      if (state.members.length) card.appendChild(count);

      // Away avatars.
      if (away.length) {
        const avatars = el("div", "avatars");
        away.slice(0, 8).forEach((t) => {
          const m = memberById(t.member_id);
          if (!m) return;
          const a = el("span", "avatar", initials(m.name));
          a.style.background = m.color;
          a.title = m.name + (t.destination ? " → " + t.destination : " (away)");
          avatars.appendChild(a);
        });
        const awayLabel = el("div", "away-label", `${away.length} away`);
        card.append(awayLabel, avatars);
      } else if (state.members.length) {
        card.appendChild(el("div", "all-here", "everyone's around ✨"));
      }

      card.onclick = () => openWeekendModal(w);
      monthSection._cards.appendChild(card);
    });

    return wrap;
  }

  function renderFooter() {
    const f = el("footer", "footer");
    const mode = store.mode === "supabase"
      ? "Live · shared with everyone on this link"
      : "Demo mode · data saved only in this browser (add Supabase keys to go live)";
    f.appendChild(el("span", "mode-badge " + store.mode, mode));
    return f;
  }

  // ── Identity ──────────────────────────────────────────────────────────
  function setMe(id) {
    state.meId = id;
    localStorage.setItem("weekend-tracker:me:" + store.groupId, id);
  }

  function openIdentityModal() {
    const body = el("div");
    body.appendChild(el("p", "modal-lead", "Pick your name so your trips are yours. No password — this just remembers you on this device."));

    if (state.members.length) {
      const list = el("div", "pick-list");
      state.members.forEach((m) => {
        const b = el("button", "pick-item");
        if (m.id === state.meId) b.classList.add("selected");
        const dot = el("span", "dot"); dot.style.background = m.color;
        b.append(dot, document.createTextNode(m.name));
        b.onclick = () => { setMe(m.id); closeModal(); render(); };
        list.appendChild(b);
      });
      body.appendChild(el("div", "modal-sub", "Claim your name:"));
      body.appendChild(list);
    }

    body.appendChild(el("div", "modal-sub", "New here?"));
    const form = el("form", "inline-form");
    const input = el("input", "text-input");
    input.placeholder = "Your name";
    input.maxLength = 40;
    const add = el("button", "chip primary", "Add me");
    add.type = "submit";
    form.append(input, add);
    form.onsubmit = async (e) => {
      e.preventDefault();
      const name = input.value.trim();
      if (!name) return;
      add.disabled = true;
      const m = await store.addMember(name);
      setMe(m.id);
      closeModal();
      await refresh();
    };
    body.appendChild(form);

    openModal("Who are you?", body);
    setTimeout(() => input.focus(), 50);
  }

  // ── Weekend detail ────────────────────────────────────────────────────
  function openWeekendModal(w) {
    const away = tripsOverlappingWeekend(w);
    const awayByMember = new Map(away.map((t) => [t.member_id, t]));
    const inTown = state.members.filter((m) => !awayByMember.has(m.id));

    const body = el("div");
    const person = me();

    // Quick self toggle.
    if (person) {
      const amAway = awayByMember.has(person.id);
      const toggle = el("button", "big-toggle " + (amAway ? "away" : "in"));
      toggle.textContent = amAway ? "I'm away this weekend — tap to mark me back in" : "I'm around — tap to mark myself away";
      toggle.onclick = async () => {
        toggle.disabled = true;
        if (amAway) {
          // Remove the trip(s) that make me away this weekend (only if they
          // are single-weekend trips; otherwise send to My Trips to edit).
          const mine = away.filter((t) => t.member_id === person.id);
          const simple = mine.filter((t) => t.start_date === iso(w.sat) && t.end_date === iso(w.sun) || (t.start_date >= iso(w.sat) && t.end_date <= iso(w.sun)));
          if (simple.length) {
            for (const t of simple) await store.deleteTrip(t.id);
          } else {
            closeModal();
            openMyTripsModal();
            return;
          }
        } else {
          await store.addTrip({
            member_id: person.id,
            start_date: iso(w.sat),
            end_date: iso(w.sun),
            destination: null,
            note: null
          });
        }
        closeModal();
        await refresh();
      };
      body.appendChild(toggle);

      const detailLink = el("button", "text-link", "…or add trip details (where you're going)");
      detailLink.onclick = () => { closeModal(); openTripModal({ start: iso(w.sat), end: iso(w.sun) }); };
      body.appendChild(detailLink);
    } else {
      const hint = el("button", "big-toggle in", "Add yourself first to mark your weekends");
      hint.onclick = () => { closeModal(); openIdentityModal(); };
      body.appendChild(hint);
    }

    // In town.
    body.appendChild(el("div", "modal-sub", `In ${cfg.HOME_CITY || "town"} (${inTown.length})`));
    if (inTown.length) {
      const row = el("div", "chip-row");
      inTown.forEach((m) => row.appendChild(memberChip(m)));
      body.appendChild(row);
    } else {
      body.appendChild(el("p", "muted", "No one — quiet weekend."));
    }

    // Away, with details.
    body.appendChild(el("div", "modal-sub", `Away (${away.length})`));
    if (away.length) {
      const list = el("div", "away-list");
      away.forEach((t) => {
        const m = memberById(t.member_id);
        if (!m) return;
        const item = el("div", "away-item");
        item.appendChild(memberChip(m));
        const meta = el("div", "away-meta");
        if (t.destination) meta.appendChild(el("span", "dest", "→ " + t.destination));
        if (t.note) meta.appendChild(el("span", "note", t.note));
        meta.appendChild(el("span", "dates", `${t.start_date} → ${t.end_date}`));
        item.appendChild(meta);
        list.appendChild(item);
      });
      body.appendChild(list);
    } else {
      body.appendChild(el("p", "muted", "Everyone's around this weekend ✨"));
    }

    openModal(labelForWeekend(w), body);
  }

  function memberChip(m) {
    const chip = el("span", "chip roster-chip");
    const dot = el("span", "dot"); dot.style.background = m.color;
    chip.append(dot, document.createTextNode(m.name));
    return chip;
  }

  // ── Add / edit trip ───────────────────────────────────────────────────
  function openTripModal(opts) {
    opts = opts || {};
    const person = me();
    if (!person) { openIdentityModal(); return; }

    const editing = opts.trip || null;
    const body = el("div");
    const form = el("form", "trip-form");

    const mkField = (label, node) => {
      const f = el("label", "field");
      f.appendChild(el("span", "field-label", label));
      f.appendChild(node);
      return f;
    };

    const start = el("input", "text-input");
    start.type = "date";
    start.value = editing ? editing.start_date : (opts.start || "");
    const end = el("input", "text-input");
    end.type = "date";
    end.value = editing ? editing.end_date : (opts.end || opts.start || "");

    const dest = el("input", "text-input");
    dest.placeholder = "Where to? (optional) e.g. NYC, Cabo";
    dest.maxLength = 60;
    dest.value = editing && editing.destination ? editing.destination : "";

    const note = el("textarea", "text-input textarea");
    note.placeholder = "Notes for the group (optional) — e.g. 'Emma's bachelorette 🥂 come!'";
    note.maxLength = 280;
    note.value = editing && editing.note ? editing.note : "";

    const dates = el("div", "date-row");
    dates.append(mkField("Leaving", start), mkField("Back", end));
    form.append(dates, mkField("Destination", dest), mkField("Notes", note));

    const actions = el("div", "modal-actions");
    const save = el("button", "chip primary", editing ? "Save changes" : "Add trip");
    save.type = "submit";
    actions.appendChild(save);
    if (editing) {
      const del = el("button", "chip danger", "Delete");
      del.type = "button";
      del.onclick = async () => {
        del.disabled = true;
        await store.deleteTrip(editing.id);
        closeModal();
        await refresh();
      };
      actions.appendChild(del);
    }
    form.appendChild(actions);

    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!start.value) { start.focus(); return; }
      const s = start.value;
      const en = end.value || start.value;
      if (en < s) { alert("The 'Back' date is before the 'Leaving' date."); return; }
      save.disabled = true;
      const fields = {
        member_id: person.id,
        start_date: s,
        end_date: en,
        destination: dest.value.trim() || null,
        note: note.value.trim() || null
      };
      if (editing) await store.updateTrip(editing.id, fields);
      else await store.addTrip(fields);
      closeModal();
      await refresh();
    };

    body.appendChild(form);
    openModal(editing ? "Edit trip" : "Add a trip", body);
    setTimeout(() => start.focus(), 50);
  }

  function openMyTripsModal() {
    const person = me();
    if (!person) { openIdentityModal(); return; }
    const mine = state.trips
      .filter((t) => t.member_id === person.id)
      .sort((a, b) => a.start_date.localeCompare(b.start_date));

    const body = el("div");
    const addBtn = el("button", "chip primary", "+ Add a trip");
    addBtn.onclick = () => { closeModal(); openTripModal(); };
    body.appendChild(addBtn);

    if (!mine.length) {
      body.appendChild(el("p", "muted", "No trips yet. Add the weekends you'll be out of town."));
    } else {
      const list = el("div", "my-trips");
      mine.forEach((t) => {
        const item = el("button", "my-trip");
        const main = el("div", "my-trip-main");
        main.appendChild(el("span", "my-trip-dates", `${t.start_date} → ${t.end_date}`));
        if (t.destination) main.appendChild(el("span", "dest", "→ " + t.destination));
        item.appendChild(main);
        if (t.note) item.appendChild(el("span", "note", t.note));
        item.onclick = () => { closeModal(); openTripModal({ trip: t }); };
        list.appendChild(item);
      });
      body.appendChild(list);
    }
    openModal(person.name + "'s trips", body);
  }

  // ── Share ─────────────────────────────────────────────────────────────
  async function share() {
    const url = window.location.href;
    const text = `Join our weekend calendar — mark when you're out of ${cfg.HOME_CITY || "town"} so we know who's around: ${url}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: cfg.CALENDAR_NAME, text, url });
        return;
      }
    } catch { /* user cancelled — fall through to copy */ }
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copied — send it to the group 💌");
    } catch {
      prompt("Copy this link and send it to your friends:", url);
    }
  }

  // ── Modal + toast plumbing ────────────────────────────────────────────
  function openModal(title, body) {
    closeModal();
    const overlay = el("div", "overlay");
    overlay.id = "overlay";
    const modal = el("div", "modal");
    const head = el("div", "modal-head");
    head.appendChild(el("h3", "modal-title", title));
    const x = el("button", "icon-btn", "✕");
    x.onclick = closeModal;
    head.appendChild(x);
    modal.append(head, body);
    overlay.appendChild(modal);
    overlay.onclick = (e) => { if (e.target === overlay) closeModal(); };
    document.body.appendChild(overlay);
    document.addEventListener("keydown", escClose);
  }
  function escClose(e) { if (e.key === "Escape") closeModal(); }
  function closeModal() {
    const o = $("#overlay");
    if (o) o.remove();
    document.removeEventListener("keydown", escClose);
  }
  function toast(msg) {
    const t = el("div", "toast", msg);
    document.body.appendChild(t);
    setTimeout(() => t.classList.add("show"), 10);
    setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 300); }, 2600);
  }

  // ── Boot ──────────────────────────────────────────────────────────────
  async function boot() {
    render(); // paint the shell immediately
    try {
      await refresh();
    } catch (err) {
      root.innerHTML = "";
      const box = el("div", "error-box");
      box.appendChild(el("h2", null, "Couldn't reach the calendar"));
      box.appendChild(el("p", null, "Double-check your Supabase URL and key in config.js, and that you've run the SQL in supabase/schema.sql."));
      box.appendChild(el("pre", null, String(err && err.message || err)));
      root.appendChild(box);
      return;
    }
    // First-time visitor with no identity → nudge them to add themselves.
    if (!me()) openIdentityModal();
    // Live updates.
    store.onChange(() => { refresh().catch(() => {}); });
  }

  boot();
})();
