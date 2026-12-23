/**
 * Runs before first paint (inlined in <head>): picks the saved or system theme, and turns on
 * scroll animations unless the visitor prefers reduced motion. If the page's scripts never
 * start, the timeout shows everything again so content cannot stay hidden.
 */
export const BOOT_SCRIPT = `(function(){var d=document.documentElement;try{var t=localStorage.getItem("theme");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";d.dataset.theme=t}catch(e){d.dataset.theme="light"}if(!matchMedia("(prefers-reduced-motion: reduce)").matches){d.dataset.motion="on";setTimeout(function(){if(!window.__fx)delete d.dataset.motion},4000)}})()`;

/** Switches theme. Where supported, the new theme spreads out from the point that was clicked. */
export function toggleTheme(x = window.innerWidth / 2, y = 0) {
  const root = document.documentElement;
  const next = root.dataset.theme === "dark" ? "light" : "dark";
  const apply = () => {
    root.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {
      // Private browsing: the choice just lasts for this page.
    }
  };
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return apply();
  root.style.setProperty("--vt-x", `${x}px`);
  root.style.setProperty("--vt-y", `${y}px`);
  root.dataset.vt = "theme";
  const done = () => delete root.dataset.vt;
  document.startViewTransition(apply).finished.then(done, done);
}
