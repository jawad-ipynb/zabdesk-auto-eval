// Runs in the page's own context
(() => {
  const a = window.alert, c = window.confirm;
  window.alert = function (...x) { return document.documentElement.dataset.zabAuto === "1" ? undefined : a.apply(this, x); };
  window.confirm = function (...x) { return document.documentElement.dataset.zabAuto === "1" ? true : c.apply(this, x); };

  // The extension marks an element and asks the page to click it (works for javascript: links / postbacks)
  window.addEventListener("zab-click", () => {
    const el = document.querySelector('[data-zab-target="1"]');
    if (el) { el.removeAttribute("data-zab-target"); el.click(); }
  });
})();
