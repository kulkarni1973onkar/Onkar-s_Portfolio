import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import { ChatLauncher } from "@/components/ChatLauncher";
import { Header } from "@/components/Header";
import { achievements, education, profile } from "@/lib/content";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });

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

export const viewport: Viewport = { themeColor: "#0b1426" };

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
  return (
    <html lang="en" className={inter.variable} data-scroll-behavior="smooth">
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <Header resumeUrl={profile.resumeUrl} github={profile.github} linkedin={profile.linkedin} />
        <main id="main">{children}</main>
        <footer className="site-footer">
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
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      </body>
    </html>
  );
}
