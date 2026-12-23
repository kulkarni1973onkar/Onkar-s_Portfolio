"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { NAV } from "@/lib/site";
import { Icon } from "./Icon";

export function Header({ resumeUrl, github, linkedin }: { resumeUrl: string; github: string; linkedin: string }) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const items = () => [toggle.current!, ...drawer.current!.querySelectorAll<HTMLElement>("a")];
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

  const links = NAV.map((item) => (
    <li key={item.href}>
      <Link href={item.href} onClick={() => setOpen(false)}>
        {item.label}
      </Link>
    </li>
  ));

  const socials = (
    <>
      <a className="icon-link" href={github} target="_blank" rel="noopener noreferrer" aria-label="GitHub">
        <Icon name="github" />
      </a>
      <a className="icon-link" href={linkedin} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn">
        <Icon name="linkedin" />
      </a>
    </>
  );

  return (
    <header className="site-header">
      <div className="container header-row">
        <Link href="/#hero" className="brand">
          Onkar Kulkarni
        </Link>
        <nav aria-label="Primary" className="desktop-nav">
          <ul>{links}</ul>
        </nav>
        <div className="header-actions">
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
      </div>
      {open && (
        <div id="mobile-drawer" ref={drawer} className="drawer">
          <nav aria-label="Mobile">
            <ul>{links}</ul>
          </nav>
          <div className="drawer-socials">{socials}</div>
        </div>
      )}
    </header>
  );
}
