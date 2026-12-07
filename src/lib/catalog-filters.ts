import type { CatalogClass, CatalogSubject } from "../app/types";

const SUBJECTS_BY_CYCLE: Record<string, readonly string[]> = {
  "Lycée général": [
    "francais",
    "anglais",
    "espagnol",
    "mathematiques_generales",
    "physique_chimie",
    "svt",
    "histoire_geographie",
    "education_civique",
    "education_physique",
    "sciences_economiques",
    "philosophie",
    "informatique",
  ],
  "Lycée technique": [
    "francais",
    "anglais",
    "mathematiques_techniques",
    "physique_appliquee",
    "informatique_technique",
    "electronique",
    "mecanique",
    "electrotechnique",
    "dessin_industriel",
    "technologie_industrielle",
    "gestion",
    "comptabilite",
    "education_physique",
  ],
};

const COLLEGE_SUBJECTS = [
  "francais",
  "anglais",
  "mathematiques_generales",
  "physique_chimie",
  "svt",
  "histoire_geographie",
  "education_civique",
  "education_physique",
  "informatique",
];

export const filterSubjectsForClass = (
  classId: string,
  classes: CatalogClass[],
  subjects: CatalogSubject[],
): CatalogSubject[] => {
  if (!classId) return subjects;

  const selectedClass = classes.find(item => item.id_classe === classId);
  if (!selectedClass) return subjects;

  const allowedSubjects = SUBJECTS_BY_CYCLE[selectedClass.cycle] || COLLEGE_SUBJECTS;
  return subjects.filter(subject => allowedSubjects.includes(subject.id_matiere));
};
