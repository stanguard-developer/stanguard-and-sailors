/* ============================================================
   Stanguard & Sailors — client dashboard logic
   Page selected via <body data-page="...">
   ============================================================ */

document.addEventListener("DOMContentLoaded", function () {

  var user = Auth.require("../login.html");
  if (!user) return;

  var page = document.body.getAttribute("data-page");

  /* ---------- shared elements ---------- */
  function initials(name) {
    return name.split(/\s+/).map(function (w) { return w[0]; }).slice(0, 2).join("").toUpperCase();
  }
  document.querySelectorAll("[data-user-name]").forEach(function (e) { e.textContent = user.name; });
  document.querySelectorAll("[data-user-plan]").forEach(function (e) { e.textContent = user.plan; });
  document.querySelectorAll("[data-user-avatar]").forEach(function (e) { e.textContent = initials(user.name); });

  document.querySelectorAll("[data-logout]").forEach(function (e) {
    e.addEventListener("click", function (ev) {
      ev.preventDefault();
      Auth.logout();
      window.location.href = "../index.html";
    });
  });

  function stats() { return Stats.compute(user.email, user.settings); }

  function pairChip(pair) {
    return "<span class='pair-chip'><span class='dot'>" + pair + "</span>" + (PAIR_NAMES[pair] || pair) + "</span>";
  }

  function dirTag(dir) {
    return "<span class='tag " + (dir === "LONG" ? "tag-long" : "tag-short") + "'>" + dir + "</span>";
  }

  function pnlCell(v, isPct) {
    var cls = v >= 0 ? "pnl-pos" : "pnl-neg";
    var txt = isPct ? Fmt.pct(v, true) : Fmt.usd(v, true);
    return "<span class='" + cls + "'>" + txt + "</span>";
  }

  function signalCardHtml(sig, copied) {
    var isClosed = sig.status === "closed";
    var btn = copied
      ? "<button class='btn-copy copied' data-copy='" + sig.id + "'>✓ Copied</button>"
      : "<button class='btn-copy' data-copy='" + sig.id + "'>Copy</button>";
    return (
      "<div class='signal-card'>" +
        "<div class='sc-head'><span class='sc-pair'>" + sig.pair + "/USDT</span>" + dirTag(sig.dir) + "</div>" +
        "<div class='sc-date'>Signal " + sig.id + " • opened " + Fmt.date(sig.opened) +
          (isClosed ? " • closed " + Fmt.date(sig.closed) : "") + "</div>" +
        "<div class='sc-grid'>" +
          "<div><div class='lbl'>Entry</div><div class='val'>" + Fmt.price(sig.entry) + "</div></div>" +
          "<div><div class='lbl'>Take profit</div><div class='val'>" + Fmt.price(sig.tp) + "</div></div>" +
          "<div><div class='lbl'>Stop loss</div><div class='val'>" + Fmt.price(sig.sl) + "</div></div>" +
          "<div><div class='lbl'>" + (isClosed ? "Result" : "Status") + "</div><div class='val'>" +
            (isClosed ? pnlCell(sig.resultPct, true) : "<span class='tag tag-active'>Active</span>") +
          "</div></div>" +
        "</div>" + btn +
      "</div>"
    );
  }

  function showConfirm(message, onConfirm) {
    var overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.innerHTML =
      "<div class='modal-box'>" +
        "<p>" + message + "</p>" +
        "<div class='modal-actions'>" +
          "<button class='btn btn-primary' data-mc>Confirm</button>" +
          "<button class='btn btn-outline' data-mx>Cancel</button>" +
        "</div>" +
      "</div>";
    document.body.appendChild(overlay);
    overlay.querySelector("[data-mc]").addEventListener("click", function () { overlay.remove(); onConfirm(); });
    overlay.querySelector("[data-mx]").addEventListener("click", function () { overlay.remove(); });
    overlay.addEventListener("click", function (e) { if (e.target === overlay) overlay.remove(); });
  }

  function bindCopyButtons(scope, rerender) {
    (scope || document).querySelectorAll("[data-copy]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-copy");
        var sig = getSignal(id);
        // un-copying an already closed trade removes it from history — ask first
        if (sig && sig.status === "closed" && Copied.has(user.email, id)) {
          showConfirm("Are you sure you want to delete this trade from history?", function () {
            Copied.toggle(user.email, id);
            rerender();
          });
          return;
        }
        Copied.toggle(user.email, id);
        rerender();
      });
    });
  }

  function requireAdmin() {
    if (user.role !== "admin") {
      window.location.href = Auth.homeFor(user);
      return false;
    }
    return true;
  }

  /* ============================================================
     DASHBOARD (overview)
     ============================================================ */
  if (page === "dashboard") {
    function render() {
      var st = stats();

      document.getElementById("kpi-equity").textContent = Fmt.usd(Math.round(st.equity));
      var pnlEl = document.getElementById("kpi-pnl");
      pnlEl.textContent = Fmt.pct(st.totalPct, true);
      pnlEl.className = "kpi-value " + (st.totalPnl >= 0 ? "pos" : "neg");
      document.getElementById("kpi-pnl-sub").textContent = Fmt.usd(Math.round(st.totalPnl), true) + " since start";
      document.getElementById("kpi-dd").textContent = "−" + Fmt.pct(st.maxDD);
      document.getElementById("kpi-trades").textContent = st.trades;
      document.getElementById("kpi-trades-sub").textContent = st.openCount + " open positions";

      Charts.line(document.getElementById("equity-chart"), st.curve);

      // active signals (preview)
      var active = SIGNALS.filter(function (s) { return s.status === "active"; }).slice(0, 3);
      var wrap = document.getElementById("active-signals");
      wrap.innerHTML = active.map(function (s) {
        return signalCardHtml(s, Copied.has(user.email, s.id));
      }).join("");
      bindCopyButtons(wrap, render);

      // recent trades
      var rows = st.rows.slice(-5).reverse();
      var tbody = document.getElementById("recent-body");
      if (rows.length) {
        tbody.innerHTML = rows.map(function (r) {
          return "<tr><td>" + pairChip(r.sig.pair) + "</td><td>" + dirTag(r.sig.dir) + "</td>" +
            "<td>" + Fmt.date(r.sig.closed) + "</td>" +
            "<td class='num'>" + pnlCell(r.sig.resultPct, true) + "</td>" +
            "<td class='num'>" + pnlCell(r.pnl) + "</td></tr>";
        }).join("");
      } else {
        tbody.innerHTML = "<tr><td colspan='5'><div class='empty-state'><h3>No trades yet</h3><p>Copy your first signal and mark it in the dashboard.</p></div></td></tr>";
      }
    }
    render();
  }

  /* ============================================================
     SIGNALS
     ============================================================ */
  if (page === "signals") {
    var activePair = "ALL";

    document.querySelectorAll(".filter-chips .chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        document.querySelectorAll(".filter-chips .chip").forEach(function (c) { c.classList.remove("on"); });
        chip.classList.add("on");
        activePair = chip.getAttribute("data-pair");
        render();
      });
    });

    function render() {
      var match = function (s) { return activePair === "ALL" || s.pair === activePair; };

      var act = SIGNALS.filter(function (s) { return s.status === "active" && match(s); });
      var actWrap = document.getElementById("signals-active");
      actWrap.innerHTML = act.length
        ? act.map(function (s) { return signalCardHtml(s, Copied.has(user.email, s.id)); }).join("")
        : "<div class='empty-state'><h3>No active signals</h3><p>There are currently no open signals for the selected pair.</p></div>";

      var closed = SIGNALS
        .filter(function (s) { return s.status === "closed" && match(s); })
        .sort(function (a, b) { return a.closed < b.closed ? 1 : -1; })
        .slice(0, 9);
      var closedWrap = document.getElementById("signals-closed");
      closedWrap.innerHTML = closed.map(function (s) {
        return signalCardHtml(s, Copied.has(user.email, s.id));
      }).join("");

      bindCopyButtons(document, render);
    }
    render();
  }

  /* ============================================================
     TRADE HISTORY
     ============================================================ */
  if (page === "history") {
    var fPair = "ALL";

    document.querySelectorAll(".filter-chips .chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        document.querySelectorAll(".filter-chips .chip").forEach(function (c) { c.classList.remove("on"); });
        chip.classList.add("on");
        fPair = chip.getAttribute("data-pair");
        render();
      });
    });

    function render() {
      var st = stats();
      var rows = st.rows.slice().reverse().filter(function (r) {
        return fPair === "ALL" || r.sig.pair === fPair;
      });

      var tbody = document.getElementById("history-body");
      if (rows.length) {
        tbody.innerHTML = rows.map(function (r) {
          return "<tr>" +
            "<td>" + r.sig.id + "</td>" +
            "<td>" + pairChip(r.sig.pair) + "</td>" +
            "<td>" + dirTag(r.sig.dir) + "</td>" +
            "<td class='num'>" + Fmt.price(r.sig.entry) + "</td>" +
            "<td class='num'>" + Fmt.price(r.sig.sl) + "</td>" +
            "<td class='num'>" + Fmt.price(r.sig.tp) + "</td>" +
            "<td>" + Fmt.date(r.sig.opened) + "</td>" +
            "<td>" + Fmt.date(r.sig.closed) + "</td>" +
            "<td class='num'>" + pnlCell(r.sig.resultPct, true) + "</td>" +
            "<td class='num'>" + pnlCell(r.pnl) + "</td>" +
            "<td class='num'>$" + Math.round(r.equityAfter).toLocaleString("en-US") + "</td>" +
          "</tr>";
        }).join("");
      } else {
        tbody.innerHTML = "<tr><td colspan='11'><div class='empty-state'><div class='es-icon'>📄</div><h3>No history yet</h3><p>You haven't marked any copied trades" + (fPair !== "ALL" ? " for this pair" : "") + ".</p></div></td></tr>";
      }

      // open positions
      var openWrap = document.getElementById("open-positions");
      var open = st.open.filter(function (x) { return fPair === "ALL" || x.sig.pair === fPair; });
      openWrap.innerHTML = open.length
        ? open.map(function (x) { return signalCardHtml(x.sig, true); }).join("")
        : "<div class='empty-state'><h3>No open positions</h3><p>Copied signals that are not closed yet will appear here.</p></div>";
      bindCopyButtons(openWrap, render);

      document.getElementById("hist-count").textContent = rows.length + " trades";
    }
    render();
  }

  /* ============================================================
     STATISTICS (client)
     ============================================================ */
  if (page === "statistics") {
    var range = null; // null = all time; otherwise { from, to } as "YYYY-MM-DD"

    var isoDay = function (d) { return d.toISOString().slice(0, 10); };

    var rangeDays = function (days) {
      var to = new Date();
      var from = new Date(Date.now() - days * 24 * 3600 * 1000);
      return { from: isoDay(from), to: isoDay(to) };
    };

    var set = function (id, val, cls) {
      var e = document.getElementById(id);
      if (!e) return;
      e.textContent = val;
      if (cls) e.className = "kpi-value " + cls;
    };

    function renderStats() {
      var st = Stats.compute(user.email, user.settings, range);

      set("st-return", Fmt.pct(st.totalPct, true), st.totalPct >= 0 ? "pos" : "neg");
      set("st-pnl", Fmt.usd(Math.round(st.totalPnl), true), st.totalPnl >= 0 ? "pos" : "neg");
      set("st-dd", "−" + Fmt.pct(st.maxDD), "neg");
      set("st-winrate", Fmt.pct(st.winRate), "pos");
      set("st-trades", st.trades);
      set("st-wins", st.wins, "pos");
      set("st-losses", st.losses, "neg");
      set("st-avgwin", Fmt.pct(st.avgWin, true), "pos");
      set("st-avgloss", "−" + Fmt.pct(st.avgLoss), "neg");
      set("st-pf", st.profitFactor === Infinity ? "∞" : st.profitFactor.toFixed(2), "accent");

      Charts.line(document.getElementById("stats-equity"), st.curve);
      Charts.bars(document.getElementById("stats-monthly"), st.monthly);
      Charts.donut(document.getElementById("stats-donut"), st.wins, st.losses);

      // per-pair statistics
      var perPair = {};
      st.rows.forEach(function (r) {
        var p = r.sig.pair;
        if (!perPair[p]) perPair[p] = { n: 0, wins: 0, pnl: 0 };
        perPair[p].n++;
        if (r.sig.resultPct >= 0) perPair[p].wins++;
        perPair[p].pnl += r.pnl;
      });
      var tbody = document.getElementById("pair-stats-body");
      var keys = PAIRS.filter(function (p) { return perPair[p]; });
      tbody.innerHTML = keys.length
        ? keys.map(function (p) {
            var d = perPair[p];
            return "<tr><td>" + pairChip(p) + "</td>" +
              "<td class='num'>" + d.n + "</td>" +
              "<td class='num'>" + Math.round(d.wins / d.n * 100) + "%</td>" +
              "<td class='num'>" + pnlCell(d.pnl) + "</td></tr>";
          }).join("")
        : "<tr><td colspan='4'><div class='empty-state'><h3>No trades in this period</h3></div></td></tr>";

      // period summary next to the heading
      var label = range
        ? (range.from ? Fmt.date(range.from) : "…") + " – " + (range.to ? Fmt.date(range.to) : "today")
        : "All time";
      document.getElementById("range-label").textContent = label + " • " + st.trades + " closed trades";
    }

    // preset chips: all / week / month / year
    document.querySelectorAll("#range-chips .chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        document.querySelectorAll("#range-chips .chip").forEach(function (c) { c.classList.remove("on"); });
        chip.classList.add("on");
        var r = chip.getAttribute("data-range");
        if (r === "week") range = rangeDays(7);
        else if (r === "month") range = rangeDays(30);
        else if (r === "year") range = rangeDays(365);
        else range = null;
        document.getElementById("range-from").value = range ? range.from : "";
        document.getElementById("range-to").value = range ? range.to : "";
        renderStats();
      });
    });

    // custom calendar range
    document.getElementById("range-apply").addEventListener("click", function () {
      var f = document.getElementById("range-from").value;
      var t = document.getElementById("range-to").value;
      range = (f || t) ? { from: f || null, to: t || null } : null;
      document.querySelectorAll("#range-chips .chip").forEach(function (c) { c.classList.remove("on"); });
      if (!range) document.querySelector("#range-chips .chip[data-range='all']").classList.add("on");
      renderStats();
    });

    renderStats();
  }

  /* ============================================================
     SETTINGS
     ============================================================ */
  if (page === "settings") {
    var s = user.settings || {};

    // profile
    document.getElementById("set-name").value = user.name;
    document.getElementById("set-email").value = user.email;
    document.getElementById("profile-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var name = document.getElementById("set-name").value.trim();
      if (name.length < 2) return;
      user = Auth.update(user.email, { name: name });
      document.querySelectorAll("[data-user-name]").forEach(function (e) { e.textContent = user.name; });
      document.querySelectorAll("[data-user-avatar]").forEach(function (e) { e.textContent = initials(user.name); });
      var ok = document.querySelector("#profile-form .form-ok");
      ok.textContent = "Profile changes saved.";
      ok.classList.add("show");
    });

    // portfolio parameters
    document.getElementById("set-capital").value = s.capital || 10000;
    document.getElementById("set-pospct").value = s.positionPct || 20;
    document.getElementById("portfolio-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var capital = parseFloat(document.getElementById("set-capital").value);
      var posPct = parseFloat(document.getElementById("set-pospct").value);
      var err = document.querySelector("#portfolio-form .form-error");
      var ok = document.querySelector("#portfolio-form .form-ok");
      err.classList.remove("show"); ok.classList.remove("show");
      if (!(capital > 0) || !(posPct > 0) || posPct > 100) {
        err.textContent = "Capital must be positive and position size between 1-100%.";
        err.classList.add("show");
        return;
      }
      user = Auth.update(user.email, { settings: { capital: capital, positionPct: posPct } });
      ok.textContent = "Portfolio parameters saved. Your statistics will be recalculated.";
      ok.classList.add("show");
    });

    // change password
    document.getElementById("password-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var err = document.querySelector("#password-form .form-error");
      var ok = document.querySelector("#password-form .form-ok");
      err.classList.remove("show"); ok.classList.remove("show");
      var oldP = document.getElementById("set-oldpass").value;
      var newP = document.getElementById("set-newpass").value;
      var newP2 = document.getElementById("set-newpass2").value;
      if (oldP !== user.pass) { err.textContent = "Your current password is incorrect."; err.classList.add("show"); return; }
      if (newP.length < 8) { err.textContent = "New password must be at least 8 characters long."; err.classList.add("show"); return; }
      if (newP !== newP2) { err.textContent = "New passwords do not match."; err.classList.add("show"); return; }
      user = Auth.update(user.email, { pass: newP });
      ok.textContent = "Your password has been changed.";
      ok.classList.add("show");
      ev.target.reset();
    });

    // notifications
    var notif = [
      ["notif-email", "notifyEmail"],
      ["notif-telegram", "notifyTelegram"],
      ["notif-report", "notifyReport"]
    ];
    notif.forEach(function (pair) {
      var input = document.getElementById(pair[0]);
      input.checked = !!s[pair[1]];
      input.addEventListener("change", function () {
        var patch = {};
        patch[pair[1]] = input.checked;
        user = Auth.update(user.email, { settings: patch });
      });
    });

    // clear trade history
    document.getElementById("clear-history").addEventListener("click", function () {
      if (confirm("Are you sure you want to delete your entire copied-trade history? This cannot be undone.")) {
        Copied.save(user.email, []);
        alert("Your history has been cleared.");
      }
    });

    // delete account
    document.getElementById("delete-account").addEventListener("click", function () {
      if (confirm("Are you sure you want to permanently delete your account and all history? This cannot be undone.")) {
        Auth.remove(user.email);
        window.location.href = "../index.html";
      }
    });
  }

  /* ============================================================
     ADMIN — SIGNALS
     ============================================================ */
  if (page === "admin") {
    if (!requireAdmin()) return;

    function renderAdmin() {
      var active = SIGNALS.filter(function (s) { return s.status === "active"; })
        .sort(function (a, b) { return a.opened < b.opened ? 1 : -1; });
      var closed = SIGNALS.filter(function (s) { return s.status === "closed"; })
        .sort(function (a, b) { return a.closed < b.closed ? 1 : -1; });
      var wins = closed.filter(function (s) { return s.resultPct >= 0; }).length;
      var thisMonth = new Date().toISOString().slice(0, 7);
      var publishedThisMonth = SIGNALS.filter(function (s) { return s.opened.slice(0, 7) === thisMonth; }).length;

      document.getElementById("ad-active").textContent = active.length;
      document.getElementById("ad-closed").textContent = closed.length;
      document.getElementById("ad-winrate").textContent = closed.length ? Math.round(wins / closed.length * 100) + "%" : "—";
      document.getElementById("ad-month").textContent = publishedThisMonth;
      document.getElementById("ad-active-count").textContent = active.length + " signals";
      document.getElementById("ad-closed-count").textContent = closed.length + " signals";

      // active signals table
      document.getElementById("active-signals-body").innerHTML = active.length
        ? active.map(function (s) {
            var actions = (s.custom ? "<button class='btn-mini' data-close='" + s.id + "'>Close</button> " : "") +
              "<button class='btn-mini danger' data-del='" + s.id + "'>Delete</button>";
            return "<tr>" +
              "<td>" + s.id + "</td>" +
              "<td>" + pairChip(s.pair) + "</td>" +
              "<td>" + dirTag(s.dir) + "</td>" +
              "<td class='num'>" + Fmt.price(s.entry) + "</td>" +
              "<td class='num'>" + Fmt.price(s.sl) + "</td>" +
              "<td class='num'>" + Fmt.price(s.tp) + "</td>" +
              "<td>" + Fmt.date(s.opened) + "</td>" +
              "<td>" + actions + "</td>" +
            "</tr>";
          }).join("")
        : "<tr><td colspan='8'><div class='empty-state'><h3>No active signals</h3></div></td></tr>";

      // closed signals table
      document.getElementById("closed-signals-body").innerHTML = closed.length
        ? closed.map(function (s) {
            var actions = "<button class='btn-mini danger' data-del='" + s.id + "'>Delete</button>";
            return "<tr>" +
              "<td>" + s.id + "</td>" +
              "<td>" + pairChip(s.pair) + "</td>" +
              "<td>" + dirTag(s.dir) + "</td>" +
              "<td class='num'>" + Fmt.price(s.entry) + "</td>" +
              "<td class='num'>" + Fmt.price(s.sl) + "</td>" +
              "<td class='num'>" + Fmt.price(s.tp) + "</td>" +
              "<td>" + Fmt.date(s.opened) + "</td>" +
              "<td>" + Fmt.date(s.closed) + "</td>" +
              "<td class='num'>" + pnlCell(s.resultPct, true) + "</td>" +
              "<td>" + actions + "</td>" +
            "</tr>";
          }).join("")
        : "<tr><td colspan='10'><div class='empty-state'><h3>No closed signals</h3></div></td></tr>";

      // close a signal with its result
      document.querySelectorAll("[data-close]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var val = prompt("Result of signal " + btn.getAttribute("data-close") + " in % (e.g. 5.2 or -2.8):");
          if (val === null) return;
          var pct = parseFloat(String(val).replace(",", "."));
          if (!isFinite(pct)) { alert("Please enter a valid number, e.g. 5.2 or -2.8."); return; }
          CustomSignals.close(btn.getAttribute("data-close"), pct);
          renderAdmin();
        });
      });

      // delete a signal (custom signals are removed, archive signals are hidden)
      document.querySelectorAll("[data-del]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var id = btn.getAttribute("data-del");
          showConfirm("Delete signal " + id + "? It will disappear from all client dashboards.", function () {
            var isCustom = CustomSignals.list().some(function (c) { return c.id === id; });
            if (isCustom) CustomSignals.remove(id);
            else HiddenSignals.add(id);
            renderAdmin();
          });
        });
      });
    }

    // publish a new signal
    document.getElementById("new-signal-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var err = document.querySelector("#new-signal-form .form-error");
      var ok = document.querySelector("#new-signal-form .form-ok");
      err.classList.remove("show"); ok.classList.remove("show");

      var pair = document.getElementById("ns-pair").value;
      var dir = document.getElementById("ns-dir").value;
      var entry = parseFloat(document.getElementById("ns-entry").value);
      var sl = parseFloat(document.getElementById("ns-sl").value);
      var tp = parseFloat(document.getElementById("ns-tp").value);

      if (!(entry > 0) || !(sl > 0) || !(tp > 0)) {
        err.textContent = "Entry, stop loss and take profit must be positive numbers.";
        err.classList.add("show");
        return;
      }
      if (dir === "LONG" && !(sl < entry && entry < tp)) {
        err.textContent = "For a LONG signal: stop loss < entry < take profit.";
        err.classList.add("show");
        return;
      }
      if (dir === "SHORT" && !(tp < entry && entry < sl)) {
        err.textContent = "For a SHORT signal: take profit < entry < stop loss.";
        err.classList.add("show");
        return;
      }

      var sig = CustomSignals.add({
        pair: pair,
        dir: dir,
        entry: entry,
        sl: sl,
        tp: tp,
        opened: new Date().toISOString().slice(0, 10)
      });

      ok.textContent = "Signal " + sig.id + " (" + pair + "/USDT " + dir + ") has been published.";
      ok.classList.add("show");
      document.getElementById("ns-entry").value = "";
      document.getElementById("ns-sl").value = "";
      document.getElementById("ns-tp").value = "";
      renderAdmin();
    });

    renderAdmin();
  }

  /* ============================================================
     ADMIN — CLIENTS
     ============================================================ */
  if (page === "admin-clients") {
    if (!requireAdmin()) return;

    function renderClients() {
      var clients = Auth.users()
        .filter(function (u) { return !u.role || u.role === "client"; })
        .sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; });

      document.getElementById("cl-count").textContent =
        clients.length + " clients • " + clients.filter(function (u) { return u.blocked; }).length + " blocked";

      document.getElementById("clients-body").innerHTML = clients.length
        ? clients.map(function (u) {
            return "<tr>" +
              "<td><strong>" + u.name + "</strong></td>" +
              "<td>" + u.email + "</td>" +
              "<td>" + u.plan + "</td>" +
              "<td>" + Fmt.date(u.createdAt) + "</td>" +
              "<td>" + tenureLabel(u.createdAt) + "</td>" +
              "<td class='num'>" + Fmt.money(estimatedPaid(u)) + "</td>" +
              "<td>" + (u.blocked ? "<span class='tag tag-short'>Blocked</span>" : "<span class='tag tag-long'>Active</span>") + "</td>" +
              "<td>" +
                "<button class='btn-mini' data-block='" + u.email + "'>" + (u.blocked ? "Unblock" : "Block") + "</button> " +
                "<button class='btn-mini danger' data-remove='" + u.email + "'>Delete</button>" +
              "</td>" +
            "</tr>";
          }).join("")
        : "<tr><td colspan='8'><div class='empty-state'><h3>No clients yet</h3></div></td></tr>";

      document.querySelectorAll("[data-block]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var email = btn.getAttribute("data-block");
          var u = Auth.findUser(email);
          Auth.setBlocked(email, !u.blocked);
          renderClients();
        });
      });

      document.querySelectorAll("[data-remove]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var email = btn.getAttribute("data-remove");
          showConfirm("Delete client " + email + " and all their data? This cannot be undone.", function () {
            Auth.remove(email);
            renderClients();
          });
        });
      });
    }

    document.getElementById("new-client-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var err = document.querySelector("#new-client-form .form-error");
      var ok = document.querySelector("#new-client-form .form-ok");
      err.classList.remove("show"); ok.classList.remove("show");

      var name = document.getElementById("nc-name").value.trim();
      var email = document.getElementById("nc-email").value.trim().toLowerCase();
      var plan = document.getElementById("nc-plan").value;
      var pass = document.getElementById("nc-pass").value;

      if (name.length < 2) { err.textContent = "Please enter the client's full name."; err.classList.add("show"); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = "Please enter a valid email address."; err.classList.add("show"); return; }
      if (Auth.findUser(email)) { err.textContent = "An account with this email already exists."; err.classList.add("show"); return; }
      if (pass.length < 8) { err.textContent = "Password must be at least 8 characters long."; err.classList.add("show"); return; }

      var arr = Auth.users();
      arr.push({
        name: name,
        email: email,
        pass: pass,
        role: "client",
        plan: plan,
        createdAt: new Date().toISOString().slice(0, 10),
        settings: { capital: 10000, positionPct: 20, notifyEmail: true, notifyTelegram: false, notifyReport: true }
      });
      Auth.saveUsers(arr);

      ok.textContent = "Client " + name + " (" + email + ") has been added.";
      ok.classList.add("show");
      ev.target.reset();
      renderClients();
    });

    renderClients();
  }

  /* ============================================================
     ADMIN — AFFILIATES
     ============================================================ */
  if (page === "admin-affiliates") {
    if (!requireAdmin()) return;

    function partnerCodes(email) {
      var codes = AffCodes.forOwner(email);
      return codes;
    }

    function renderAffiliates() {
      var partners = Auth.users()
        .filter(function (u) { return u.role === "affiliate"; })
        .sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; });

      document.getElementById("pa-count").textContent = partners.length + " partners";

      // partners table
      document.getElementById("partners-body").innerHTML = partners.length
        ? partners.map(function (p) {
            var codes = partnerCodes(p.email);
            var refs = Referrals.list().filter(function (r) {
              return codes.some(function (c) { return c.code === r.code; });
            });
            var com = 0;
            refs.forEach(function (r) { com += r.commission; });
            return "<tr>" +
              "<td><strong>" + p.name + "</strong></td>" +
              "<td>" + p.email + "</td>" +
              "<td>" + (codes.length ? codes.map(function (c) { return c.code; }).join(", ") : "<span class='muted small'>none</span>") + "</td>" +
              "<td class='num'>" + refs.length + "</td>" +
              "<td class='num pnl-pos'>" + Fmt.money(Math.round(com * 100) / 100) + "</td>" +
              "<td>" + (p.blocked ? "<span class='tag tag-short'>Blocked</span>" : "<span class='tag tag-long'>Active</span>") + "</td>" +
              "<td>" +
                "<button class='btn-mini' data-pblock='" + p.email + "'>" + (p.blocked ? "Unblock" : "Block") + "</button> " +
                "<button class='btn-mini danger' data-premove='" + p.email + "'>Delete</button>" +
              "</td>" +
            "</tr>";
          }).join("")
        : "<tr><td colspan='7'><div class='empty-state'><h3>No partner accounts yet</h3></div></td></tr>";

      // codes table
      var codes = AffCodes.list();
      document.getElementById("code-count").textContent = codes.length + " codes";
      document.getElementById("codes-body").innerHTML = codes.length
        ? codes.map(function (c) {
            var owner = Auth.findUser(c.ownerEmail);
            var refs = Referrals.forCode(c.code);
            var rev = 0, com = 0;
            refs.forEach(function (r) { rev += r.amount; com += r.commission; });
            return "<tr>" +
              "<td><strong>" + c.code + "</strong></td>" +
              "<td>" + (owner ? owner.name : c.ownerEmail) + "</td>" +
              "<td class='num'>" + (c.discountPct || 0) + "%</td>" +
              "<td class='num'>" + refs.length + "</td>" +
              "<td class='num'>" + Fmt.money(Math.round(rev * 100) / 100) + "</td>" +
              "<td class='num pnl-pos'>" + Fmt.money(Math.round(com * 100) / 100) + "</td>" +
              "<td><button class='btn-mini danger' data-cremove='" + c.code + "'>Delete</button></td>" +
            "</tr>";
          }).join("")
        : "<tr><td colspan='7'><div class='empty-state'><h3>No referral codes yet</h3></div></td></tr>";

      // owner select for the code form
      document.getElementById("ncode-owner").innerHTML = partners.map(function (p) {
        return "<option value='" + p.email + "'>" + p.name + " (" + p.email + ")</option>";
      }).join("");

      // partner actions
      document.querySelectorAll("[data-pblock]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var email = btn.getAttribute("data-pblock");
          var u = Auth.findUser(email);
          Auth.setBlocked(email, !u.blocked);
          renderAffiliates();
        });
      });
      document.querySelectorAll("[data-premove]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var email = btn.getAttribute("data-premove");
          showConfirm("Delete partner " + email + " and all their referral codes? Referral history will be kept.", function () {
            AffCodes.forOwner(email).forEach(function (c) { AffCodes.remove(c.code); });
            Auth.remove(email);
            renderAffiliates();
          });
        });
      });

      // code actions
      document.querySelectorAll("[data-cremove]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var code = btn.getAttribute("data-cremove");
          showConfirm("Delete code " + code + "? New purchases will no longer be able to use it.", function () {
            AffCodes.remove(code);
            renderAffiliates();
          });
        });
      });
    }

    // add partner account
    document.getElementById("new-partner-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var err = document.querySelector("#new-partner-form .form-error");
      var ok = document.querySelector("#new-partner-form .form-ok");
      err.classList.remove("show"); ok.classList.remove("show");

      var name = document.getElementById("np-name").value.trim();
      var email = document.getElementById("np-email").value.trim().toLowerCase();
      var pass = document.getElementById("np-pass").value;
      var code = document.getElementById("np-code").value.trim().toUpperCase();
      var discount = parseFloat(document.getElementById("np-discount").value) || 0;

      if (name.length < 2) { err.textContent = "Please enter the partner's full name."; err.classList.add("show"); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = "Please enter a valid email address."; err.classList.add("show"); return; }
      if (Auth.findUser(email)) { err.textContent = "An account with this email already exists."; err.classList.add("show"); return; }
      if (pass.length < 8) { err.textContent = "Password must be at least 8 characters long."; err.classList.add("show"); return; }
      if (code && AffCodes.find(code)) { err.textContent = "Code " + code + " already exists."; err.classList.add("show"); return; }
      if (discount < 0 || discount > 90) { err.textContent = "Discount must be between 0 and 90%."; err.classList.add("show"); return; }

      var arr = Auth.users();
      arr.push({
        name: name,
        email: email,
        pass: pass,
        role: "affiliate",
        plan: "Affiliate Partner",
        createdAt: new Date().toISOString().slice(0, 10),
        settings: {}
      });
      Auth.saveUsers(arr);
      if (code) AffCodes.add({ code: code, ownerEmail: email, discountPct: discount });

      ok.textContent = "Partner " + name + " has been added" + (code ? " with code " + code + " (" + discount + "% off)" : "") + ".";
      ok.classList.add("show");
      ev.target.reset();
      document.getElementById("np-discount").value = 10;
      renderAffiliates();
    });

    // create referral code
    document.getElementById("new-code-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var err = document.querySelector("#new-code-form .form-error");
      var ok = document.querySelector("#new-code-form .form-ok");
      err.classList.remove("show"); ok.classList.remove("show");

      var ownerEmail = document.getElementById("ncode-owner").value;
      var code = document.getElementById("ncode-code").value.trim().toUpperCase();
      var discount = parseFloat(document.getElementById("ncode-discount").value);

      if (!ownerEmail) { err.textContent = "Add a partner account first."; err.classList.add("show"); return; }
      if (!/^[A-Z0-9]{3,20}$/.test(code)) { err.textContent = "Code must be 3-20 letters/digits (no spaces)."; err.classList.add("show"); return; }
      if (AffCodes.find(code)) { err.textContent = "Code " + code + " already exists."; err.classList.add("show"); return; }
      if (!(discount >= 0) || discount > 90) { err.textContent = "Discount must be between 0 and 90%."; err.classList.add("show"); return; }

      AffCodes.add({ code: code, ownerEmail: ownerEmail, discountPct: discount });
      ok.textContent = "Code " + code + " (" + discount + "% client discount) has been created.";
      ok.classList.add("show");
      document.getElementById("ncode-code").value = "";
      renderAffiliates();
    });

    renderAffiliates();
  }

  /* ============================================================
     ADMIN — STATISTICS
     ============================================================ */
  if (page === "admin-stats") {
    if (!requireAdmin()) return;

    var clients = Auth.users().filter(function (u) { return !u.role || u.role === "client"; });
    var thisYm = new Date().toISOString().slice(0, 7);

    // month list from the first signup to now
    var months = [];
    if (clients.length) {
      var first = clients.map(function (u) { return u.createdAt.slice(0, 7); }).sort()[0];
      var cur = first;
      while (cur <= thisYm) {
        months.push(cur);
        var y = parseInt(cur.slice(0, 4), 10);
        var m = parseInt(cur.slice(5, 7), 10) + 1;
        if (m > 12) { m = 1; y++; }
        cur = y + "-" + ("0" + m).slice(-2);
      }
    }

    var newByMonth = {};
    clients.forEach(function (u) {
      var ym = u.createdAt.slice(0, 7);
      newByMonth[ym] = (newByMonth[ym] || 0) + 1;
    });

    // KPIs
    var newThisMonth = newByMonth[thisYm] || 0;
    var prevYm = months.length > 1 ? months[months.length - 2] : null;
    var clientsLastMonth = clients.filter(function (u) { return u.createdAt.slice(0, 7) <= (prevYm || ""); }).length;
    var growthPct = clientsLastMonth > 0 ? Math.round((clients.length - clientsLastMonth) / clientsLastMonth * 100) : 0;

    var mrr = 0, totalRevenue = 0;
    clients.forEach(function (u) {
      mrr += PLAN_MONTHLY_EQ[u.plan] || 0;
      totalRevenue += estimatedPaid(u);
    });
    var commission = 0;
    Referrals.list().forEach(function (r) { commission += r.commission; });

    document.getElementById("as-clients").textContent = clients.length;
    document.getElementById("as-growth").textContent = (growthPct >= 0 ? "+" : "") + growthPct + "% vs last month";
    document.getElementById("as-new").textContent = "+" + newThisMonth;
    document.getElementById("as-mrr").textContent = Fmt.money(Math.round(mrr));
    document.getElementById("as-revenue").textContent = Fmt.money(totalRevenue);
    document.getElementById("as-commission").textContent = Fmt.money(Math.round(commission * 100) / 100) + " owed to partners";

    // client growth (cumulative) line chart
    var running = 0;
    var growthPoints = months.map(function (ym) {
      running += newByMonth[ym] || 0;
      return { date: ym + "-01", value: running };
    });
    Charts.line(document.getElementById("as-growth-chart"), growthPoints);

    // new clients per month
    Charts.bars(document.getElementById("as-new-chart"), months.map(function (ym) {
      return { label: Fmt.monthLabel(ym), value: newByMonth[ym] || 0 };
    }));

    // MRR by month
    Charts.bars(document.getElementById("as-mrr-chart"), months.map(function (ym) {
      var v = 0;
      clients.forEach(function (u) {
        if (u.createdAt.slice(0, 7) <= ym) v += PLAN_MONTHLY_EQ[u.plan] || 0;
      });
      return { label: Fmt.monthLabel(ym), value: Math.round(v) };
    }));

    // plan distribution
    var plans = ["Monthly Plan", "Quarterly Plan", "Annual Plan"];
    document.getElementById("as-plans-body").innerHTML = plans.map(function (p) {
      var n = clients.filter(function (u) { return u.plan === p; }).length;
      var share = clients.length ? Math.round(n / clients.length * 100) : 0;
      var planMrr = Math.round(n * (PLAN_MONTHLY_EQ[p] || 0));
      return "<tr><td><strong>" + p + "</strong></td>" +
        "<td class='num'>" + n + "</td>" +
        "<td class='num'>" + share + "%</td>" +
        "<td class='num'>" + Fmt.money(planMrr) + "</td></tr>";
    }).join("");
  }

  /* ============================================================
     AFFILIATE PANEL
     ============================================================ */
  if (page === "affiliate") {
    if (user.role !== "affiliate") { window.location.href = Auth.homeFor(user); return; }

    // all codes owned by this partner (legacy refCode included as a fallback)
    var codes = AffCodes.forOwner(user.email);
    if (!codes.length && user.refCode) codes = [{ code: user.refCode, discountPct: 10 }];

    var codesWrap = document.getElementById("af-codes");
    codesWrap.innerHTML = codes.length
      ? codes.map(function (c) {
          return "<span class='ref-code'>" + c.code + "</span><span class='muted small'>" + (c.discountPct || 0) + "% client discount</span>";
        }).join("")
      : "<span class='muted'>No codes assigned yet — contact the administrator.</span>";

    var copyBtn = document.getElementById("af-copy-code");
    if (codes.length) {
      copyBtn.addEventListener("click", function () {
        if (navigator.clipboard) navigator.clipboard.writeText(codes[0].code);
        copyBtn.textContent = "Copied!";
        setTimeout(function () { copyBtn.textContent = "Copy code"; }, 1500);
      });
    } else {
      copyBtn.style.display = "none";
    }

    var codeSet = {};
    codes.forEach(function (c) { codeSet[c.code] = true; });
    var refs = Referrals.list()
      .filter(function (r) { return codeSet[r.code]; })
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; });

    var thisMonth = new Date().toISOString().slice(0, 7);
    var total = 0, revenue = 0, monthCom = 0;
    refs.forEach(function (r) {
      total += r.commission;
      revenue += r.amount;
      if (r.date.slice(0, 7) === thisMonth) monthCom += r.commission;
    });

    document.getElementById("af-total").textContent = Fmt.money(Math.round(total * 100) / 100);
    document.getElementById("af-month").textContent = Fmt.money(Math.round(monthCom * 100) / 100);
    document.getElementById("af-count").textContent = refs.length;
    document.getElementById("af-revenue").textContent = Fmt.money(Math.round(revenue * 100) / 100);

    // commission by month (ascending)
    var monthly = {};
    refs.forEach(function (r) {
      var ym = r.date.slice(0, 7);
      monthly[ym] = (monthly[ym] || 0) + r.commission;
    });
    var monthlyArr = Object.keys(monthly).sort().map(function (ym) {
      return { label: Fmt.monthLabel(ym), value: monthly[ym] };
    });
    Charts.bars(document.getElementById("af-monthly"), monthlyArr);

    // referral table
    document.getElementById("af-referrals-body").innerHTML = refs.length
      ? refs.map(function (r) {
          var pending = r.date.slice(0, 7) === thisMonth;
          return "<tr>" +
            "<td>" + Fmt.date(r.date) + "</td>" +
            "<td>" + r.email + "</td>" +
            "<td>" + r.plan + "</td>" +
            "<td class='num'>" + Fmt.money(r.amount) + "</td>" +
            "<td class='num pnl-pos'>" + Fmt.money(r.commission) + "</td>" +
            "<td>" + (pending ? "<span class='tag tag-active'>Pending</span>" : "<span class='tag tag-long'>Paid</span>") + "</td>" +
          "</tr>";
        }).join("")
      : "<tr><td colspan='6'><div class='empty-state'><h3>No referrals yet</h3><p>Share your code to start earning commission.</p></div></td></tr>";
  }
});
