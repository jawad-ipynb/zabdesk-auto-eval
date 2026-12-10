(async () => {
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const jitter = (ms) => wait(ms + Math.random() * 300);
  const get = () => chrome.storage.local.get(["running","instructor","course","comment","autoSubmit","attempts","clicks","idle","total","log"]);
  const set = (o) => chrome.storage.local.set(o);

  // ---------- Live panel ----------
  let statusLine = "";
  async function render() {
    const cfg = await get();
    let p = document.getElementById("zab-panel");
    if (!p) {
      p = document.createElement("div");
      p.id = "zab-panel";
      p.style.cssText = "position:fixed;top:10px;right:10px;width:340px;z-index:2147483647;background:#0d1b4c;color:#fff;font:13px Arial;border-radius:10px;padding:12px;box-shadow:0 4px 14px #0008";
      (document.body || document.documentElement).appendChild(p);
    }
    const total = cfg.total || 0;
    const left = document.querySelectorAll("a").length ? [...document.querySelectorAll("a")].filter(a => a.textContent.trim().toLowerCase() === "view").length : 0;
    p.innerHTML = "";
    const h = document.createElement("div");
    h.style.cssText = "font-weight:bold;font-size:14px;margin-bottom:6px";
    h.textContent = "ZabDesk Auto-Fill " + (cfg.running ? "(running)" : "(stopped)");
    p.appendChild(h);
    if (total) {
      const done = Math.max(0, total - left);
      const bar = document.createElement("div");
      bar.style.cssText = "background:#394a85;border-radius:5px;height:10px;margin:4px 0";
      const fill = document.createElement("div");
      fill.style.cssText = `background:#4caf50;height:10px;border-radius:5px;width:${Math.min(100, (done / total) * 100)}%`;
      bar.appendChild(fill);
      p.appendChild(bar);
    }
    const s = document.createElement("div");
    s.style.cssText = "color:#ffd54f;margin:6px 0;min-height:18px";
    s.textContent = statusLine;
    p.appendChild(s);
    const l = document.createElement("div");
    l.style.cssText = "font:11px monospace;color:#cfd8ff;max-height:150px;overflow:auto;white-space:pre-wrap";
    l.textContent = (cfg.log || []).join("\n");
    p.appendChild(l);
    const b = document.createElement("button");
    b.textContent = "Stop";
    b.style.cssText = "margin-top:8px;cursor:pointer;padding:4px 12px";
    b.onclick = async () => { await set({ running: false }); document.documentElement.dataset.zabAuto = "0"; statusLine = "Stopped."; render(); };
    p.appendChild(b);
  }
  async function log(msg) {
    const { log: old = [] } = await get();
    old.push(new Date().toLocaleTimeString() + "  " + msg);
    await set({ log: old.slice(-8) });
    render();
  }
  function status(t) { statusLine = t; render(); }
  function highlight(el) {
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    const old = el.style.outline;
    el.style.outline = "4px solid #ff9800";
    el.style.outlineOffset = "2px";
    setTimeout(() => { el.style.outline = old; }, 1500);
  }

  function clickEl(el) {
    document.querySelectorAll('[data-zab-target="1"]').forEach(x => x.removeAttribute("data-zab-target"));
    el.setAttribute("data-zab-target", "1");
    window.dispatchEvent(new CustomEvent("zab-click"));
  }

  // ---------- Page helpers ----------
  const viewLinks = () => [...document.querySelectorAll("a")].filter(a => a.textContent.trim().toLowerCase() === "view");
  const radioGroups = () => {
    const g = {};
    document.querySelectorAll('input[type="radio"]').forEach(r => { (g[r.name || r.id] ||= []).push(r); });
    return Object.values(g).filter(x => x.length >= 4);
  };
  const visible = (e) => e.getClientRects().length > 0;
  function findNext() {
    const order = ["INPUT", "BUTTON", "A", "IMG", "SPAN", "DIV", "TD"];
    const txt = (e) => [e.value, e.alt, e.title, e.id, e.name, e.children.length === 0 ? e.textContent : ""].join(" ");
    const c = [...document.querySelectorAll("input,button,a,img,span,div,td")]
      .filter(e => !e.closest("#zab-panel") && visible(e) && /next|submit|finish|confirm/i.test(txt(e)));
    c.sort((a, b) => order.indexOf(a.tagName) - order.indexOf(b.tagName));
    return c[0];
  }
  async function finish(msg) {
    await set({ running: false, attempts: 0, clicks: 0, idle: 0 });
    document.documentElement.dataset.zabAuto = "0";
    status(msg);
    await log(msg);
  }

  // ---------- Main loop ----------
  async function tick() {
    const cfg = await get();
    const onEval = /Teacher Evaluation Program/i.test(document.body ? document.body.innerText : "");
    if (!onEval && !cfg.running) return;   // never show the panel on unrelated pages
    render();
    if (!cfg.running) return;
    document.documentElement.dataset.zabAuto = cfg.autoSubmit ? "1" : "0";
    status("Page loaded, looking around...");
    await jitter(1200);

    const groups = radioGroups();

    // ===== Form page =====
    if (groups.length > 0) {
      await set({ idle: 0 });
      const course = (document.body.innerText.match(/Course:\s*(.*)/) || [])[1] || "course";
      await log("Form opened: " + course.trim());
      const answers = ((cfg.instructor || "") + (cfg.course || "")).toUpperCase().split("");
      const idx = { A: 0, B: 1, C: 2, D: 3 };
      for (let i = 0; i < groups.length; i++) {
        const letter = answers[i] ?? answers[answers.length - 1];
        const pick = groups[i][idx[letter]];
        if (!pick) continue;
        status(`Answering question ${i + 1} of ${groups.length}: ${letter}`);
        highlight(pick);
        pick.checked = true;
        pick.click();
        pick.dispatchEvent(new Event("change", { bubbles: true }));
        await wait(220);
      }
      await log(`Answered ${groups.length} questions`);

      const ta = document.querySelector("textarea");
      if (ta && cfg.comment) {
        status("Typing comment...");
        highlight(ta);
        ta.value = "";
        const d = Math.min(30, Math.floor(2000 / cfg.comment.length));
        for (const ch of cfg.comment) {
          ta.value += ch;
          ta.dispatchEvent(new Event("input", { bubbles: true }));
          await wait(d);
        }
        await log("Comment written");
      }

      const next = findNext();
      if (!next) return finish("Stopped: could not find the NEXT button.");
      highlight(next);
      if (!cfg.autoSubmit) { status("Filled. Review, then click NEXT yourself."); return; }
      const attempts = (cfg.attempts || 0) + 1;
      if (attempts > 2) return finish("Stopped: form would not go forward. Check it manually.");
      await set({ attempts });
      status("Clicking NEXT in 2 seconds...");
      await wait(2000);
      await log("Clicked NEXT");
      clickEl(next);
      return;
    }

    // ===== Course list page =====
    const links = viewLinks();
    if (links.length > 0) {
      await set({ attempts: 0, idle: 0 });
      let total = cfg.total;
      if (!total) { total = links.length; await set({ total }); }
      const clicks = (cfg.clicks || 0) + 1;
      if (clicks > 40) return finish("Stopped: too many repeats. Something is wrong.");
      await set({ clicks });
      const a = links[0];
      const row = (a.closest("tr")?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 70);
      status(`${links.length} remaining. Opening: ${row}`);
      highlight(a);
      await wait(1500);
      await log("Clicked View: " + row);
      a.removeAttribute("target");
      clickEl(a);
      return;
    }
    if (/remaining/i.test(document.body.innerText)) return finish("All done! No forms remaining.");

    // ===== Unknown / in-between page =====
    const idle = (cfg.idle || 0) + 1;
    await set({ idle });
    const next = findNext();
    if (next && idle <= 3) {
      status("In-between page: clicking " + (next.value || next.textContent || "button").trim());
      highlight(next);
      await wait(1500);
      await log("In-between page, clicked button");
      clickEl(next);
      return;
    }
    if (idle <= 3) {
      status("Refreshing page...");
      await log("Unknown page, refreshing");
      await wait(1500);
      location.reload();
      return;
    }
    finish("Stopped: stuck on an unknown page. Tell Claude what you see.");
  }

  tick();
})();
