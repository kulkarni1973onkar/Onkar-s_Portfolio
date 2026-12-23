import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { ChatLauncher } from "@/components/ChatLauncher";
import { Effects } from "@/components/Effects";
import { Header } from "@/components/Header";
import { achievements, education, profile, projects } from "@/lib/content";
import { getNotes } from "@/lib/notes";
import { SITE_URL } from "@/lib/site";
import { BOOT_SCRIPT } from "@/lib/theme";
import "./globals.css";

const sans = Geist({ subsets: ["latin"], display: "swap", variable: "--font-sans" });
const mono = Geist_Mono({ subsets: ["latin"], display: "swap", variable: "--font-mono" });

const title = "Onkar Kulkarni — Backend Engineer | Java, Spring Boot & AI";
const description =
  "Backend software engineer in Pune, India. Java, Spring Boot, microservices, distributed systems, Python, RAG and LLM integration. Immediate joiner.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: title, template: "%s | Onkar Kulkarni" },
  description,
  authors: [{ name: profile.name }],
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: profile.name, title, description, url: "/", locale: "en_IN" },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f7f3" },
    { media: "(prefers-color-scheme: dark)", color: "#070b14" },
  ],
};

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.name,
    jobTitle: "Backend Software Engineer",
    url: SITE_URL,
    email: `mailto:${profile.email}`,
    address: { "@type": "PostalAddress", addressLocality: "Pune", addressRegion: "Maharashtra", addressCountry: "IN" },
    sameAs: [profile.github, profile.linkedin],
    alumniOf: education.map((e) => ({ "@type": "CollegeOrUniversity", name: e.school })),
    award: achievements.slice(0, 1).map((a) => a.title),
    knowsAbout: ["Java", "Spring Boot", "Microservices", "Distributed Systems", "Python", "Retrieval-Augmented Generation"],
  },
  { "@context": "https://schema.org", "@type": "WebSite", name: `${profile.name} — Portfolio`, url: SITE_URL },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const palette = {
    projects: projects.map(({ slug, name }) => ({ slug, name })),
    notes: getNotes().map(({ slug, title }) => ({ slug, title })),
    email: profile.email,
    github: profile.github,
    linkedin: profile.linkedin,
    resumeUrl: profile.resumeUrl,
  };
  return (
    // The boot script sets the theme and motion attributes on <html> before React starts.
    <html lang="en" className={`${sans.variable} ${mono.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      </head>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <Header palette={palette} />
        <main id="main">{children}</main>
        <footer className="site-footer ink">
          <div className="container footer-row">
            <p>
              © {new Date().getFullYear()} {profile.name}
            </p>
            <ul>
              <li>
                <a href={profile.github} target="_blank" rel="noopener noreferrer">GitHub</a>
              </li>
              <li>
                <a href={profile.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
              </li>
              <li>
                <a href={profile.resumeUrl} rel="noopener noreferrer">Resume</a>
              </li>
              <li>
                <Link href="/assistant">How the assistant works</Link>
              </li>
            </ul>
          </div>
        </footer>
        <ChatLauncher email={profile.email} />
        <Effects />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      </body>
    </html>
  );
}
