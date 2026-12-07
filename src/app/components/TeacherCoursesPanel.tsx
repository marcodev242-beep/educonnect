import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BookOpen, Plus } from "lucide-react";
import { apiUrl } from "../../lib/api";
import { filterSubjectsForClass } from "../../lib/catalog-filters";
import type { CatalogClass, CatalogSubject, CourseSummary } from "../types";

type LessonDraft = {
  id: string;
  title: string;
  content: string;
  videoUrl: string;
  file: File | null;
};

type CourseDraft = {
  title: string;
  description: string;
  classId: string;
  subjectId: string;
  lessons: LessonDraft[];
};

let nextLessonId = 0;

const createLesson = (index: number): LessonDraft => ({
  id: `lesson-${++nextLessonId}`,
  title: `Leçon ${index}`,
  content: "",
  videoUrl: "",
  file: null,
});

const createCourseDraft = (): CourseDraft => ({
  title: "",
  description: "",
  classId: "",
  subjectId: "",
  lessons: [createLesson(1)],
});

const fetchTeacherCourses = async (signal?: AbortSignal): Promise<CourseSummary[]> => {
  const response = await fetch(apiUrl("/api/teacher/courses"), {
    credentials: "include",
    signal,
  });
  const data = await response.json() as { courses?: CourseSummary[]; error?: string };
  if (!response.ok) throw new Error(data.error || "Impossible de charger vos cours.");
  return data.courses || [];
};

export function TeacherCoursesPanel({
  classes,
  subjects,
}: {
  classes: CatalogClass[];
  subjects: CatalogSubject[];
}) {
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"list" | "create">("list");
  const [draft, setDraft] = useState<CourseDraft>(createCourseDraft);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  const lessonSubjects = useMemo(
    () => filterSubjectsForClass(draft.classId, classes, subjects),
    [draft.classId, classes, subjects],
  );

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    fetchTeacherCourses(controller.signal)
      .then(setCourses)
      .catch(loadError => {
        if (!controller.signal.aborted) {
          setError(loadError instanceof Error ? loadError.message : "Impossible de charger vos cours.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const updateLesson = (lessonId: string, values: Partial<LessonDraft>) => {
    setDraft(current => ({
      ...current,
      lessons: current.lessons.map(lesson => lesson.id === lessonId ? { ...lesson, ...values } : lesson),
    }));
    setError("");
    setSuccess("");
  };

  const submitCourse = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!draft.title.trim() || !draft.classId || !draft.subjectId) {
      setError("Renseignez le titre, le niveau et la matière.");
      return;
    }
    if (draft.lessons.some(lesson => !lesson.title.trim())) {
      setError("Chaque leçon doit avoir un titre.");
      return;
    }
    if (draft.lessons.some(lesson => !lesson.content.trim() && !lesson.videoUrl.trim() && !lesson.file)) {
      setError("Ajoutez du texte, un PDF ou un lien vidéo à chaque leçon.");
      return;
    }
    if (draft.lessons.some(lesson => lesson.videoUrl.trim() && !/^https:\/\//i.test(lesson.videoUrl.trim()))) {
      setError("Les liens vidéo doivent commencer par https://.");
      return;
    }

    setSaving(true);
    try {
      const lessonFiles: File[] = [];
      const lessons = draft.lessons.map(lesson => {
        const fileIndex = lesson.file ? lessonFiles.push(lesson.file) - 1 : null;
        return {
          title: lesson.title.trim(),
          content: lesson.content.trim(),
          videoUrl: lesson.videoUrl.trim(),
          fileIndex,
        };
      });
      const formData = new FormData();
      formData.append("course", JSON.stringify({
        title: draft.title.trim(),
        description: draft.description.trim(),
        classId: draft.classId,
        subjectId: draft.subjectId,
        lessons,
      }));
      lessonFiles.forEach(file => formData.append("lessonFiles", file));

      const response = await fetch(apiUrl("/api/teacher/courses"), {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const data = await response.json() as { course?: CourseSummary; error?: string };
      if (!response.ok) throw new Error(data.error || "Impossible de publier le cours.");
      const createdCourse = data.course;
      if (!createdCourse) throw new Error("Le serveur n’a pas confirmé la création du cours.");

      setCourses(current => [createdCourse, ...current]);
      setDraft(createCourseDraft());
      setMode("list");
      setSuccess("Cours publié. Les élèves peuvent maintenant le consulter.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Impossible de publier le cours.");
    } finally {
      setSaving(false);
    }
  };

  if (mode === "create") {
    return (
      <section className="space-y-5 rounded-[26px] border border-white/70 bg-white/90 p-4 shadow-[0_18px_50px_rgba(15,23,42,0.08)] backdrop-blur-xl sm:p-6">
        <header className="flex items-start gap-3">
          <button type="button" onClick={() => { setMode("list"); setError(""); }} aria-label="Retour aux cours" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-slate-600 transition hover:bg-emerald-50 hover:text-emerald-800">
            <ArrowLeft size={19} />
          </button>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-black text-slate-900">Créer un cours</h2>
            <p className="mt-1 text-xs text-slate-500">Après publication, le cours sera immédiatement visible dans l’Explorateur.</p>
          </div>
        </header>

        <form onSubmit={event => void submitCourse(event)} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-bold text-slate-600 sm:col-span-2">
              Titre du cours
              <input
                required
                maxLength={160}
                value={draft.title}
                onChange={event => setDraft(current => ({ ...current, title: event.target.value }))}
                placeholder="Ex. Les fractions et leurs opérations"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </label>
            <label className="block text-xs font-bold text-slate-600 sm:col-span-2">
              Présentation
              <textarea
                maxLength={2000}
                rows={3}
                value={draft.description}
                onChange={event => setDraft(current => ({ ...current, description: event.target.value }))}
                placeholder="Décrivez les notions abordées dans ce cours."
                className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </label>
            <label className="block text-xs font-bold text-slate-600">
              Niveau
              <select
                required
                value={draft.classId}
                onChange={event => setDraft(current => ({ ...current, classId: event.target.value, subjectId: "" }))}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              >
                <option value="">Choisir un niveau</option>
                {classes.map(item => <option key={item.id_classe} value={item.id_classe}>{item.nom_classe}</option>)}
              </select>
            </label>
            <label className="block text-xs font-bold text-slate-600">
              Matière
              <select
                required
                value={draft.subjectId}
                onChange={event => setDraft(current => ({ ...current, subjectId: event.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              >
                <option value="">Choisir une matière</option>
                {lessonSubjects.map(item => <option key={item.id_matiere} value={item.id_matiere}>{item.nom_matiere}</option>)}
              </select>
            </label>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-black text-slate-900">Leçons / chapitres</h3>
                <p className="mt-1 text-xs text-slate-500">Chaque leçon peut contenir du texte, un PDF ou un lien vidéo.</p>
              </div>
              <button
                type="button"
                disabled={draft.lessons.length >= 10}
                onClick={() => setDraft(current => ({ ...current, lessons: [...current.lessons, createLesson(current.lessons.length + 1)] }))}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 px-3 py-2 text-xs font-black text-emerald-800 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus size={15} /> Ajouter une leçon
              </button>
            </div>

            {draft.lessons.map((lesson, index) => (
              <article key={lesson.id} className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-black uppercase tracking-wider text-emerald-800">Leçon {index + 1}</p>
                  {draft.lessons.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setDraft(current => ({ ...current, lessons: current.lessons.filter(item => item.id !== lesson.id) }))}
                      className="text-xs font-bold text-rose-600 hover:text-rose-700"
                    >
                      Retirer
                    </button>
                  )}
                </div>
                <label className="block text-xs font-bold text-slate-600">
                  Titre de la leçon
                  <input
                    required
                    maxLength={160}
                    value={lesson.title}
                    onChange={event => updateLesson(lesson.id, { title: event.target.value })}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-600">
                  Contenu de la leçon
                  <textarea
                    rows={5}
                    maxLength={50000}
                    value={lesson.content}
                    onChange={event => updateLesson(lesson.id, { content: event.target.value })}
                    placeholder="Écrivez le contenu pédagogique de cette leçon."
                    className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                  />
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-xs font-bold text-slate-600">
                    Lien vidéo (HTTPS)
                    <input
                      type="url"
                      value={lesson.videoUrl}
                      onChange={event => updateLesson(lesson.id, { videoUrl: event.target.value })}
                      placeholder="https://..."
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                    />
                  </label>
                  <label className="block text-xs font-bold text-slate-600">
                    Document PDF (10 Mo maximum)
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      onChange={event => updateLesson(lesson.id, { file: event.target.files?.[0] || null })}
                      className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:text-xs file:font-bold file:text-emerald-800"
                    />
                    {lesson.file && <span className="mt-1 block truncate text-[11px] text-slate-500">{lesson.file.name}</span>}
                  </label>
                </div>
              </article>
            ))}
          </div>

          {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2.5 text-sm font-semibold text-rose-700">{error}</p>}
          <button type="submit" disabled={saving} className="w-full rounded-xl bg-emerald-700 px-4 py-3.5 text-sm font-black text-white transition hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60">
            {saving ? "Publication en cours…" : "Publier le cours"}
          </button>
        </form>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-slate-900">Mes cours</h2>
          <p className="mt-1 text-xs text-slate-500">Créez des cours et des leçons pour les élèves.</p>
        </div>
        <button type="button" onClick={() => { setMode("create"); setError(""); setSuccess(""); }} className="inline-flex items-center gap-2 rounded-full bg-emerald-700 px-4 py-2.5 text-xs font-black text-white transition hover:bg-emerald-800">
          <Plus size={15} /> Nouveau cours
        </button>
      </header>

      {success && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{success}</p>}
      {error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">{error}</p>}

      {loading ? (
        <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center text-sm font-semibold text-slate-500">Chargement de vos cours…</div>
      ) : courses.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {courses.map(course => (
            <article key={course.id} className="rounded-2xl border border-white/70 bg-white/90 p-4 shadow-[0_12px_30px_rgba(15,23,42,0.06)]">
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-800"><BookOpen size={20} /></span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-black text-slate-900">{course.title}</h3>
                  <p className="mt-1 text-xs font-semibold text-slate-500">{course.level} · {course.subject}</p>
                  <p className="mt-2 line-clamp-2 text-sm leading-5 text-slate-600">{course.description || "Aucune présentation."}</p>
                  <p className="mt-3 text-xs font-bold text-emerald-800">{course.lessonCount} leçon{course.lessonCount === 1 ? "" : "s"} · Publié</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-[24px] border border-dashed border-slate-200 bg-white/80 px-5 py-10 text-center">
          <BookOpen size={32} className="mx-auto text-emerald-700" />
          <p className="mt-3 text-sm font-black text-slate-800">Aucun cours publié</p>
          <p className="mt-1 text-xs text-slate-500">Votre premier cours sera visible aux élèves dès sa publication.</p>
          <button type="button" onClick={() => setMode("create")} className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-700 px-4 py-2.5 text-xs font-black text-white">
            <Plus size={14} /> Créer un cours
          </button>
        </div>
      )}
    </section>
  );
}
