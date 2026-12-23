"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Counts a figure such as "250,000+" up from zero, then restores the exact original text. */
function countUp(el: HTMLElement, delay: number) {
  const final = el.textContent ?? "";
  const parts = final.match(/^(\D*)([\d,]+)(.*)$/);
  if (!parts) return;
  const target = Number(parts[2].replace(/,/g, ""));
  const duration = 1300;
  let start = 0;
  const step = (now: number) => {
    start ||= now;
    const t = Math.min(1, (now - start) / duration);
    const value = Math.round(target * (1 - Math.pow(1 - t, 4)));
    el.textContent = t < 1 ? `${parts[1]}${value.toLocaleString("en-US")}${parts[3]}` : final;
    if (t < 1) requestAnimationFrame(step);
  };
  el.textContent = `${parts[1]}0${parts[3]}`;
  setTimeout(() => requestAnimationFrame(step), delay);
}

/**
 * Page-wide motion, added on top of server-rendered HTML:
 * scroll reveals, count-up figures, the scroll progress line, the timeline fill,
 * a cursor-following highlight on cards and a slight tilt on the portrait.
 * Nothing here is needed to read or use the site.
 */
export function Effects() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    (window as unknown as { __fx?: boolean }).__fx = true;
    const motion = root.dataset.motion === "on";
    const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
    const cleanups: (() => void)[] = [];
    const listen = (target: EventTarget, type: string, handler: (event: PointerEvent) => void) => {
      target.addEventListener(type, handler as EventListener, { passive: true });
      cleanups.push(() => target.removeEventListener(type, handler as EventListener));
    };

    // Reveal elements as they scroll into view; those arriving together are staggered.
    if (motion) {
      const observer = new IntersectionObserver(
        (entries) => {
          let order = 0;
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const el = entry.target as HTMLElement;
            const delay = Math.min(order++, 7) * 70;
            el.style.setProperty("--d", `${delay}ms`);
            el.dataset.shown = "";
            observer.unobserve(el);
            el.querySelectorAll<HTMLElement>("[data-count]").forEach((figure) => countUp(figure, delay));
          }
        },
        { rootMargin: "0px 0px -6% 0px", threshold: 0.06 },
      );
      document.querySelectorAll("[data-reveal]:not([data-shown])").forEach((el) => observer.observe(el));
      cleanups.push(() => observer.disconnect());
    }

    // Scroll position drives the progress line in the header and the experience timeline fill.
    // Transforms are set on the two small elements themselves, so scrolling restyles nothing else.
    let frame = 0;
    const progress = document.querySelector<HTMLElement>(".header-progress");
    const rails = [...document.querySelectorAll<HTMLElement>(".rail")];
    const update = () => {
      frame = 0;
      const max = root.scrollHeight - window.innerHeight;
      if (progress) progress.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max).toFixed(4) : 0})`;
      root.toggleAttribute("data-scrolled", window.scrollY > 8);
      for (const rail of rails) {
        const box = rail.getBoundingClientRect();
        const filled = (window.innerHeight * 0.62 - box.top) / box.height;
        (rail.firstElementChild as HTMLElement).style.transform = `scaleY(${Math.max(0, Math.min(1, filled)).toFixed(4)})`;
      }
    };
    const schedule = () => (frame ||= requestAnimationFrame(update));
    update();
    listen(window, "scroll", schedule);
    listen(window, "resize", schedule);
    cleanups.push(() => cancelAnimationFrame(frame));

    if (finePointer) {
      // Cards light up under the cursor.
      listen(document, "pointermove", (event) => {
        const card = (event.target as Element).closest?.<HTMLElement>(".card, .role-body");
        if (!card) return;
        const box = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${event.clientX - box.left}px`);
        card.style.setProperty("--my", `${event.clientY - box.top}px`);
      });

      // The portrait leans a few degrees toward the cursor.
      const hero = document.querySelector<HTMLElement>(".hero");
      const portrait = hero?.querySelector<HTMLElement>(".portrait");
      if (motion && hero && portrait) {
        listen(hero, "pointermove", (event) => {
          const box = portrait.getBoundingClientRect();
          const x = (event.clientX - (box.left + box.width / 2)) / window.innerWidth;
          const y = (event.clientY - (box.top + box.height / 2)) / window.innerHeight;
          portrait.style.setProperty("--ry", `${(x * 12).toFixed(2)}deg`);
          portrait.style.setProperty("--rx", `${(-y * 12).toFixed(2)}deg`);
        });
        listen(hero, "pointerleave", () => {
          portrait.style.removeProperty("--rx");
          portrait.style.removeProperty("--ry");
        });
      }
    }

    return () => cleanups.forEach((cleanup) => cleanup());
  }, [pathname]);

  return null;
}
