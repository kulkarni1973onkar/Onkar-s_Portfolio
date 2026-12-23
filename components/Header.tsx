"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { NAV } from "@/lib/site";
import type { PaletteData } from "./CommandPalette";
import { Icon } from "./Icon";
import { ThemeToggle } from "./ThemeToggle";

// The command menu is only downloaded when a visitor opens it.
const CommandPalette = dynamic(() => import("./CommandPalette").then((m) => m.CommandPalette), { ssr: false });

const sectionId = (href: string) => href.split("#")[1];

export function Header({ palette }: { palette: PaletteData }) {
  const { resumeUrl, github, linkedin } = palette;
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [modifier, setModifier] = useState("Ctrl");
  const toggle = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLUListElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const items = () => [toggle.current!, ...drawer.current!.querySelectorAll<HTMLElement>("a, button")];
    items()[1]?.focus();
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      } else if (e.key === "Tab") {
        // Keep focus inside the drawer while it is open.
        const list = items();
        const index = list.indexOf(document.activeElement as HTMLElement);
        const next = (index + (e.shiftKey ? -1 : 1) + list.length) % list.length;
        e.preventDefault();
        list[next].focus();
      }
    };
    const wide = window.matchMedia("(min-width: 1140px)");
    const onWide = () => wide.matches && setOpen(false);
    document.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [open]);

  const openPalette = useCallback(() => {
    returnTo.current = document.activeElement as HTMLElement | null;
    setOpen(false);
    setSearching(true);
  }, []);

  const closePalette = useCallback((restoreFocus: boolean) => {
    setSearching(false);
    if (!restoreFocus) return;
    requestAnimationFrame(() => (returnTo.current?.isConnected ? returnTo.current : toggle.current)?.focus());
  }, []);

  // Ctrl+K, or ⌘K on a Mac, opens and closes the command menu from anywhere.
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setModifier("⌘");
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.key.toLowerCase() !== "k") return;
      e.preventDefault();
      if (document.querySelector(".palette")) closePalette(true);
      else openPalette();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openPalette, closePalette]);

  // Mark the section currently being read.
  useEffect(() => {
    if (pathname !== "/") return setActive(null);
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.isIntersecting && setActive(entry.target.id)),
      { rootMargin: "-42% 0px -56% 0px" },
    );
    for (const item of NAV) {
      const section = document.getElementById(sectionId(item.href));
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, [pathname]);

  // Slide the highlight under the active link.
  useEffect(() => {
    const list = nav.current;
    if (!list) return;
    const place = () => {
      const link = list.querySelector<HTMLElement>('[aria-current="location"]');
      list.style.setProperty("--x", `${link?.offsetLeft ?? 0}px`);
      list.style.setProperty("--w", `${link?.offsetWidth ?? 0}px`);
      list.toggleAttribute("data-active", !!link);
    };
    place();
    void document.fonts?.ready.then(place);
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [active]);

  const links = NAV.map((item) => (
    <li key={item.href}>
      <Link
        href={item.href}
        aria-current={active === sectionId(item.href) ? "location" : undefined}
        onClick={() => setOpen(false)}
      >
        {item.label}
      </Link>
    </li>
  ));

  const socials = (
    <>
      <a className="icon-btn" href={github} target="_blank" rel="noopener noreferrer" aria-label="GitHub">
        <Icon name="github" />
      </a>
      <a className="icon-btn" href={linkedin} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn">
        <Icon name="linkedin" />
      </a>
    </>
  );

  return (
    <header className="site-header">
      <div className="container header-row">
        <Link href="/#hero" className="brand">
          <span className="brand-mark" aria-hidden="true">
            OK
          </span>
          <span className="brand-name">Onkar Kulkarni</span>
        </Link>
        <nav aria-label="Primary" className="desktop-nav">
          <ul ref={nav}>
            {links}
            <li className="nav-indicator" aria-hidden="true" />
          </ul>
        </nav>
        <div className="header-actions">
          <button type="button" className="search-trigger bar-only" onClick={openPalette} aria-haspopup="dialog">
            <Icon name="search" size={18} />
            <span className="sr-only">Search the site</span>
            <kbd aria-hidden="true">{modifier} K</kbd>
          </button>
          <span className="bar-only">
            <ThemeToggle />
          </span>
          <span className="header-socials">{socials}</span>
          <a className="btn btn-primary btn-small" href={resumeUrl} rel="noopener noreferrer">
            Resume
            <span className="sr-only"> (download)</span>
          </a>
          <button
            ref={toggle}
            type="button"
            className="menu-toggle"
            aria-expanded={open}
            aria-controls="mobile-drawer"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            <Icon name={open ? "close" : "menu"} />
          </button>
        </div>
        <span className="header-progress" aria-hidden="true" />
      </div>
      {open && (
        <div id="mobile-drawer" ref={drawer} className="drawer">
          <nav aria-label="Mobile">
            <ul>{links}</ul>
          </nav>
          <div className="drawer-tools">
            <button type="button" className="search-trigger" onClick={openPalette} aria-haspopup="dialog">
              <Icon name="search" size={18} />
              Search the site
            </button>
            <ThemeToggle />
            {socials}
          </div>
        </div>
      )}
      {searching && <CommandPalette data={palette} onClose={closePalette} />}
    </header>
  );
}
