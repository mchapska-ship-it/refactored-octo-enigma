// ─────────────────────────────────────────────────────────────────────────
//  My Calendar — a personal calendar for the things that matter:
//    ✈️  personal travel      💼  work travel      🎉  social events in LA
//
//  Deliberately NOT for work calls or small day-to-day items — just the
//  trips and plans worth seeing at a glance.
//
//  Single-user and self-contained: events live in this browser's
//  localStorage. No backend, no login. Open the page and use it.
// ─────────────────────────────────────────────────────────────────────────
(function () {
  "use strict";

  const STORE_KEY = "personal-calendar:events";

  const TYPES = {
    personal: { label: "Personal travel", emoji: "✈️" },
    work:     { label: "Work travel",     emoji: "💼" },
    social:   { label: "Social (LA)",     emoji: "🎉" }
  };

  const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  // ── Date helpers (all local, no timezone surprises) ──────────────────────
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const sameDay = (a, b) => iso(a) === iso(b);

  function fmtRange(startStr, endStr) {
    const s = parse(startStr);
    const e = endStr ? parse(endStr) : s;
    const opt = { month: "short", day: "numeric" };
    if (sameDay(s, e)) {
      return s.toLocaleDateString(undefined, { weekday: "short", ...opt });
    }
    const sameMonth = s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear();
    const left = s.toLocaleDateString(undefined, opt);
    const right = sameMonth
      ? e.getDate()
      : e.toLocaleDateString(undefined, opt);
    return `${left} – ${right}`;
  }

  // ── State ────────────────────────────────────────────────────────────────
  const today = new Date();
  let view = new Date(today.getFullYear(), today.getMonth(), 1);
  let events = load();
  const active = { personal: true, work: true, social: true };

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY));
      return Array.isArray(raw) ? raw : [];
    } catch { return []; }
  }
  function save() {
    localStorage.setItem(STORE_KEY, JSON.stringify(events));
  }
  function uid() {
    return "e-" + Math.random().toString(36).slice(2, 9);
  }

  // Every day (inclusive) an event covers.
  function eventDays(ev) {
    const out = [];
    let cur = parse(ev.start);
    const end = ev.end ? parse(ev.end) : cur;
    while (cur <= end) { out.push(iso(cur)); cur = addDays(cur, 1); }
    return out;
  }

  function eventsOn(dayStr) {
    return events
      .filter((ev) => active[ev.type])
      .filter((ev) => eventDays(ev).includes(dayStr))
      .sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
  }

  // ── Rendering ─────────────────────────────────────────────────────────────
  const root = document.getElementById("cal");

  function render() {
    root.innerHTML = "";
    root.appendChild(header());
    root.appendChild(toolbar());

    const wrap = el("div", "grid-wrap");
    wrap.appendChild(monthGrid());
    wrap.appendChild(upcomingPanel());
    root.appendChild(wrap);

    const hint = el("p", "hint");
    hint.innerHTML =
      "Saved on this device only. Alongside the shared friends tracker at " +
      '<a href="index.html">Who’s in Town</a>.';
    root.appendChild(hint);
  }

  function header() {
    const h = el("div", "head");
    const left = el("div");
    const h1 = el("h1"); h1.textContent = "My Calendar";
    const sub = el("div", "sub");
    sub.textContent = "Personal & work travel and social plans in LA — the big stuff, not the small stuff.";
    left.append(h1, sub);

    const add = el("button", "btn primary");
    add.textContent = "+ Add event";
    add.onclick = () => openModal();

    h.append(left, add);
    return h;
  }

  function toolbar() {
    const t = el("div", "toolbar");

    const nav = el("div", "monthnav");
    const prev = el("button", "btn nav-arrow"); prev.textContent = "‹";
    prev.setAttribute("aria-label", "Previous month");
    prev.onclick = () => { view.setMonth(view.getMonth() - 1); render(); };
    const next = el("button", "btn nav-arrow"); next.textContent = "›";
    next.setAttribute("aria-label", "Next month");
    next.onclick = () => { view.setMonth(view.getMonth() + 1); render(); };
    const label = el("h2");
    label.textContent = `${MONTHS[view.getMonth()]} ${view.getFullYear()}`;
    const todayBtn = el("button", "btn ghost"); todayBtn.textContent = "Today";
    todayBtn.onclick = () => { view = new Date(today.getFullYear(), today.getMonth(), 1); render(); };
    nav.append(prev, label, next, todayBtn);

    const filters = el("div", "filters");
    Object.keys(TYPES).forEach((key) => {
      const b = el("button", "chip-toggle");
      b.setAttribute("aria-pressed", String(active[key]));
      const dot = el("span", "dot " + key);
      const txt = document.createTextNode(TYPES[key].label);
      b.append(dot, txt);
      b.onclick = () => { active[key] = !active[key]; render(); };
      filters.appendChild(b);
    });

    t.append(nav, filters);
    return t;
  }

  function monthGrid() {
    const cal = el("div", "calendar");

    const dow = el("div", "dow");
    DOW.forEach((d) => { const s = el("span"); s.textContent = d; dow.appendChild(s); });
    cal.appendChild(dow);

    const weeks = el("div", "weeks");
    const first = new Date(view.getFullYear(), view.getMonth(), 1);
    const start = addDays(first, -first.getDay()); // back to Sunday

    for (let i = 0; i < 42; i++) {
      const date = addDays(start, i);
      const dayStr = iso(date);
      const cell = el("div", "day");
      if (date.getMonth() !== view.getMonth()) cell.classList.add("dim");
      if (sameDay(date, today)) cell.classList.add("today");
      cell.onclick = (e) => { if (e.target === cell || e.target.classList.contains("daynum")) openModal(null, dayStr); };

      const num = el("span", "daynum");
      num.textContent = date.getDate();
      cell.appendChild(num);

      const list = eventsOn(dayStr);
      const shown = list.slice(0, 3);
      shown.forEach((ev) => {
        const days = eventDays(ev);
        const isStart = days[0] === dayStr;
        const chip = el("div", "evt " + ev.type + (isStart ? "" : " mid"));
        const label = isStart
          ? `${TYPES[ev.type].emoji} ${ev.title}`
          : `↦ ${ev.title}`;
        chip.textContent = label;
        chip.title = `${ev.title} · ${fmtRange(ev.start, ev.end)}${ev.location ? " · " + ev.location : ""}`;
        chip.onclick = (e) => { e.stopPropagation(); openModal(ev); };
        cell.appendChild(chip);
      });
      if (list.length > shown.length) {
        const more = el("div", "more");
        more.textContent = `+${list.length - shown.length} more`;
        more.onclick = (e) => { e.stopPropagation(); openModal(null, dayStr); };
        cell.appendChild(more);
      }

      weeks.appendChild(cell);
    }
    cal.appendChild(weeks);
    return cal;
  }

  function upcomingPanel() {
    const panel = el("div", "panel");
    const h3 = el("h3"); h3.textContent = "Upcoming";
    panel.appendChild(h3);

    const todayStr = iso(today);
    const upcoming = events
      .filter((ev) => active[ev.type])
      .filter((ev) => (ev.end || ev.start) >= todayStr)
      .sort((a, b) => a.start.localeCompare(b.start))
      .slice(0, 8);

    if (upcoming.length === 0) {
      const e = el("div", "empty");
      e.innerHTML = active.personal && active.work && active.social
        ? "Nothing on the calendar yet.<br>Hit <strong>+ Add event</strong> to log your next trip or plan."
        : "Nothing upcoming in the selected filters.";
      panel.appendChild(e);
      return panel;
    }

    upcoming.forEach((ev) => {
      const row = el("div", "up " + ev.type);
      const bar = el("div", "bar");
      const body = el("div");
      const when = el("div", "when");
      when.textContent = fmtRange(ev.start, ev.end);
      const title = el("div", "title");
      title.textContent = `${TYPES[ev.type].emoji} ${ev.title}`;
      body.append(when, title);
      if (ev.location) {
        const meta = el("div", "meta");
        meta.textContent = "📍 " + ev.location;
        body.appendChild(meta);
      }
      row.append(bar, body);
      row.onclick = () => openModal(ev);
      panel.appendChild(row);
    });

    return panel;
  }

  // ── Add / edit modal ──────────────────────────────────────────────────────
  function openModal(existing, presetDate) {
    const editing = !!existing;
    const ev = existing || {
      type: "personal",
      title: "",
      start: presetDate || iso(today),
      end: "",
      location: "",
      note: ""
    };

    const overlay = el("div", "overlay");
    overlay.onclick = (e) => { if (e.target === overlay) close(); };

    const modal = el("div", "modal");
    const h3 = el("h3");
    h3.textContent = editing ? "Edit event" : "Add event";
    modal.appendChild(h3);

    // Type picker
    const typeField = el("div", "field");
    typeField.appendChild(labelEl("Type"));
    const pick = el("div", "typepick");
    let chosenType = ev.type;
    const labels = {};
    Object.keys(TYPES).forEach((key) => {
      const lab = el("label", key + (key === chosenType ? " on" : ""));
      const input = document.createElement("input");
      input.type = "radio"; input.name = "type"; input.value = key;
      input.checked = key === chosenType;
      input.onchange = () => {
        chosenType = key;
        Object.entries(labels).forEach(([k, l]) => l.classList.toggle("on", k === key));
      };
      lab.append(input, document.createTextNode(`${TYPES[key].emoji} ${TYPES[key].label}`));
      labels[key] = lab;
      pick.appendChild(lab);
    });
    typeField.appendChild(pick);
    modal.appendChild(typeField);

    // Title
    const titleIn = textField(modal, "Title", "text", ev.title,
      chosenType === "social" ? "Emma's birthday dinner" : "Trip to New York");

    // Dates
    const dateField = el("div", "field");
    dateField.appendChild(labelEl("Dates"));
    const row2 = el("div", "row2");
    const startIn = document.createElement("input");
    startIn.type = "date"; startIn.value = ev.start;
    const endIn = document.createElement("input");
    endIn.type = "date"; endIn.value = ev.end || "";
    endIn.placeholder = "End (optional)";
    row2.append(startIn, endIn);
    dateField.appendChild(row2);
    const dhint = el("div", "sub");
    dhint.style.marginTop = "6px";
    dhint.style.fontSize = "12px";
    dhint.textContent = "Leave the second date blank for a single-day event.";
    dateField.appendChild(dhint);
    modal.appendChild(dateField);

    // Location
    const locIn = textField(modal, "Location", "text", ev.location, "New York · Los Angeles · …");

    // Note
    const noteField = el("div", "field");
    noteField.appendChild(labelEl("Note (optional)"));
    const noteIn = document.createElement("textarea");
    noteIn.value = ev.note || "";
    noteField.appendChild(noteIn);
    modal.appendChild(noteField);

    // Actions
    const actions = el("div", "modal-actions");
    const del = el("button", "btn ghost");
    if (editing) {
      del.textContent = "Delete";
      del.style.color = "#c0392b";
      del.onclick = () => {
        events = events.filter((x) => x.id !== ev.id);
        save(); close(); render();
      };
    }
    const right = el("div", "right");
    const cancel = el("button", "btn"); cancel.textContent = "Cancel";
    cancel.onclick = close;
    const saveBtn = el("button", "btn primary");
    saveBtn.textContent = editing ? "Save" : "Add";
    saveBtn.onclick = () => {
      const title = titleIn.value.trim();
      if (!title) { titleIn.focus(); titleIn.style.borderColor = "#e07a7a"; return; }
      if (!startIn.value) { startIn.focus(); return; }
      let start = startIn.value;
      let end = endIn.value || "";
      if (end && end < start) { const t = start; start = end; end = t; }

      const record = {
        id: ev.id || uid(),
        type: chosenType,
        title,
        start,
        end,
        location: locIn.value.trim(),
        note: noteIn.value.trim()
      };
      if (editing) {
        events = events.map((x) => (x.id === ev.id ? record : x));
      } else {
        events.push(record);
      }
      save(); close();
      view = new Date(parse(start).getFullYear(), parse(start).getMonth(), 1);
      render();
    };
    right.append(cancel, saveBtn);
    actions.append(editing ? del : el("span"), right);
    modal.appendChild(actions);

    overlay.appendChild(modal);
    document.body.appendChild(overlay);
    titleIn.focus();

    function close() { overlay.remove(); document.removeEventListener("keydown", onKey); }
    function onKey(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", onKey);
  }

  // ── Tiny DOM helpers ──────────────────────────────────────────────────────
  function el(tag, cls) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    return n;
  }
  function labelEl(text) {
    const l = document.createElement("label");
    l.textContent = text;
    return l;
  }
  function textField(parent, label, type, value, placeholder) {
    const field = el("div", "field");
    field.appendChild(labelEl(label));
    const input = document.createElement("input");
    input.type = type;
    input.value = value || "";
    if (placeholder) input.placeholder = placeholder;
    field.appendChild(input);
    parent.appendChild(field);
    return input;
  }

  render();
})();
