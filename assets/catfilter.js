/* BOYARN category filter — filters one category in place, static grid stays for no-JS */
(function () {
  var bar = document.querySelector("[data-cat]");
  if (!bar) return;
  var CATKEY = bar.getAttribute("data-cat");
  var PAGE = 48;

  var el = function (id) { return document.getElementById(id); };
  var grid = el("cf-grid"), stat = el("cf-static"), count = el("cf-count"),
      more = el("cf-more"), reset = el("cf-reset");
  if (!grid || !stat) return;

  var CTRL = { q: el("cf-q"), shape: el("cf-shape"), mat: el("cf-mat"),
               type: el("cf-type"), price: el("cf-price"), sort: el("cf-sort") };
  var DATA = [], mine = [], filtered = [], shown = PAGE, buckets = [];

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function money(v) { return "US$" + v.toFixed(2); }
  function uniq(arr) {
    var seen = {}, out = [];
    arr.forEach(function (v) {
      v = String(v || "").trim();
      if (v && !seen[v]) { seen[v] = 1; out.push(v); }
    });
    return out.sort();
  }
  function fill(sel, label, vals) {
    if (!sel) return;
    sel.innerHTML = '<option value="">' + label + "</option>" +
      vals.map(function (v) {
        return '<option value="' + esc(v[0]) + '">' + esc(v[1]) + "</option>";
      }).join("");
  }
  function card(it) {
    var meta = [it.s, it.m].filter(Boolean).map(esc).join(" &middot; ");
    var price = it.lo == null ? "" :
      (it.lo === it.hi ? money(it.lo) : money(it.lo) + "&ndash;" + money(it.hi)) +
      (it.q ? ' <span class="sf-moq">&middot; ' + it.q + "+ pcs</span>" : "");
    return '<a class="card" href="product/' + esc(it.r) + '.html">' +
      '<div class="card-media"><img src="' + esc(it.i) + '" alt="' + esc(it.t) +
      '" loading="lazy" width="420" height="420">' +
      (it.v ? '<span class="card-video" aria-label="Has video">&#9654;</span>' : "") +
      '<span class="card-ref">' + esc(it.r) + "</span></div>" +
      '<div class="card-body"><div class="card-title">' + esc(it.t) + "</div>" +
      '<div class="card-meta">' + meta + "</div>" +
      (price ? '<div class="sf-price">' + price + "</div>" : "") +
      '<span class="card-ask">Request quote &rarr;</span></div></a>';
  }

  /* 价格分档用分位数而非区间等分：太阳镜 75% 集中在 $1.8–2.7，
     按 min–max 等分会得到「$0.19–27.50」这种没有意义的档。 */
  function priceBucket(lo) {
    if (lo == null || !buckets.length) return "";
    for (var i = 0; i < buckets.length; i++) {
      if (lo < buckets[i][1]) return buckets[i][2];
    }
    return buckets[buckets.length - 1][2];
  }

  function active() {
    return Object.keys(CTRL).some(function (k) {
      return k === "sort" ? CTRL.sort.value !== "ref" : CTRL[k] && CTRL[k].value;
    });
  }

  function apply() {
    if (!active()) {
      grid.hidden = true; more.hidden = true; stat.hidden = false;
      count.textContent = mine.length + " styles in this category. Filter by shape, material, rim or price.";
      return;
    }
    var q = (CTRL.q.value || "").trim().toLowerCase();
    var s = CTRL.shape.value, m = CTRL.mat.value, t = CTRL.type.value, pb = CTRL.price.value;
    filtered = mine.filter(function (it) {
      if (s && it.s !== s) return false;
      if (m && it.m !== m) return false;
      if (t && it.f !== t) return false;
      if (pb && priceBucket(it.lo) !== pb) return false;
      if (q) {
        var hay = (it.r + " " + it.t + " " + it.s + " " + it.m + " " +
                   (it.l || []).join(" ")).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    var sort = CTRL.sort.value;
    filtered.sort(function (a, b) {
      if (sort === "price-asc") return (a.lo == null ? 1e9 : a.lo) - (b.lo == null ? 1e9 : b.lo);
      if (sort === "price-desc") return (b.hi == null ? -1 : b.hi) - (a.hi == null ? -1 : a.hi);
      if (sort === "name") return a.t.localeCompare(b.t);
      return a.r.localeCompare(b.r, undefined, { numeric: true });
    });
    shown = PAGE;
    stat.hidden = true;
    grid.hidden = false;
    paint();
  }

  function paint() {
    grid.innerHTML = filtered.slice(0, shown).map(card).join("");
    count.textContent = filtered.length
      ? filtered.length.toLocaleString() + " of " + mine.length + " styles match" +
        (filtered.length > shown ? " — showing first " + shown : "")
      : "Nothing in this category matches. Clearing a filter usually finds it.";
    more.hidden = filtered.length <= shown;
  }

  function buildBuckets() {
    var ps = [];
    mine.forEach(function (it) { if (it.lo != null) ps.push(it.lo); });
    if (ps.length < 8) return [];
    ps.sort(function (a, b) { return a - b; });
    if (ps[ps.length - 1] - ps[0] < 0.6) return [];

    var qt = function (p) {
      var k = (ps.length - 1) * p, f = Math.floor(k), c = Math.min(f + 1, ps.length - 1);
      return ps[f] + (ps[c] - ps[f]) * (k - f);
    };
    var iqr = qt(0.75) - qt(0.25);
    var step = iqr > 5 ? 1 : (iqr > 2 ? 0.5 : 0.1);
    var snap = function (v) { return Math.round(v / step) * step; };

    var cuts = [];
    [0.2, 0.4, 0.6, 0.8].forEach(function (p) {
      var v = snap(qt(p));
      if (!cuts.length || v > cuts[cuts.length - 1]) cuts.push(v);
    });
    if (!cuts.length) return [];

    var out = [];
    out.push([-1e9, cuts[0], "Under " + money(cuts[0])]);
    for (var i = 0; i < cuts.length; i++) {
      var hi = (i + 1 < cuts.length) ? cuts[i + 1] : 1e9;
      out.push([cuts[i], hi, hi === 1e9 ? money(cuts[i]) + " and over"
                                        : money(cuts[i]) + " – " + money(hi)]);
    }
    return out;
  }

  fetch("assets/search-index.json")
    .then(function (r) { return r.json(); })
    .then(function (j) {
      DATA = j.items || [];
      mine = DATA.filter(function (it) { return it.c === CATKEY; });
      if (!mine.length) return;
      fill(CTRL.shape, "All shapes", uniq(mine.map(function (x) { return x.s; }))
        .map(function (v) { return [v, v]; }));
      fill(CTRL.mat, "All materials", uniq(mine.map(function (x) { return x.m; }))
        .map(function (v) { return [v, v]; }));
      fill(CTRL.type, "All rim types", uniq(mine.map(function (x) { return x.f; }))
        .map(function (v) { return [v, v]; }));
      buckets = buildBuckets();
      fill(CTRL.price, "Any price", buckets.map(function (b) { return [b[2], b[2]]; }));
      apply();
      Object.keys(CTRL).forEach(function (k) {
        if (!CTRL[k]) return;
        CTRL[k].addEventListener("input", apply);
        CTRL[k].addEventListener("change", apply);
      });
      reset.addEventListener("click", function () {
        Object.keys(CTRL).forEach(function (k) {
          if (CTRL[k]) CTRL[k].value = k === "sort" ? "ref" : "";
        });
        apply();
      });
      more.addEventListener("click", function () { shown += PAGE; paint(); });
    })
    .catch(function () { /* static grid already on the page */ });
})();
