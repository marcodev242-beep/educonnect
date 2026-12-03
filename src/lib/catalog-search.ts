import type { Paper } from "../app/types";

const normalize = (value: string) => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .trim();

const levelAliases: Record<string, string[]> = {
  cepe: ["cm2", "cours moyen 2", "cours moyen deux"],
  bepc: ["3eme", "troisieme"],
  bac: ["terminale", "terminal"],
  college: ["6eme", "sixieme", "5eme", "cinquieme", "4eme", "quatrieme", "3eme", "troisieme"],
  lycee: ["2nde", "seconde", "1ere", "premiere", "terminale", "terminal"],
};

export const paperMatchesSearch = (paper: Paper, query: string) => {
  const term = normalize(query);
  if (!term) return true;

  const title = normalize(paper.title);
  const subject = normalize(paper.subject);
  const level = normalize(paper.level);
  if (title.includes(term) || subject.includes(term) || level.includes(term)) return true;

  return (levelAliases[term] || []).some(alias => level.includes(alias));
};
