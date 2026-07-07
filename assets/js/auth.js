/* ============================================================
   Stanguard & Sailors — authentication (demo version, localStorage)
   NOTE: this is a front-end demo. A production system requires
   a backend with server-side password hashing and sessions.
   ============================================================ */

var Auth = {
  USERS_KEY: "sgs_users",
  SESSION_KEY: "sgs_session",

  users: function () {
    try {
      return JSON.parse(localStorage.getItem(this.USERS_KEY) || "[]");
    } catch (e) { return []; }
  },

  saveUsers: function (arr) {
    localStorage.setItem(this.USERS_KEY, JSON.stringify(arr));
  },

  findUser: function (email) {
    var e = (email || "").trim().toLowerCase();
    return this.users().find(function (u) { return u.email === e; }) || null;
  },

  register: function (data) {
    var email = (data.email || "").trim().toLowerCase();
    if (!data.name || data.name.trim().length < 2) return { ok: false, error: "Please enter your full name." };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Please enter a valid email address." };
    if (!data.pass || data.pass.length < 8) return { ok: false, error: "Password must be at least 8 characters long." };
    if (data.pass !== data.pass2) return { ok: false, error: "Passwords do not match." };
    if (this.findUser(email)) return { ok: false, error: "An account with this email already exists. Please log in." };

    // optional referral code — must exist and belong to an affiliate partner
    var refCode = (data.refCode || "").trim().toUpperCase();
    var codeEntry = null;
    if (refCode) {
      codeEntry = (typeof AffCodes !== "undefined") ? AffCodes.find(refCode) : null;
      if (!codeEntry) return { ok: false, error: "Invalid referral code. Leave the field empty or check the code." };
    }

    var user = {
      name: data.name.trim(),
      email: email,
      pass: data.pass, // demo only — production: hash server-side
      role: "client",
      plan: data.plan || "Quarterly Plan",
      createdAt: new Date().toISOString().slice(0, 10),
      settings: {
        capital: 10000,
        positionPct: 20,
        notifyEmail: true,
        notifyTelegram: false,
        notifyReport: true
      }
    };
    var arr = this.users();
    arr.push(user);
    this.saveUsers(arr);

    // record the affiliate commission for this purchase (price after the code's discount)
    if (codeEntry && typeof Referrals !== "undefined") {
      var listPrice = PLAN_PRICES[user.plan] || 0;
      var discount = codeEntry.discountPct || 0;
      var amount = Math.round(listPrice * (1 - discount / 100) * 100) / 100;
      Referrals.add({
        code: codeEntry.code,
        email: maskEmail(email),
        plan: user.plan,
        amount: amount,
        discountPct: discount,
        commission: AFFILIATE_COMMISSION,
        date: new Date().toISOString().slice(0, 10)
      });
    }

    this.setSession(email);
    return { ok: true, user: user };
  },

  login: function (email, pass) {
    var u = this.findUser(email);
    if (!u || u.pass !== pass) return { ok: false, error: "Invalid email or password." };
    if (u.blocked) return { ok: false, error: "This account has been suspended. Please contact support." };
    this.setSession(u.email);
    return { ok: true, user: u };
  },

  setSession: function (email) {
    localStorage.setItem(this.SESSION_KEY, JSON.stringify({ email: email, at: Date.now() }));
  },

  logout: function () {
    localStorage.removeItem(this.SESSION_KEY);
  },

  current: function () {
    try {
      var s = JSON.parse(localStorage.getItem(this.SESSION_KEY) || "null");
      if (!s) return null;
      return this.findUser(s.email);
    } catch (e) { return null; }
  },

  /* Call on dashboard pages — redirects to login when no session. */
  require: function (loginPath) {
    var u = this.current();
    if (!u) {
      window.location.href = loginPath || "../login.html";
      return null;
    }
    return u;
  },

  /* Landing page for a user, depending on their role. */
  homeFor: function (user) {
    if (user && user.role === "admin") return "admin.html";
    if (user && user.role === "affiliate") return "affiliate.html";
    return "dashboard.html";
  },

  update: function (email, patch) {
    var arr = this.users();
    for (var i = 0; i < arr.length; i++) {
      if (arr[i].email === email) {
        for (var k in patch) {
          if (k === "settings") {
            arr[i].settings = Object.assign({}, arr[i].settings, patch.settings);
          } else {
            arr[i][k] = patch[k];
          }
        }
        this.saveUsers(arr);
        return arr[i];
      }
    }
    return null;
  },

  remove: function (email) {
    this.saveUsers(this.users().filter(function (u) { return u.email !== email; }));
    localStorage.removeItem("sgs_copied_" + email);
    // only end the session when the user deletes their own account
    try {
      var s = JSON.parse(localStorage.getItem(this.SESSION_KEY) || "null");
      if (s && s.email === email) this.logout();
    } catch (e) { this.logout(); }
  },

  setBlocked: function (email, blocked) {
    return this.update(email, { blocked: !!blocked });
  }
};

/* ---------- demo accounts with sample data ---------- */
(function ensureSeedAccounts() {
  if (typeof SIGNALS === "undefined") return;

  // demo client with copied-trade history
  if (!Auth.findUser("demo@stanguard.com")) {
    var arr = Auth.users();
    arr.push({
      name: "John Demo",
      email: "demo@stanguard.com",
      pass: "Demo1234",
      role: "client",
      plan: "Annual Plan",
      createdAt: "2026-03-01",
      settings: { capital: 10000, positionPct: 20, notifyEmail: true, notifyTelegram: true, notifyReport: true }
    });
    Auth.saveUsers(arr);

    // the demo user copied most closed signals + two active ones
    var skipped = { "SG-2603-04": 1, "SG-2605-02": 1, "SG-2606-05": 1 }; // a few were skipped
    var copied = SIGNALS
      .filter(function (s) { return !skipped[s.id]; })
      .filter(function (s) { return s.status === "closed" || s.id === "SG-2607-03" || s.id === "SG-2607-06"; })
      .map(function (s) { return { signalId: s.id, copiedAt: s.opened }; });
    Copied.save("demo@stanguard.com", copied);
  }

  // demo administrator
  if (!Auth.findUser("admin@stanguard.com")) {
    var arrA = Auth.users();
    arrA.push({
      name: "Stanislaw Kowal",
      email: "admin@stanguard.com",
      pass: "Admin1234",
      role: "admin",
      plan: "Administrator",
      createdAt: "2026-01-01",
      settings: {}
    });
    Auth.saveUsers(arrA);
  }

  // demo affiliate partner with a referral code
  if (!Auth.findUser("partner@stanguard.com")) {
    var arrP = Auth.users();
    arrP.push({
      name: "Anna Partner",
      email: "partner@stanguard.com",
      pass: "Partner123",
      role: "affiliate",
      refCode: "SAILOR10",
      plan: "Affiliate Partner",
      createdAt: "2026-02-15",
      settings: {}
    });
    Auth.saveUsers(arrP);
  }

  // the demo affiliate's referral code (10% client discount)
  if (typeof AffCodes !== "undefined" && !AffCodes.find("SAILOR10")) {
    AffCodes.add({ code: "SAILOR10", ownerEmail: "partner@stanguard.com", discountPct: 10 });
  }

  // sample client accounts so the admin panel has data to show
  if (!localStorage.getItem("sgs_seed_clients_v1")) {
    var seedClients = [
      { name: "Marek Wisniewski", email: "marek.w@example.com",  plan: "Quarterly Plan", createdAt: "2026-02-11" },
      { name: "Kate Nowak",       email: "kate.n@example.com",   plan: "Annual Plan",    createdAt: "2026-02-24" },
      { name: "Tomas Berg",       email: "tomas.b@example.com",  plan: "Monthly Plan",   createdAt: "2026-03-05" },
      { name: "Piotr Adamski",    email: "piotr.a@example.com",  plan: "Quarterly Plan", createdAt: "2026-03-18" },
      { name: "Anna Larsen",      email: "anna.l@example.com",   plan: "Monthly Plan",   createdAt: "2026-03-29" },
      { name: "David Chen",       email: "david.c@example.com",  plan: "Annual Plan",    createdAt: "2026-04-07" },
      { name: "Sofia Rossi",      email: "sofia.r@example.com",  plan: "Quarterly Plan", createdAt: "2026-04-21" },
      { name: "Jan Kowalczyk",    email: "jan.k@example.com",    plan: "Monthly Plan",   createdAt: "2026-05-02" },
      { name: "Emma Weber",       email: "emma.w@example.com",   plan: "Quarterly Plan", createdAt: "2026-05-16" },
      { name: "Lucas Meyer",      email: "lucas.m@example.com",  plan: "Monthly Plan",   createdAt: "2026-06-03" },
      { name: "Olivia Novak",     email: "olivia.n@example.com", plan: "Annual Plan",    createdAt: "2026-06-19" },
      { name: "Adam Zielinski",   email: "adam.z@example.com",   plan: "Quarterly Plan", createdAt: "2026-07-01" }
    ];
    var arrC = Auth.users();
    seedClients.forEach(function (c) {
      if (!Auth.findUser(c.email)) {
        arrC.push({
          name: c.name,
          email: c.email,
          pass: "Client1234",
          role: "client",
          plan: c.plan,
          createdAt: c.createdAt,
          settings: { capital: 10000, positionPct: 20, notifyEmail: true, notifyTelegram: false, notifyReport: true }
        });
      }
    });
    Auth.saveUsers(arrC);
    localStorage.setItem("sgs_seed_clients_v1", "1");
  }

  // sample referral purchases for the demo affiliate
  if (typeof Referrals !== "undefined" && Referrals.list().length === 0) {
    [
      { date: "2026-03-08", plan: "Quarterly Plan", email: "m***@gmail.com" },
      { date: "2026-03-21", plan: "Monthly Plan",   email: "k***@wp.pl" },
      { date: "2026-04-03", plan: "Annual Plan",    email: "t***@outlook.com" },
      { date: "2026-04-15", plan: "Quarterly Plan", email: "p***@gmail.com" },
      { date: "2026-04-28", plan: "Monthly Plan",   email: "a***@proton.me" },
      { date: "2026-05-05", plan: "Quarterly Plan", email: "d***@gmail.com" },
      { date: "2026-05-19", plan: "Annual Plan",    email: "s***@icloud.com" },
      { date: "2026-06-02", plan: "Monthly Plan",   email: "j***@gmail.com" },
      { date: "2026-06-14", plan: "Quarterly Plan", email: "w***@gmail.com" },
      { date: "2026-06-27", plan: "Quarterly Plan", email: "b***@yahoo.com" },
      { date: "2026-07-03", plan: "Monthly Plan",   email: "e***@gmail.com" }
    ].forEach(function (r) {
      var amount = PLAN_PRICES[r.plan];
      Referrals.add({
        code: "SAILOR10",
        email: r.email,
        plan: r.plan,
        amount: amount,
        commission: AFFILIATE_COMMISSION,
        date: r.date
      });
    });
  }
})();
