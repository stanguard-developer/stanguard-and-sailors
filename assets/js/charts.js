/* ============================================================
   Stanguard & Sailors — lightweight SVG charts (no dependencies)
   ============================================================ */

var Charts = (function () {

  var NS = "http://www.w3.org/2000/svg";
  var FONT = "Segoe UI, Arial, sans-serif";

  function el(tag, attrs, text) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }

  function niceStep(range, targetTicks) {
    var raw = range / targetTicks;
    var mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
    var norm = raw / mag;
    var step = norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1;
    return step * mag;
  }

  /* Line chart (equity curve).
     points: [{date:"YYYY-MM-DD", value:Number}] */
  function line(container, points, opts) {
    opts = opts || {};
    container.innerHTML = "";
    if (!points || points.length < 2) {
      container.innerHTML = "<div class='empty-state'><h3>Not enough data</h3><p>Mark your copied trades to see the chart.</p></div>";
      return;
    }

    var W = 820, H = 300, padL = 64, padR = 16, padT = 16, padB = 34;
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, role: "img" });

    var vals = points.map(function (p) { return p.value; });
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    if (min === max) { min -= 1; max += 1; }
    var span = max - min;
    min -= span * 0.08; max += span * 0.08;

    var x = function (i) { return padL + (W - padL - padR) * (i / (points.length - 1)); };
    var y = function (v) { return padT + (H - padT - padB) * (1 - (v - min) / (max - min)); };

    // horizontal grid + Y axis labels
    var step = niceStep(max - min, 4);
    var gv = Math.ceil(min / step) * step;
    while (gv < max) {
      var yy = y(gv);
      svg.appendChild(el("line", { x1: padL, x2: W - padR, y1: yy, y2: yy, stroke: "#e6e6e1", "stroke-width": 1 }));
      svg.appendChild(el("text", {
        x: padL - 10, y: yy + 4, "text-anchor": "end",
        "font-size": 11, fill: "#8a8a85", "font-family": FONT
      }, Math.round(gv).toLocaleString("en-US")));
      gv += step;
    }

    // gradient fill under the line
    var defs = el("defs", {});
    var gradId = "grad" + Math.floor(Math.random() * 1e6);
    var grad = el("linearGradient", { id: gradId, x1: 0, y1: 0, x2: 0, y2: 1 });
    grad.appendChild(el("stop", { offset: "0%", "stop-color": opts.color || "#e52a22", "stop-opacity": 0.18 }));
    grad.appendChild(el("stop", { offset: "100%", "stop-color": opts.color || "#e52a22", "stop-opacity": 0 }));
    defs.appendChild(grad);
    svg.appendChild(defs);

    var dLine = "", dArea = "";
    points.forEach(function (p, i) {
      var cmd = (i === 0 ? "M" : "L");
      dLine += cmd + x(i).toFixed(1) + " " + y(p.value).toFixed(1) + " ";
    });
    dArea = dLine + "L" + x(points.length - 1).toFixed(1) + " " + (H - padB) + " L" + padL + " " + (H - padB) + " Z";

    svg.appendChild(el("path", { d: dArea, fill: "url(#" + gradId + ")" }));
    svg.appendChild(el("path", { d: dLine, fill: "none", stroke: opts.color || "#e52a22", "stroke-width": 2.5, "stroke-linejoin": "round" }));

    // data points with tooltips
    points.forEach(function (p, i) {
      var c = el("circle", { cx: x(i), cy: y(p.value), r: 3.2, fill: "#fff", stroke: opts.color || "#e52a22", "stroke-width": 2 });
      var t = el("title", {}, Fmt.date(p.date) + " - $" + Math.round(p.value).toLocaleString("en-US"));
      c.appendChild(t);
      svg.appendChild(c);
    });

    // X axis labels (first, middle, last)
    [0, Math.floor((points.length - 1) / 2), points.length - 1].forEach(function (i, k) {
      var anchor = k === 0 ? "start" : k === 1 ? "middle" : "end";
      svg.appendChild(el("text", {
        x: x(i), y: H - 10, "text-anchor": anchor,
        "font-size": 11, fill: "#8a8a85", "font-family": FONT
      }, Fmt.date(points[i].date)));
    });

    container.appendChild(svg);
  }

  /* Bar chart (monthly result).
     data: [{label, value}] */
  function bars(container, data, opts) {
    opts = opts || {};
    container.innerHTML = "";
    if (!data || !data.length) {
      container.innerHTML = "<div class='empty-state'><h3>No data yet</h3><p>Results will appear once your first trades are closed.</p></div>";
      return;
    }

    var W = 820, H = 280, padL = 64, padR = 16, padT = 16, padB = 34;
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, role: "img" });

    var vals = data.map(function (d) { return d.value; });
    var max = Math.max.apply(null, vals.concat([0]));
    var min = Math.min.apply(null, vals.concat([0]));
    var span = (max - min) || 1;
    max += span * 0.1; min -= span * 0.1;

    var y = function (v) { return padT + (H - padT - padB) * (1 - (v - min) / (max - min)); };
    var zero = y(0);

    var step = niceStep(max - min, 4);
    var gv = Math.ceil(min / step) * step;
    while (gv < max) {
      var yy = y(gv);
      svg.appendChild(el("line", { x1: padL, x2: W - padR, y1: yy, y2: yy, stroke: "#e6e6e1", "stroke-width": 1 }));
      svg.appendChild(el("text", {
        x: padL - 10, y: yy + 4, "text-anchor": "end",
        "font-size": 11, fill: "#8a8a85", "font-family": FONT
      }, Math.round(gv).toLocaleString("en-US")));
      gv += step;
    }

    var n = data.length;
    var slot = (W - padL - padR) / n;
    var bw = Math.min(slot * 0.55, 64);

    data.forEach(function (d, i) {
      var cx = padL + slot * i + slot / 2;
      var top = Math.min(y(d.value), zero);
      var h = Math.abs(y(d.value) - zero);
      var rect = el("rect", {
        x: cx - bw / 2, y: top, width: bw, height: Math.max(h, 1),
        rx: 3, fill: d.value >= 0 ? "#1e7b3c" : "#c0392b"
      });
      rect.appendChild(el("title", {}, d.label + ": " + (d.value >= 0 ? "+$" : "-$") + Math.abs(Math.round(d.value)).toLocaleString("en-US")));
      svg.appendChild(rect);
      svg.appendChild(el("text", {
        x: cx, y: H - 10, "text-anchor": "middle",
        "font-size": 11, fill: "#8a8a85", "font-family": FONT
      }, d.label));
    });

    // zero line
    svg.appendChild(el("line", { x1: padL, x2: W - padR, y1: zero, y2: zero, stroke: "#1f1f1f", "stroke-width": 1.4 }));

    container.appendChild(svg);
  }

  /* Donut chart (win rate).
     wins, losses: numbers */
  function donut(container, wins, losses) {
    container.innerHTML = "";
    var total = wins + losses;
    var W = 260, H = 260, cx = 130, cy = 130, r = 96, sw = 30;
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, role: "img" });

    svg.appendChild(el("circle", { cx: cx, cy: cy, r: r, fill: "none", stroke: "#e6e6e1", "stroke-width": sw }));

    if (total > 0) {
      var frac = wins / total;
      var circ = 2 * Math.PI * r;
      var arc = el("circle", {
        cx: cx, cy: cy, r: r, fill: "none",
        stroke: "#e52a22", "stroke-width": sw,
        "stroke-dasharray": (circ * frac).toFixed(1) + " " + circ.toFixed(1),
        "stroke-linecap": total === wins ? "butt" : "round",
        transform: "rotate(-90 " + cx + " " + cy + ")"
      });
      svg.appendChild(arc);
    }

    svg.appendChild(el("text", {
      x: cx, y: cy - 2, "text-anchor": "middle",
      "font-size": 40, "font-family": "'Times New Roman', Times, serif", fill: "#1f1f1f"
    }, total ? Math.round(wins / total * 100) + "%" : "—"));
    svg.appendChild(el("text", {
      x: cx, y: cy + 26, "text-anchor": "middle",
      "font-size": 13, fill: "#8a8a85", "font-family": FONT
    }, "win rate"));

    container.appendChild(svg);
  }

  return { line: line, bars: bars, donut: donut };
})();
