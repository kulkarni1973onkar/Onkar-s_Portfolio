import Image from "next/image";
import Link from "next/link";
import { OpenChatButton } from "@/components/ChatLauncher";
import { ContactForm } from "@/components/ContactForm";
import { ProjectCard } from "@/components/ProjectCard";
import { about, achievements, education, experience, profile, projects, skills } from "@/lib/content";
import { getNotes } from "@/lib/notes";

function Heading({ id, eyebrow, title }: { id: string; eyebrow: string; title: string }) {
  return (
    <header className="section-head">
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

function Role({ job }: { job: (typeof experience)[number] }) {
  return (
    <li className="role">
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
      </article>
    </li>
  );
}

const LEVELS = { professional: "Used professionally", project: "Research and projects", toolkit: "Also in my toolkit" } as const;

export default function Home() {
  const notes = getNotes();
  return (
    <>
      <section id="hero" className="hero" aria-labelledby="hero-title">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1 id="hero-title">{profile.name}</h1>
            <p className="hero-role">{profile.headline}</p>
            <p className="hero-statement">{profile.statement}</p>
            <p className="hero-summary">{profile.summary}</p>
            <ul className="status" aria-label="Availability">
              <li>Based in Pune, India</li>
              <li>Open to opportunities</li>
              <li>{profile.availability}</li>
            </ul>
            <div className="actions">
              <Link className="btn btn-primary" href="/#projects">View projects</Link>
              <a className="btn" href={profile.resumeUrl} rel="noopener noreferrer">Download resume</a>
              <Link className="btn" href="/#contact">Contact me</Link>
            </div>
            <OpenChatButton className="text-button">Explore my AI assistant →</OpenChatButton>
          </div>
          <div className="hero-visual">
            <Image
              src={profile.photo}
              alt="Portrait of Onkar Kulkarni in a dark checked blazer and white shirt"
              width={417}
              height={519}
              priority
              sizes="(max-width: 900px) 60vw, 420px"
            />
          </div>
        </div>
      </section>

      <section id="about" className="section" aria-labelledby="about-title">
        <div className="container">
          <Heading id="about-title" eyebrow="About" title="Backend first, with practical AI" />
          <div className="split">
            <div className="prose">
              {about.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
              <p className="callout">
                {profile.experienceSummary} · M.S. Computer Science, SUNY New Paltz · {profile.availability}. {profile.openTo}
              </p>
            </div>
            <div className="stack">
              <div className="card">
                <h3>Core interests</h3>
                <List items={about.interests} />
              </div>
              <div className="card">
                <h3>Backend strengths</h3>
                <List items={about.backendStrengths} />
              </div>
              <div className="card">
                <h3>AI engineering strengths</h3>
                <List items={about.aiStrengths} />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="experience" className="section dark" aria-labelledby="experience-title">
        <div className="container">
          <Heading id="experience-title" eyebrow="Experience" title="Professional experience" />
          <ol className="timeline">
            {experience.filter((j) => j.type === "professional").map((job) => (
              <Role key={job.id} job={job} />
            ))}
          </ol>
          <h3 className="subhead">Research experience</h3>
          <ol className="timeline">
            {experience.filter((j) => j.type === "research").map((job) => (
              <Role key={job.id} job={job} />
            ))}
          </ol>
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

      <section id="skills" className="section dark" aria-labelledby="skills-title">
        <div className="container">
          <Heading id="skills-title" eyebrow="Skills" title="Technical skills" />
          <div className="grid three">
            {skills.map((group) => (
              <div key={group.group} className="card">
                <h3>{group.group}</h3>
                {(Object.keys(LEVELS) as (keyof typeof LEVELS)[]).map((level) => {
                  const items = group.items.filter((s) => s.level === level);
                  if (!items.length) return null;
                  return (
                    <div key={level} className="skill-level">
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
              <article key={n.slug} className="card">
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
              <article key={e.degree} className="card">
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
              <li key={a.title}>
                <strong>{a.title}</strong>
                <span>{a.detail}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="contact" className="section dark" aria-labelledby="contact-title">
        <div className="container">
          <Heading id="contact-title" eyebrow="Contact" title="Hiring for a Backend or AI Engineering role? Let's connect." />
          <div className="split">
            <div>
              <dl className="contact-list">
                <dt>Email</dt>
                <dd><a href={`mailto:${profile.email}`}>{profile.email}</a></dd>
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
            <ContactForm email={profile.email} />
          </div>
        </div>
      </section>
    </>
  );
}
