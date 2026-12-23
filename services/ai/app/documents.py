"""Turns the site's content files into retrievable chunks.

Only public facts that are already rendered on the website are ingested.
Chunks follow the structure of the source: one per job, per project section
and per skill group.
"""

import json
from dataclasses import dataclass, field
from pathlib import Path

LEVELS = {
    "professional": "used in professional work",
    "project": "used in research or personal projects",
    "toolkit": "part of his toolkit, not claimed as professional experience",
}


@dataclass(frozen=True)
class Chunk:
    id: str
    title: str
    url: str
    text: str
    metadata: dict = field(default_factory=dict)


def _bullets(items: list[str]) -> str:
    return "\n".join(f"- {item}" for item in items)


def _chunk(chunk_id: str, title: str, url: str, lines: list[str], **metadata) -> Chunk:
    text = "\n".join(line for line in lines if line)
    return Chunk(chunk_id, title, url, f"{title}\n{text}", {**metadata, "source_url": url})


def _profile_chunks(data: dict) -> list[Chunk]:
    p, about = data["profile"], data["about"]
    name = p["name"]
    return [
        _chunk(
            "profile:overview",
            f"About {name}",
            "/#about",
            [
                p["headline"],
                p["statement"],
                p["summary"],
                f"Experience: {p['experienceSummary']}. Based in {p['location']}.",
                *about["paragraphs"],
            ],
            document_type="profile",
        ),
        _chunk(
            "profile:strengths",
            "Backend and AI strengths",
            "/#about",
            [
                "Backend strengths:\n" + _bullets(about["backendStrengths"]),
                "AI strengths:\n" + _bullets(about["aiStrengths"]),
                "Engineering interests:\n" + _bullets(about["interests"]),
            ],
            document_type="profile",
        ),
        _chunk(
            "profile:availability",
            "Availability and roles",
            "/#contact",
            [
                f"Availability: {p['availability']}. {name} can join immediately; there is no notice period to wait for.",
                p["openTo"],
                f"Location: {p['location']}.",
            ],
            document_type="availability",
        ),
        _chunk(
            "profile:contact",
            "Contact and resume",
            "/#contact",
            [
                f"How to contact {name}: email {p['email']}.",
                f"LinkedIn: {p['linkedin']}",
                f"GitHub: {p['github']}",
                "The resume can be downloaded from this website, and there is a contact form for hiring enquiries.",
            ],
            document_type="contact",
        ),
    ]


def _experience_chunks(data: dict) -> list[Chunk]:
    jobs = data["experience"]
    chunks = [
        _chunk(
            "experience:summary",
            "Work history summary",
            "/#experience",
            [f"{j['role']} at {j['company']}, {j['start']} to {j['end']} ({j['type']})." for j in jobs],
            document_type="experience",
            experience_category="summary",
        )
    ]
    for job in jobs:
        chunks.append(
            _chunk(
                f"experience:{job['id']}",
                f"{job['role']} at {job['company']}",
                "/#experience",
                [
                    f"{job['start']} to {job['end']}, {job['location']}. Type: {job['type']} experience.",
                    job["overview"],
                    "Work done:\n" + _bullets(job["achievements"]),
                    "Technologies: " + ", ".join(job["technologies"]),
                ],
                document_type="experience",
                company=job["company"],
                technology=job["technologies"],
                experience_category=job["type"],
            )
        )
    return chunks


def _project_chunks(data: dict) -> list[Chunk]:
    projects = data["projects"]
    featured = [p for p in projects if p.get("featured")]
    chunks = [
        _chunk(
            "projects:summary",
            "Featured and strongest projects",
            "/#projects",
            [f"{p['name']} ({p['category']}, {p['context']}): {p['short']}" for p in featured],
            document_type="project",
            project_name="all",
        )
    ]
    for p in projects:
        url = f"/projects/{p['slug']}"
        meta = dict(document_type="project", project_name=p["name"], project_slug=p["slug"], technology=p["stack"])
        sections = {
            "overview": [
                f"{p['category']}. {p['context']}.",
                p["short"],
                "Problem: " + p["problem"],
                p["overview"],
                "Technologies: " + ", ".join(p["stack"]),
                f"Code: {p['repo']}" if p.get("repo") else "The code is private.",
                f"Live demo: {p['demo']}" if p.get("demo") else "",
            ],
            "implementation": [
                "His contribution:\n" + _bullets(p["contribution"]),
                "How it works:\n" + _bullets(p["implementation"]),
                p.get("diagramNote") or "",
            ],
            "decisions": [
                "Technical decisions:\n" + _bullets(p["decisions"]),
                "Challenges:\n" + _bullets(p["challenges"]),
                "Results:\n" + _bullets(p["results"]),
                p["outcome"],
            ],
        }
        for section, lines in sections.items():
            chunks.append(_chunk(f"project:{p['slug']}:{section}", f"{p['name']} - {section}", url, lines, **meta))
    return chunks


def _other_chunks(data: dict) -> list[Chunk]:
    chunks = []
    for group in data["skills"]:
        lines = []
        for level, label in LEVELS.items():
            names = [item["name"] for item in group["items"] if item["level"] == level]
            if names:
                lines.append(f"{', '.join(names)}: {label}.")
        chunks.append(
            _chunk(
                f"skills:{group['group']}",
                f"Skills: {group['group']}",
                "/#skills",
                lines,
                document_type="skills",
                technology=[item["name"] for item in group["items"]],
            )
        )
    chunks.append(
        _chunk(
            "education",
            "Education and degrees",
            "/#education",
            [
                f"{e['degree']}, {e['school']}, {e['period']}, {e['grade']}. Coursework: {', '.join(e['coursework'])}."
                for e in data["education"]
            ],
            document_type="education",
        )
    )
    chunks.append(
        _chunk(
            "achievements",
            "Achievements, awards and certifications",
            "/#education",
            [f"{a['title']}: {a['detail']}" for a in data["achievements"]],
            document_type="achievement",
        )
    )
    return chunks


def parse_note(raw: str) -> tuple[dict, str]:
    meta: dict[str, str] = {}
    body = raw.replace("\r\n", "\n")
    if body.startswith("---\n"):
        header, _, body = body[4:].partition("\n---\n")
        for line in header.splitlines():
            key, sep, value = line.partition(":")
            if sep:
                meta[key.strip()] = value.strip().strip('"')
    return meta, body.strip()


def _note_chunks(notes_dir: Path) -> list[Chunk]:
    chunks = []
    for path in sorted(notes_dir.glob("*.md")):
        meta, body = parse_note(path.read_text(encoding="utf-8"))
        if meta.get("published") != "true":
            continue
        url = f"/notes/{path.stem}"
        sections: list[tuple[str, list[str]]] = [("Introduction", [])]
        in_code = False
        for line in body.splitlines():
            if line.startswith("```"):
                in_code = not in_code
            if line.startswith("## ") and not in_code:
                sections.append((line[3:].strip(), []))
            else:
                sections[-1][1].append(line)
        for index, (heading, lines) in enumerate(sections):
            if any(line.strip() for line in lines):
                chunks.append(
                    _chunk(
                        f"note:{path.stem}:{index}",
                        f"Engineering note: {meta.get('title', path.stem)} - {heading}",
                        url,
                        lines,
                        document_type="note",
                        experience_category="writing",
                    )
                )
    return chunks


def build_chunks(content_dir: Path) -> list[Chunk]:
    data = json.loads((content_dir / "portfolio.json").read_text(encoding="utf-8"))
    return [
        *_profile_chunks(data),
        *_experience_chunks(data),
        *_project_chunks(data),
        *_other_chunks(data),
        *_note_chunks(content_dir / "notes"),
    ]
