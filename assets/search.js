/* BOYARN catalogue search / filter / sort — vanilla, no dependencies */
(function () {
  var PAGE = 48;
  var el = function (id) { return document.getElementById(id); };
  var grid = el("sf-grid"), count = el("sf-count"), more = el("sf-more");
  if (!grid) return;

  var DATA = [], shown = PAGE, filtered = [];
  var CAT = { sunglasses: "Sunglasses", optical: "Optical Frames", "kids-sunglasses": "Kids Sunglasses",
              "kids-optical": "Kids Optical", reading: "Reading Glasses", accessory: "Accessories" };
  var CTRL = { q: el("sf-q"), cat: el("sf-cat"), shape: el("sf-shape"), mat: el("sf-mat"),
               lens: el("sf-lens"), type: el("sf-type"), sort: el("sf-sort") };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function money(v) { return v == null ? "" : "US$" + v.toFixed(2); }
  function uniq(vals) {
    var seen = {}, out = [];
    vals.forEach(function (v) { v = String(v || "").trim(); if (v && !seen[v]) { seen[v] = 1; out.push(v); } });
    return out.sort();
  }
  function fill(sel, label, vals) {
    sel.innerHTML = '<option value="">' + label + "</option>" +
      vals.map(function (v) { return '<option value="' + esc(v) + '">' + esc(v) + "</option>"; }).join("");
  }

  function card(it) {
    var meta = [CAT[it.c] || it.c, it.s, it.m].filter(Boolean).map(esc).join(" &middot; ");
    var price = it.lo == null ? "" :
      (it.lo === it.hi ? money(it.lo) : money(it.lo) + "&ndash;" + money(it.hi)) +
      (it.q ? ' <span class="sf-moq">&middot; ' + it.q + "+ pcs</span>" : "");
    return '<a class="card" href="product/' + esc(it.r) + '.html">' +
      '<div class="card-media"><img src="' + esc(it.i) + '" alt="' + esc(it.t) + '" loading="lazy" width="420" height="420">' +
      (it.v ? '<span class="card-video" aria-label="Has video">&#9654;</span>' : "") +
      '<span class="card-ref">' + esc(it.r) + "</span></div>" +
      '<div class="card-body"><div class="card-title">' + esc(it.t) + "</div>" +
      '<div class="card-meta">' + meta + "</div>" +
      (price ? '<div class="sf-price">' + price + "</div>" : "") +
      '<span class="card-ask">Request quote &rarr;</span></div></a>';
  }

  function apply() {
    var q = (CTRL.q.value || "").trim().toLowerCase();
    var c = CTRL.cat.value, s = CTRL.shape.value, m = CTRL.mat.value,
        l = CTRL.lens.value, t = CTRL.type.value;
    filtered = DATA.filter(function (it) {
      if (c && it.c !== c) return false;
      if (s && it.s !== s) return false;
      if (m && it.m !== m) return false;
      if (t && it.f !== t) return false;
      if (l && (it.l || []).indexOf(l) < 0) return false;
      if (q) {
        var hay = (it.r + " " + it.t + " " + it.s + " " + it.m + " " + (it.l || []).join(" ")).toLowerCase();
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
    paint();
    syncUrl();
  }

  function paint() {
    var slice = filtered.slice(0, shown);
    grid.innerHTML = slice.map(card).join("");
    count.textContent = filtered.length
      ? filtered.length.toLocaleString() + " style" + (filtered.length === 1 ? "" : "s") +
        (filtered.length > shown ? " — showing first " + shown : "")
      : "No style matches these filters. Try clearing the keyword or picking a different shape.";
    more.hidden = filtered.length <= shown;
  }

  function syncUrl() {
    var p = new URLSearchParams();
    Object.keys(CTRL).forEach(function (k) {
      if (k === "sort") return;
      var v = CTRL[k].value;
      if (v) p.set(k, v);
    });
    if (CTRL.sort.value !== "ref") p.set("sort", CTRL.sort.value);
    var qs = p.toString();
    history.replaceState(null, "", qs ? "?" + qs : location.pathname);
  }

  function readUrl() {
    var p = new URLSearchParams(location.search);
    Object.keys(CTRL).forEach(function (k) {
      if (p.has(k)) CTRL[k].value = p.get(k);
    });
  }

  fetch(window.__SI__)
    .then(function (r) { return r.json(); })
    .then(function (j) {
      DATA = j.items || [];
      fill(CTRL.cat, "All categories", uniq(DATA.map(function (x) { return x.c; }))
        .map(function (v) { return v; }));
      Array.prototype.forEach.call(CTRL.cat.options, function (o) {
        if (CAT[o.value]) o.textContent = CAT[o.value];
      });
      fill(CTRL.shape, "All shapes", uniq(DATA.map(function (x) { return x.s; })));
      fill(CTRL.mat, "All materials", uniq(DATA.map(function (x) { return x.m; })));
      fill(CTRL.type, "All rim types", uniq(DATA.map(function (x) { return x.f; })));
      var lens = [];
      DATA.forEach(function (x) { (x.l || []).forEach(function (v) { lens.push(v); }); });
      fill(CTRL.lens, "All lens options", uniq(lens));
      readUrl();
      apply();
      Object.keys(CTRL).forEach(function (k) {
        CTRL[k].addEventListener("input", apply);
        CTRL[k].addEventListener("change", apply);
      });
      el("sf-reset").addEventListener("click", function () {
        Object.keys(CTRL).forEach(function (k) {
          CTRL[k].value = k === "sort" ? "ref" : "";
        });
        apply();
      });
      more.addEventListener("click", function () { shown += PAGE; paint(); });
    })
    .catch(function () {
      count.textContent = "Catalogue index failed to load. Browse the categories from the menu instead.";
    });
})();
