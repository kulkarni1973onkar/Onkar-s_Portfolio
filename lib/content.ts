import data from "@/content/portfolio.json";

export type SkillLevel = "professional" | "project" | "toolkit";

export interface Project {
  slug: string;
  name: string;
  category: string;
  context: string;
  featured: boolean;
  short: string;
  outcome: string;
  stack: string[];
  repo: string | null;
  repoLabel?: string;
  demo: string | null;
  problem: string;
  overview: string;
  contribution: string[];
  diagramNote: string | null;
  diagram: { title: string; nodes: string[] }[];
  implementation: string[];
  decisions: string[];
  challenges: string[];
  results: string[];
}

export const profile = data.profile;
export const about = data.about;
/** Headline figures. Each one restates a bullet of the experience entry it names. */
export const highlights = data.highlights;
export const experience = data.experience;
export const projects = data.projects as Project[];
export const skills = data.skills as { group: string; items: { name: string; level: SkillLevel }[] }[];
export const education = data.education;
export const achievements = data.achievements;

export const getProject = (slug: string) => projects.find((p) => p.slug === slug);
