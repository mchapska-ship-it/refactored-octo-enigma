// ─────────────────────────────────────────────────────────────────────────
//  Store — the data layer.
//
//  Two interchangeable backends behind one interface:
//    • supabase  → shared, live calendar for the whole group
//    • local     → demo mode, data kept in this browser only
//
//  Which one runs is decided automatically: if SUPABASE_URL and
//  SUPABASE_ANON_KEY are filled in (config.js), you get the shared backend;
//  otherwise you get local demo mode. The rest of the app never needs to
//  know which one is active.
//
//  Interface (all async unless noted):
//    store.mode                         → "supabase" | "local"
//    store.groupId                      → current group (from ?g= in the URL)
//    store.getMembers()                 → [{ id, name, color }]
//    store.addMember(name)              → member
//    store.renameMember(id, name)       → member
//    store.getTrips()                   → [{ id, member_id, start_date, end_date, destination, note }]
//    store.addTrip(fields)              → trip
//    store.updateTrip(id, fields)       → trip
//    store.deleteTrip(id)               → void
//    store.onChange(cb)                 → subscribe to remote changes
// ─────────────────────────────────────────────────────────────────────────
(function () {
  const cfg = window.APP_CONFIG || {};

  // The group id is the shared secret in your link (?g=...). Everyone who
  // opens the same link sees the same calendar. Default to "main".
  function currentGroupId() {
    const params = new URLSearchParams(window.location.search);
    return (params.get("g") || "main").trim().toLowerCase();
  }

  function pickColor(existingCount) {
    const palette = cfg.MEMBER_COLORS || ["#888"];
    return palette[existingCount % palette.length];
  }

  // ── Supabase backend ────────────────────────────────────────────────────
  function makeSupabaseStore(groupId) {
    const client = window.supabase.createClient(
      cfg.SUPABASE_URL,
      cfg.SUPABASE_ANON_KEY
    );

    async function getMembers() {
      const { data, error } = await client
        .from("members")
        .select("*")
        .eq("group_id", groupId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data || [];
    }

    async function addMember(name) {
      const existing = await getMembers();
      const row = {
        group_id: groupId,
        name: name.trim(),
        color: pickColor(existing.length)
      };
      const { data, error } = await client
        .from("members")
        .insert(row)
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    async function renameMember(id, name) {
      const { data, error } = await client
        .from("members")
        .update({ name: name.trim() })
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    async function getTrips() {
      const { data, error } = await client
        .from("trips")
        .select("*")
        .eq("group_id", groupId)
        .order("start_date", { ascending: true });
      if (error) throw error;
      return data || [];
    }

    async function addTrip(fields) {
      const row = { group_id: groupId, ...fields };
      const { data, error } = await client
        .from("trips")
        .insert(row)
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    async function updateTrip(id, fields) {
      const { data, error } = await client
        .from("trips")
        .update(fields)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    async function deleteTrip(id) {
      const { error } = await client.from("trips").delete().eq("id", id);
      if (error) throw error;
    }

    function onChange(cb) {
      // Live updates via Postgres change streams (see supabase/schema.sql,
      // which adds both tables to the realtime publication).
      const channel = client
        .channel("weekend-" + groupId)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "members", filter: "group_id=eq." + groupId },
          cb
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "trips", filter: "group_id=eq." + groupId },
          cb
        )
        .subscribe();

      // Belt-and-suspenders: if realtime isn't enabled on the project, a
      // gentle poll keeps everyone roughly in sync anyway.
      const poll = setInterval(cb, 20000);

      return () => {
        clearInterval(poll);
        client.removeChannel(channel);
      };
    }

    return {
      mode: "supabase",
      groupId,
      getMembers, addMember, renameMember,
      getTrips, addTrip, updateTrip, deleteTrip,
      onChange
    };
  }

  // ── Local demo backend ──────────────────────────────────────────────────
  function makeLocalStore(groupId) {
    const KEY = "weekend-tracker:" + groupId;
    const listeners = new Set();

    function read() {
      try {
        return JSON.parse(localStorage.getItem(KEY)) || { members: [], trips: [] };
      } catch {
        return { members: [], trips: [] };
      }
    }
    function write(db) {
      localStorage.setItem(KEY, JSON.stringify(db));
      listeners.forEach((cb) => cb());
    }
    function uid() {
      return "id-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
    }

    async function getMembers() {
      return read().members.slice();
    }
    async function addMember(name) {
      const db = read();
      const member = { id: uid(), name: name.trim(), color: pickColor(db.members.length) };
      db.members.push(member);
      write(db);
      return member;
    }
    async function renameMember(id, name) {
      const db = read();
      const m = db.members.find((x) => x.id === id);
      if (m) { m.name = name.trim(); write(db); }
      return m;
    }
    async function getTrips() {
      return read().trips.slice();
    }
    async function addTrip(fields) {
      const db = read();
      const trip = { id: uid(), ...fields };
      db.trips.push(trip);
      write(db);
      return trip;
    }
    async function updateTrip(id, fields) {
      const db = read();
      const t = db.trips.find((x) => x.id === id);
      if (t) { Object.assign(t, fields); write(db); }
      return t;
    }
    async function deleteTrip(id) {
      const db = read();
      db.trips = db.trips.filter((x) => x.id !== id);
      write(db);
    }
    function onChange(cb) {
      listeners.add(cb);
      // Sync across tabs in the same browser.
      const handler = (e) => { if (e.key === KEY) cb(); };
      window.addEventListener("storage", handler);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", handler);
      };
    }

    return {
      mode: "local",
      groupId,
      getMembers, addMember, renameMember,
      getTrips, addTrip, updateTrip, deleteTrip,
      onChange
    };
  }

  // ── Pick a backend ──────────────────────────────────────────────────────
  window.createStore = function createStore() {
    const groupId = currentGroupId();
    const hasSupabase =
      cfg.SUPABASE_URL &&
      cfg.SUPABASE_ANON_KEY &&
      window.supabase &&
      typeof window.supabase.createClient === "function";

    return hasSupabase ? makeSupabaseStore(groupId) : makeLocalStore(groupId);
  };
})();
