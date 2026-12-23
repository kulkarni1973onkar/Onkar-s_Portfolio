export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://onkarportfolio-six.vercel.app").replace(/\/$/, "");

export const NAV = [
  { label: "Home", href: "/#hero" },
  { label: "About", href: "/#about" },
  { label: "Experience", href: "/#experience" },
  { label: "Projects", href: "/#projects" },
  { label: "Skills", href: "/#skills" },
  { label: "Engineering Notes", href: "/#notes" },
  { label: "Education", href: "/#education" },
  { label: "Contact", href: "/#contact" },
];
