/* ============================================================
   Stanguard & Sailors — data layer (demo version, localStorage)
   In production, signals and accounts come from an API/backend.
   ============================================================ */

var PAIRS = ["BTC", "ETH", "SOL", "XRP", "HYPE"];

var PAIR_NAMES = {
  BTC: "Bitcoin",
  ETH: "Ethereum",
  SOL: "Solana",
  XRP: "XRP (Ripple)",
  HYPE: "Hyperliquid"
};

/* Signals: closed (status "closed" + resultPct) and active (status "active"). */
var BASE_SIGNALS = [
  { id: "SG-2603-01", pair: "BTC",  dir: "LONG",  entry: 96400,  sl: 93600,  tp: 101300, opened: "2026-03-02", closed: "2026-03-06", resultPct: 5.0,  status: "closed" },
  { id: "SG-2603-02", pair: "ETH",  dir: "LONG",  entry: 5180,   sl: 4990,   tp: 5520,   opened: "2026-03-04", closed: "2026-03-09", resultPct: 6.5,  status: "closed" },
  { id: "SG-2603-03", pair: "SOL",  dir: "SHORT", entry: 212,    sl: 221,    tp: 196,    opened: "2026-03-07", closed: "2026-03-11", resultPct: 7.4,  status: "closed" },
  { id: "SG-2603-04", pair: "XRP",  dir: "LONG",  entry: 2.42,   sl: 2.31,   tp: 2.66,   opened: "2026-03-10", closed: "2026-03-12", resultPct: -4.5, status: "closed" },
  { id: "SG-2603-05", pair: "BTC",  dir: "SHORT", entry: 101800, sl: 104900, tp: 97300,  opened: "2026-03-14", closed: "2026-03-18", resultPct: 4.4,  status: "closed" },
  { id: "SG-2603-06", pair: "HYPE", dir: "LONG",  entry: 38.2,   sl: 35.9,   tp: 43.5,   opened: "2026-03-17", closed: "2026-03-24", resultPct: 9.5,  status: "closed" },
  { id: "SG-2604-01", pair: "ETH",  dir: "SHORT", entry: 5450,   sl: 5610,   tp: 5170,   opened: "2026-04-01", closed: "2026-04-02", resultPct: -2.9, status: "closed" },
  { id: "SG-2604-02", pair: "BTC",  dir: "LONG",  entry: 99200,  sl: 96800,  tp: 104600, opened: "2026-04-03", closed: "2026-04-09", resultPct: 5.4,  status: "closed" },
  { id: "SG-2604-03", pair: "SOL",  dir: "LONG",  entry: 205,    sl: 197,    tp: 224,    opened: "2026-04-06", closed: "2026-04-14", resultPct: 9.2,  status: "closed" },
  { id: "SG-2604-04", pair: "XRP",  dir: "SHORT", entry: 2.71,   sl: 2.83,   tp: 2.52,   opened: "2026-04-10", closed: "2026-04-15", resultPct: 7.0,  status: "closed" },
  { id: "SG-2604-05", pair: "HYPE", dir: "LONG",  entry: 41.5,   sl: 38.8,   tp: 46.9,   opened: "2026-04-16", closed: "2026-04-18", resultPct: -6.5, status: "closed" },
  { id: "SG-2604-06", pair: "BTC",  dir: "LONG",  entry: 103400, sl: 100900, tp: 108800, opened: "2026-04-20", closed: "2026-04-27", resultPct: 5.2,  status: "closed" },
  { id: "SG-2604-07", pair: "ETH",  dir: "LONG",  entry: 5390,   sl: 5210,   tp: 5760,   opened: "2026-04-24", closed: "2026-04-30", resultPct: 6.9,  status: "closed" },
  { id: "SG-2605-01", pair: "SOL",  dir: "SHORT", entry: 231,    sl: 240,    tp: 214,    opened: "2026-05-02", closed: "2026-05-07", resultPct: 7.4,  status: "closed" },
  { id: "SG-2605-02", pair: "BTC",  dir: "SHORT", entry: 109600, sl: 112800, tp: 104900, opened: "2026-05-05", closed: "2026-05-06", resultPct: -2.9, status: "closed" },
  { id: "SG-2605-03", pair: "XRP",  dir: "LONG",  entry: 2.58,   sl: 2.47,   tp: 2.84,   opened: "2026-05-08", closed: "2026-05-16", resultPct: 10.1, status: "closed" },
  { id: "SG-2605-04", pair: "HYPE", dir: "SHORT", entry: 47.8,   sl: 50.2,   tp: 43.6,   opened: "2026-05-12", closed: "2026-05-19", resultPct: 8.8,  status: "closed" },
  { id: "SG-2605-05", pair: "ETH",  dir: "LONG",  entry: 5510,   sl: 5330,   tp: 5890,   opened: "2026-05-15", closed: "2026-05-22", resultPct: 5.6,  status: "closed" },
  { id: "SG-2605-06", pair: "BTC",  dir: "LONG",  entry: 106200, sl: 103700, tp: 111900, opened: "2026-05-20", closed: "2026-05-21", resultPct: -2.4, status: "closed" },
  { id: "SG-2605-07", pair: "SOL",  dir: "LONG",  entry: 218,    sl: 209,    tp: 239,    opened: "2026-05-23", closed: "2026-05-31", resultPct: 9.6,  status: "closed" },
  { id: "SG-2606-01", pair: "XRP",  dir: "SHORT", entry: 2.92,   sl: 3.04,   tp: 2.71,   opened: "2026-06-01", closed: "2026-06-06", resultPct: 7.2,  status: "closed" },
  { id: "SG-2606-02", pair: "BTC",  dir: "LONG",  entry: 108900, sl: 106300, tp: 114500, opened: "2026-06-03", closed: "2026-06-10", resultPct: 5.1,  status: "closed" },
  { id: "SG-2606-03", pair: "HYPE", dir: "LONG",  entry: 44.1,   sl: 41.4,   tp: 49.8,   opened: "2026-06-05", closed: "2026-06-12", resultPct: 9.7,  status: "closed" },
  { id: "SG-2606-04", pair: "ETH",  dir: "SHORT", entry: 5720,   sl: 5890,   tp: 5410,   opened: "2026-06-09", closed: "2026-06-10", resultPct: -3.0, status: "closed" },
  { id: "SG-2606-05", pair: "SOL",  dir: "LONG",  entry: 226,    sl: 217,    tp: 247,    opened: "2026-06-13", closed: "2026-06-15", resultPct: -4.0, status: "closed" },
  { id: "SG-2606-06", pair: "BTC",  dir: "SHORT", entry: 114200, sl: 117400, tp: 108800, opened: "2026-06-16", closed: "2026-06-22", resultPct: 4.7,  status: "closed" },
  { id: "SG-2606-07", pair: "XRP",  dir: "LONG",  entry: 2.79,   sl: 2.68,   tp: 3.05,   opened: "2026-06-19", closed: "2026-06-27", resultPct: 9.3,  status: "closed" },
  { id: "SG-2606-08", pair: "ETH",  dir: "LONG",  entry: 5580,   sl: 5400,   tp: 5950,   opened: "2026-06-23", closed: "2026-06-30", resultPct: 6.6,  status: "closed" },
  { id: "SG-2607-01", pair: "HYPE", dir: "SHORT", entry: 51.3,   sl: 53.8,   tp: 46.9,   opened: "2026-06-28", closed: "2026-07-03", resultPct: 8.6,  status: "closed" },
  { id: "SG-2607-02", pair: "BTC",  dir: "LONG",  entry: 111700, sl: 109200, tp: 117300, opened: "2026-07-01", closed: "2026-07-02", resultPct: -2.2, status: "closed" },

  { id: "SG-2607-03", pair: "BTC",  dir: "LONG",  entry: 112400, sl: 109800, tp: 116900, opened: "2026-07-03", closed: null, resultPct: null, status: "active" },
  { id: "SG-2607-04", pair: "ETH",  dir: "LONG",  entry: 5640,   sl: 5460,   tp: 6010,   opened: "2026-07-03", closed: null, resultPct: null, status: "active" },
  { id: "SG-2607-05", pair: "SOL",  dir: "SHORT", entry: 243,    sl: 252,    tp: 224,    opened: "2026-07-04", closed: null, resultPct: null, status: "active" },
  { id: "SG-2607-06", pair: "XRP",  dir: "LONG",  entry: 2.86,   sl: 2.74,   tp: 3.12,   opened: "2026-07-04", closed: null, resultPct: null, status: "active" },
  { id: "SG-2607-07", pair: "HYPE", dir: "LONG",  entry: 48.6,   sl: 45.9,   tp: 54.2,   opened: "2026-07-05", closed: null, resultPct: null, status: "active" }
];

/* ---------- admin-created signals (stored in localStorage) ---------- */
var CustomSignals = {
  key: "sgs_custom_signals",

  list: function () {
    try {
      return JSON.parse(localStorage.getItem(this.key) || "[]");
    } catch (e) { return []; }
  },

  save: function (arr) {
    localStorage.setItem(this.key, JSON.stringify(arr));
    refreshSignals();
  },

  nextId: function () {
    var d = new Date();
    var ym = String(d.getFullYear()).slice(2) + ("0" + (d.getMonth() + 1)).slice(-2);
    var n = this.list().length + 1;
    return "SG-" + ym + "-C" + ("0" + n).slice(-2);
  },

  add: function (sig) {
    var arr = this.list();
    sig.id = this.nextId();
    sig.status = "active";
    sig.closed = null;
    sig.resultPct = null;
    sig.custom = true;
    arr.push(sig);
    this.save(arr);
    return sig;
  },

  close: function (id, resultPct) {
    var arr = this.list();
    for (var i = 0; i < arr.length; i++) {
      if (arr[i].id === id) {
        arr[i].status = "closed";
        arr[i].closed = new Date().toISOString().slice(0, 10);
        arr[i].resultPct = resultPct;
        break;
      }
    }
    this.save(arr);
  },

  remove: function (id) {
    this.save(this.list().filter(function (s) { return s.id !== id; }));
  }
};

/* Archive signals removed by the admin (base signals cannot be edited, only hidden). */
var HiddenSignals = {
  key: "sgs_hidden_signals",

  list: function () {
    try {
      return JSON.parse(localStorage.getItem(this.key) || "[]");
    } catch (e) { return []; }
  },

  add: function (id) {
    var arr = this.list();
    if (arr.indexOf(id) < 0) arr.push(id);
    localStorage.setItem(this.key, JSON.stringify(arr));
    refreshSignals();
  }
};

var SIGNALS = [];

function refreshSignals() {
  var hidden = HiddenSignals.list();
  SIGNALS = BASE_SIGNALS.concat(CustomSignals.list()).filter(function (s) {
    return hidden.indexOf(s.id) < 0;
  });
}
refreshSignals();

function getSignal(id) {
  for (var i = 0; i < SIGNALS.length; i++) {
    if (SIGNALS[i].id === id) return SIGNALS[i];
  }
  return null;
}

/* ---------- formatting ---------- */
var Fmt = {
  price: function (v) {
    if (v >= 1000) return v.toLocaleString("en-US", { maximumFractionDigits: 0 });
    if (v >= 100) return v.toLocaleString("en-US", { maximumFractionDigits: 1 });
    return v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  },
  pct: function (v, signed) {
    var s = (signed && v > 0 ? "+" : "") + v.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    return s + "%";
  },
  usd: function (v, signed) {
    var abs = "$" + Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 0 });
    if (v < 0) return "-" + abs;
    return (signed && v > 0 ? "+" : "") + abs;
  },
  money: function (v) {
    return "$" + v.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  },
  date: function (iso) {
    if (!iso) return "—";
    var d = new Date(iso + "T12:00:00");
    return d.toLocaleDateString("en-US", { day: "2-digit", month: "short", year: "numeric" });
  },
  monthLabel: function (ym) {
    var names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var parts = ym.split("-");
    return names[parseInt(parts[1], 10) - 1] + " '" + parts[0].slice(2);
  }
};

/* ---------- user's copied trades ---------- */
var Copied = {
  key: function (email) { return "sgs_copied_" + email; },

  list: function (email) {
    try {
      return JSON.parse(localStorage.getItem(this.key(email)) || "[]");
    } catch (e) { return []; }
  },

  save: function (email, arr) {
    localStorage.setItem(this.key(email), JSON.stringify(arr));
  },

  has: function (email, signalId) {
    return this.list(email).some(function (c) { return c.signalId === signalId; });
  },

  toggle: function (email, signalId) {
    var arr = this.list(email);
    var idx = -1;
    for (var i = 0; i < arr.length; i++) {
      if (arr[i].signalId === signalId) { idx = i; break; }
    }
    if (idx >= 0) {
      arr.splice(idx, 1);
    } else {
      arr.push({ signalId: signalId, copiedAt: new Date().toISOString().slice(0, 10) });
    }
    this.save(email, arr);
    return idx < 0; // true = dodano
  }
};

/* ---------- affiliate program ---------- */
var PLAN_PRICES = {
  "Monthly Plan": 99,
  "Quarterly Plan": 249,
  "Annual Plan": 890
};
var AFFILIATE_COMMISSION = 40; // flat $40 for every purchase made with a code

var Referrals = {
  key: "sgs_referrals",

  list: function () {
    try {
      return JSON.parse(localStorage.getItem(this.key) || "[]");
    } catch (e) { return []; }
  },

  save: function (arr) {
    localStorage.setItem(this.key, JSON.stringify(arr));
  },

  /* r: { code, email (masked), plan, amount, commission, date } */
  add: function (r) {
    var arr = this.list();
    arr.push(r);
    this.save(arr);
  },

  forCode: function (code) {
    return this.list()
      .filter(function (r) { return r.code === code; })
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  }
};

function maskEmail(email) {
  var parts = email.split("@");
  return parts[0].slice(0, 1) + "***@" + parts[1];
}

/* Referral codes — each belongs to an affiliate partner and can carry a client discount. */
var AffCodes = {
  key: "sgs_aff_codes",

  list: function () {
    try {
      return JSON.parse(localStorage.getItem(this.key) || "[]");
    } catch (e) { return []; }
  },

  save: function (arr) {
    localStorage.setItem(this.key, JSON.stringify(arr));
  },

  find: function (code) {
    var c = (code || "").trim().toUpperCase();
    return this.list().find(function (x) { return x.code === c; }) || null;
  },

  forOwner: function (email) {
    return this.list().filter(function (x) { return x.ownerEmail === email; });
  },

  /* c: { code, ownerEmail, discountPct } */
  add: function (c) {
    var arr = this.list();
    c.code = c.code.trim().toUpperCase();
    arr.push(c);
    this.save(arr);
    return c;
  },

  remove: function (code) {
    this.save(this.list().filter(function (x) { return x.code !== code; }));
  }
};

/* ---------- billing helpers (estimates for the static demo) ---------- */
function monthsSince(iso) {
  var d = new Date(iso + "T12:00:00");
  var now = new Date();
  var m = (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth());
  if (now.getDate() < d.getDate()) m -= 1;
  return Math.max(0, m);
}

function tenureLabel(iso) {
  var m = monthsSince(iso);
  if (m < 1) return "< 1 mo";
  if (m < 12) return m + " mo";
  return Math.floor(m / 12) + " y " + (m % 12 ? (m % 12) + " mo" : "");
}

/* Total a client has paid so far, based on their plan billing cycle. */
function estimatedPaid(u) {
  var periods = monthsSince(u.createdAt) + 1;
  if (u.plan === "Quarterly Plan") return Math.ceil(periods / 3) * PLAN_PRICES["Quarterly Plan"];
  if (u.plan === "Annual Plan") return Math.ceil(periods / 12) * PLAN_PRICES["Annual Plan"];
  return periods * PLAN_PRICES["Monthly Plan"];
}

/* Monthly-equivalent revenue of a plan (for MRR estimates). */
var PLAN_MONTHLY_EQ = {
  "Monthly Plan": 99,
  "Quarterly Plan": 249 / 3,
  "Annual Plan": 890 / 12
};

/* ---------- portfolio statistics ---------- */
var Stats = {
  /* settings: { capital: USD, positionPct: % of capital per trade }
     range (optional): { from: "YYYY-MM-DD"|null, to: "YYYY-MM-DD"|null } — filters by close date */
  compute: function (email, settings, range) {
    var capital = (settings && settings.capital) || 10000;
    var posPct = (settings && settings.positionPct) || 20;

    var copied = Copied.list(email)
      .map(function (c) { return { copy: c, sig: getSignal(c.signalId) }; })
      .filter(function (x) { return !!x.sig; });

    var closed = copied
      .filter(function (x) { return x.sig.status === "closed"; })
      .filter(function (x) {
        if (range && range.from && x.sig.closed < range.from) return false;
        if (range && range.to && x.sig.closed > range.to) return false;
        return true;
      })
      .sort(function (a, b) { return a.sig.closed < b.sig.closed ? -1 : 1; });

    var open = copied.filter(function (x) { return x.sig.status === "active"; });

    var equity = capital;
    var peak = capital;
    var maxDD = 0;
    var curve = [{ date: closed.length ? closed[0].sig.opened : "2026-07-05", value: capital }];
    var wins = 0, losses = 0, sumWin = 0, sumLoss = 0;
    var monthly = {};
    var rows = [];

    closed.forEach(function (x) {
      var stake = equity * (posPct / 100);
      var pnl = stake * (x.sig.resultPct / 100);
      equity += pnl;
      if (equity > peak) peak = equity;
      var dd = (peak - equity) / peak * 100;
      if (dd > maxDD) maxDD = dd;
      curve.push({ date: x.sig.closed, value: equity });

      if (x.sig.resultPct >= 0) { wins++; sumWin += x.sig.resultPct; }
      else { losses++; sumLoss += Math.abs(x.sig.resultPct); }

      var ym = x.sig.closed.slice(0, 7);
      if (!monthly[ym]) monthly[ym] = 0;
      monthly[ym] += pnl;

      rows.push({ sig: x.sig, copy: x.copy, pnl: pnl, equityAfter: equity });
    });

    var monthlyArr = Object.keys(monthly).sort().map(function (ym) {
      return { label: Fmt.monthLabel(ym), value: monthly[ym] };
    });

    var totalPnl = equity - capital;
    return {
      capital: capital,
      positionPct: posPct,
      equity: equity,
      totalPnl: totalPnl,
      totalPct: capital > 0 ? totalPnl / capital * 100 : 0,
      maxDD: maxDD,
      curve: curve,
      trades: closed.length,
      openCount: open.length,
      open: open,
      wins: wins,
      losses: losses,
      winRate: closed.length ? wins / closed.length * 100 : 0,
      avgWin: wins ? sumWin / wins : 0,
      avgLoss: losses ? sumLoss / losses : 0,
      profitFactor: sumLoss > 0 ? (sumWin / sumLoss) : (sumWin > 0 ? Infinity : 0),
      monthly: monthlyArr,
      rows: rows
    };
  }
};
