import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { AskButton } from "@/components/ChatLauncher";
import { ContactForm } from "@/components/ContactForm";
import { CopyButton } from "@/components/CopyButton";
import { HeroPrompt } from "@/components/HeroPrompt";
import { Icon, type IconName } from "@/components/Icon";
import { ProjectCard } from "@/components/ProjectCard";
import { about, achievements, education, experience, highlights, profile, projects, skills } from "@/lib/content";
import { getNotes } from "@/lib/notes";

function Heading({ id, eyebrow, title }: { id: string; eyebrow: string; title: string }) {
  return (
    <header className="section-head" data-reveal>
      <p className="eyebrow">{eyebrow}</p>
      <h2 id={id}>{title}</h2>
    </header>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="ticks">
      {items.map((i) => (
        <li key={i}>{i}</li>
      ))}
    </ul>
  );
}

function Strength({ icon, title, items }: { icon: IconName; title: string; items: string[] }) {
  return (
    <div className="card" data-reveal>
      <span className="card-icon" aria-hidden="true">
        <Icon name={icon} size={18} />
      </span>
      <h3>{title}</h3>
      <List items={items} />
    </div>
  );
}

const companyName = (company: string) => company.split(" (")[0];

function Role({ job }: { job: (typeof experience)[number] }) {
  return (
    <li className={`role${job.end === "Present" ? " current" : ""}`} data-reveal>
      <div className="role-when">
        <p>
          {job.start} – {job.end}
        </p>
        <p>{job.location}</p>
      </div>
      <article className="role-body">
        <h3>
          {job.role} <span>· {job.company}</span>
        </h3>
        <p>{job.overview}</p>
        <List items={job.achievements} />
        <ul className="badges" aria-label={`Technologies used at ${job.company}`}>
          {job.technologies.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <AskButton
          question={`What did Onkar do as ${job.role} at ${companyName(job.company)}?`}
          about={`this role at ${companyName(job.company)}`}
        />
      </article>
    </li>
  );
}

function Timeline({ type }: { type: string }) {
  return (
    <div className="timeline-wrap">
      <span className="rail" aria-hidden="true">
        <i />
      </span>
      <ol className="timeline">
        {experience.filter((j) => j.type === type).map((job) => (
          <Role key={job.id} job={job} />
        ))}
      </ol>
    </div>
  );
}

const LEVELS = { professional: "Used professionally", project: "Research and projects", toolkit: "Also in my toolkit" } as const;

export default function Home() {
  const notes = getNotes();
  const current = experience.find((job) => job.end === "Present");
  // Technologies used at work, for the moving strip under the hero. The Skills section lists them properly.
  const workStack = skills.flatMap((g) => g.items.filter((s) => s.level === "professional").map((s) => s.name));
  return (
    <>
      <section id="hero" className="hero" aria-labelledby="hero-title">
        <div className="hero-bg" aria-hidden="true">
          <div className="grid-lines" />
          <div className="orb a" />
          <div className="orb b" />
        </div>
        <div className="container hero-grid">
          <div className="hero-copy">
            <ul className="status" aria-label="Availability">
              <li>Based in Pune, India</li>
              <li>Open to opportunities</li>
              <li>{profile.availability}</li>
            </ul>
            <h1 id="hero-title">
              {profile.name.split(" ").flatMap((word, i) => [
                i > 0 && " ",
                <span key={word} className="word">
                  <span style={{ "--n": i } as CSSProperties}>{word}</span>
                </span>,
              ])}
            </h1>
            <p className="hero-role">{profile.headline}</p>
            <p className="hero-statement">{profile.statement}</p>
            <p className="hero-summary">{profile.summary}</p>
            <div className="actions">
              <Link className="btn btn-primary" href="/#projects">View projects</Link>
              <a className="btn" href={profile.resumeUrl} rel="noopener noreferrer">Download resume</a>
              <Link className="btn" href="/#contact">Contact me</Link>
            </div>
            <HeroPrompt />
          </div>
          <div className="hero-visual">
            <div className="portrait">
              <Image
                src={profile.photo}
                alt="Portrait of Onkar Kulkarni in a dark checked blazer and white shirt"
                width={417}
                height={519}
                priority
                sizes="(max-width: 900px) 60vw, 380px"
              />
            </div>
            {current && (
              <p className="float-card now">
                <span>Currently</span> <strong>{current.role}</strong> {companyName(current.company)}
              </p>
            )}
            <div className="float-card console" aria-hidden="true">
              <small>request path</small>
              <div className="pipeline">
                {["REST API", "Kafka", "PostgreSQL"].map((t, i) => (
                  <span key={t} className="node" style={{ "--n": i } as CSSProperties}>
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="container">
          <ul className="stats" aria-label="Results from my work">
            {highlights.map((h) => (
              <li key={h.label} className="stat" data-reveal>
                <p className="stat-value" data-count>{h.value}</p>
                <p className="stat-label">{h.label}</p>
                <p className="stat-source">
                  {h.detail} · {h.source}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="marquee" aria-hidden="true">
        {[0, 1].map((copy) => (
          <ul key={copy}>
            {workStack.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        ))}
      </div>

      <section id="about" className="section" aria-labelledby="about-title">
        <div className="container">
          <Heading id="about-title" eyebrow="About" title="Backend first, with practical AI" />
          <div className="split">
            <div className="prose" data-reveal>
              {about.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
              <p className="callout">
                {profile.experienceSummary} · M.S. Computer Science, SUNY New Paltz · {profile.availability}. {profile.openTo}
              </p>
            </div>
            <div className="stack">
              <Strength icon="compass" title="Core interests" items={about.interests} />
              <Strength icon="server" title="Backend strengths" items={about.backendStrengths} />
              <Strength icon="sparkle" title="AI engineering strengths" items={about.aiStrengths} />
            </div>
          </div>
        </div>
      </section>

      <section id="experience" className="section alt" aria-labelledby="experience-title">
        <div className="container">
          <Heading id="experience-title" eyebrow="Experience" title="Professional experience" />
          <Timeline type="professional" />
          <h3 className="subhead">Research experience</h3>
          <Timeline type="research" />
        </div>
      </section>

      <section id="projects" className="section" aria-labelledby="projects-title">
        <div className="container">
          <Heading id="projects-title" eyebrow="Projects" title="Engineering case studies" />
          <div className="grid two">
            {projects.filter((p) => p.featured).map((p) => (
              <ProjectCard key={p.slug} project={p} />
            ))}
          </div>
          <h3 className="subhead">More projects</h3>
          <div className="grid two">
            {projects.filter((p) => !p.featured).map((p) => (
              <ProjectCard key={p.slug} project={p} />
            ))}
          </div>
        </div>
      </section>

      <section id="skills" className="section alt" aria-labelledby="skills-title">
        <div className="container">
          <Heading id="skills-title" eyebrow="Skills" title="Technical skills" />
          <div className="grid three">
            {skills.map((group) => (
              <div key={group.group} className="card" data-reveal>
                <h3>{group.group}</h3>
                {(Object.keys(LEVELS) as (keyof typeof LEVELS)[]).map((level) => {
                  const items = group.items.filter((s) => s.level === level);
                  if (!items.length) return null;
                  return (
                    <div key={level} className={`skill-level ${level}`}>
                      <p className="meta">{LEVELS[level]}</p>
                      <ul className="badges">
                        {items.map((s) => (
                          <li key={s.name}>{s.name}</li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="notes" className="section" aria-labelledby="notes-title">
        <div className="container">
          <Heading id="notes-title" eyebrow="Writing" title="Engineering notes" />
          <div className="grid two">
            {notes.map((n) => (
              <article key={n.slug} className="card note-card" data-reveal>
                <p className="meta">
                  {n.category} · {n.minutes} min read
                </p>
                <h3>
                  <Link href={`/notes/${n.slug}`}>{n.title}</Link>
                </h3>
                <p>{n.description}</p>
              </article>
            ))}
          </div>
          <p>
            <Link className="arrow-link" href="/notes">All notes</Link>
          </p>
        </div>
      </section>

      <section id="education" className="section alt" aria-labelledby="education-title">
        <div className="container">
          <Heading id="education-title" eyebrow="Education" title="Education and achievements" />
          <div className="grid two">
            {education.map((e) => (
              <article key={e.degree} className="card" data-reveal>
                <p className="meta">{e.period} · {e.grade}</p>
                <h3>{e.degree}</h3>
                <p>{e.school}</p>
                <ul className="badges" aria-label="Coursework">
                  {e.coursework.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
          <h3 className="subhead">Achievements and certifications</h3>
          <ul className="achievements">
            {achievements.map((a) => (
              <li key={a.title} data-reveal>
                <strong>{a.title}</strong>
                <span>{a.detail}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="contact" className="section ink contact" aria-labelledby="contact-title">
        <div className="contact-bg" aria-hidden="true">
          <div className="orb a" />
          <div className="orb b" />
        </div>
        <div className="container">
          <Heading id="contact-title" eyebrow="Contact" title="Hiring for a Backend or AI Engineering role? Let's connect." />
          <div className="split">
            <div data-reveal>
              <dl className="contact-list">
                <dt>Email</dt>
                <dd>
                  <a href={`mailto:${profile.email}`}>{profile.email}</a>
                  <CopyButton value={profile.email} what="email address" />
                </dd>
                <dt>LinkedIn</dt>
                <dd><a href={profile.linkedin} target="_blank" rel="noopener noreferrer">{profile.linkedin.replace(/^https:\/\/www\.|\/$/g, "")}</a></dd>
                <dt>GitHub</dt>
                <dd><a href={profile.github} target="_blank" rel="noopener noreferrer">github.com/kulkarni1973onkar</a></dd>
                <dt>Portfolio</dt>
                <dd><Link href="/">onkarportfolio-six.vercel.app</Link></dd>
                <dt>Location</dt>
                <dd>{profile.location}</dd>
                <dt>Availability</dt>
                <dd>{profile.availability}</dd>
              </dl>
              <a className="btn btn-primary" href={profile.resumeUrl} rel="noopener noreferrer">Download resume</a>
            </div>
            <div data-reveal>
              <ContactForm email={profile.email} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
