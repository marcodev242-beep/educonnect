import type { CatalogClass, CatalogSubject } from "../app/types";

export const filterSubjectsForClass = (
  classId: string,
  classes: CatalogClass[],
  subjects: CatalogSubject[],
): CatalogSubject[] => {
  if (!classId) return subjects;

  const selectedClass = classes.find(item => item.id_classe === classId);
  if (!selectedClass) return [];

  const allowedSubjectIds = new Set(selectedClass.subject_ids);
  return subjects.filter(subject => allowedSubjectIds.has(subject.id_matiere));
};
