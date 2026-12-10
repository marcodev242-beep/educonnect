import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BookOpen, Download, ExternalLink, GraduationCap, Video } from "lucide-react";
import { apiUrl } from "../../lib/api";
import type { Course, CourseSummary } from "../types";

export function CourseCatalog({ search }: { search: string }) {
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [selectedLevel, setSelectedLevel] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");
  const [detailError, setDetailError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch(apiUrl("/api/courses"), { signal: controller.signal })
      .then(async response => {
        const data = await response.json() as { courses?: CourseSummary[]; error?: string };
        if (!response.ok) throw new Error(data.error || "Impossible de charger les cours.");
        return data.courses || [];
      })
      .then(setCourses)
      .catch(loadError => {
        if (!controller.signal.aborted) {
          setError(loadError instanceof Error ? loadError.message : "Impossible de charger les cours.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setSelectedCourse(null);
      setDetailError("");
      return;
    }

    const controller = new AbortController();
    setDetailLoading(true);
    setSelectedCourse(null);
    setDetailError("");
    fetch(apiUrl(`/api/courses/${encodeURIComponent(selectedId)}`), { signal: controller.signal })
      .then(async response => {
        const data = await response.json() as { course?: Course; error?: string };
        if (!response.ok) throw new Error(data.error || "Impossible de charger ce cours.");
        if (!data.course) throw new Error("Le cours demandé est introuvable.");
        return data.course;
      })
      .then(setSelectedCourse)
      .catch(loadError => {
        if (!controller.signal.aborted) {
          setDetailError(loadError instanceof Error ? loadError.message : "Impossible de charger ce cours.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false);
      });
    return () => controller.abort();
  }, [selectedId]);

  const levels = useMemo(
    () => Array.from(new Set(courses.map(course => course.level))).sort((a, b) => a.localeCompare(b, "fr")),
    [courses],
  );
  const subjects = useMemo(
    () => Array.from(new Set(courses.map(course => course.subject))).sort((a, b) => a.localeCompare(b, "fr")),
    [courses],
  );
  const filteredCourses = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("fr");
    return courses.filter(course =>
      (!selectedLevel || course.level === selectedLevel)
      && (!selectedSubject || course.subject === selectedSubject)
      && (!query || [course.title, course.description, course.level, course.subject, course.teacher]
        .join(" ")
        .toLocaleLowerCase("fr")
        .includes(query)),
    );
  }, [courses, search, selectedLevel, selectedSubject]);

  if (selectedId) {
    return (
      <section className="space-y-4">
        <button type="button" onClick={() => setSelectedId(null)} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-emerald-800 shadow-sm transition hover:bg-emerald-50">
          <ArrowLeft size={15} /> Tous les cours
        </button>
        {detailLoading && <div className="rounded-2xl bg-white p-8 text-center text-sm font-semibold text-slate-500">Chargement du cours…</div>}
        {detailError && <p role="alert" className="rounded-2xl bg-rose-50 p-4 text-sm font-semibold text-rose-700">{detailError}</p>}
        {selectedCourse && (
          <>
            <header className="rounded-[26px] border border-emerald-100 bg-gradient-to-br from-white to-emerald-50 p-5 shadow-sm sm:p-7">
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-black text-emerald-800">
                <GraduationCap size={14} /> {selectedCourse.level} · {selectedCourse.subject}
              </div>
              <h2 className="text-2xl font-black leading-tight text-slate-950 sm:text-3xl">{selectedCourse.title}</h2>
              {selectedCourse.description && <p className="mt-3 max-w-3xl whitespace-pre-wrap text-sm leading-6 text-slate-600">{selectedCourse.description}</p>}
              <p className="mt-4 text-xs font-semibold text-slate-500">Par {selectedCourse.teacher} · {selectedCourse.lessons.length} leçon{selectedCourse.lessons.length === 1 ? "" : "s"}</p>
            </header>

            <div className="space-y-4">
              {selectedCourse.lessons.map((lesson, index) => (
                <article key={lesson.id} className="rounded-[24px] border border-slate-100 bg-white p-4 shadow-[0_8px_24px_rgba(15,23,42,0.05)] sm:p-6">
                  <div className="flex items-start gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-xs font-black text-emerald-800">{index + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-black uppercase tracking-wider text-emerald-700">Leçon {index + 1}</p>
                      <h3 className="mt-1 text-lg font-black text-slate-900">{lesson.title}</h3>
                    </div>
                  </div>
                  {lesson.content && <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-700">{lesson.content}</p>}
                  {(lesson.fileUrl || lesson.videoUrl) && (
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                      {lesson.fileUrl && (
                        <a href={apiUrl(lesson.fileUrl)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs font-black text-emerald-800 transition hover:bg-emerald-100">
                          <Download size={15} /> {lesson.fileName || "Ouvrir le PDF"}
                        </a>
                      )}
                      {lesson.videoUrl && (
                        <a href={lesson.videoUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2.5 text-xs font-black text-slate-700 transition hover:bg-slate-200">
                          <Video size={15} /> Voir la vidéo <ExternalLink size={13} />
                        </a>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </>
        )}
      </section>
    );
  }

  if (loading) {
    return <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center text-sm font-semibold text-slate-500">Chargement des cours…</div>;
  }
  if (error) {
    return <p role="alert" className="rounded-2xl bg-rose-50 p-4 text-sm font-semibold text-rose-700">{error}</p>;
  }
  if (!courses.length) {
    return (
      <div className="rounded-[24px] border border-dashed border-emerald-200 bg-white p-8 text-center">
        <BookOpen size={34} className="mx-auto text-emerald-700" />
        <p className="mt-3 text-sm font-black text-slate-800">Aucun cours disponible pour le moment</p>
        <p className="mt-1 text-xs text-slate-500">Les cours publiés par les enseignants apparaîtront ici.</p>
      </div>
    );
  }

  return (
    <section className="space-y-4" aria-label="Catalogue des cours">
      <div className="grid gap-3 rounded-2xl border border-slate-100 bg-white p-3 sm:grid-cols-2 sm:p-4">
        <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500">
          Niveau
          <select value={selectedLevel} onChange={event => setSelectedLevel(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold normal-case tracking-normal text-slate-800">
            <option value="">Tous les niveaux</option>
            {levels.map(level => <option key={level} value={level}>{level}</option>)}
          </select>
        </label>
        <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500">
          Matière
          <select value={selectedSubject} onChange={event => setSelectedSubject(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold normal-case tracking-normal text-slate-800">
            <option value="">Toutes les matières</option>
            {subjects.map(subject => <option key={subject} value={subject}>{subject}</option>)}
          </select>
        </label>
      </div>

      {filteredCourses.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-3 lg:gap-5 2xl:grid-cols-4">
          {filteredCourses.map(course => (
            <button key={course.id} type="button" onClick={() => setSelectedId(course.id)} aria-label={`Consulter le cours ${course.title}`} className="group flex h-full min-w-0 flex-col overflow-hidden rounded-[22px] border border-emerald-100 bg-white text-left shadow-[0_6px_18px_rgba(15,23,42,0.08)] transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-lg sm:rounded-[26px]">
              <span className="relative block aspect-[1.98] w-full overflow-hidden bg-slate-100">
                <img
                  src={/fran[cç]/i.test(course.subject) ? "/home-french.png" : "/home-math.png"}
                  alt=""
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                />
                <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2.5 py-1 text-[9px] font-black text-white shadow-sm sm:left-3 sm:top-3 sm:text-[10px]">
                  <BookOpen size={12} /> Cours
                </span>
                <span className="absolute right-2 top-2 rounded-full bg-white/95 px-2.5 py-1 text-[9px] font-black text-emerald-900 shadow-sm sm:right-3 sm:top-3 sm:text-[10px]">
                  {course.lessonCount} leçon{course.lessonCount === 1 ? "" : "s"}
                </span>
              </span>
              <span className="flex flex-1 flex-col p-3 sm:p-5">
                <span className="line-clamp-2 min-h-10 text-sm font-black leading-tight text-[#14243d] transition group-hover:text-emerald-800 sm:min-h-12 sm:text-base">
                  {course.title}
                </span>
                <span className="mt-2 line-clamp-1 text-[11px] font-semibold text-slate-500 sm:text-sm">
                  {course.level} <span className="mx-1 text-slate-300">·</span> {course.subject}
                </span>
                <span className="mt-2 line-clamp-2 flex-1 text-xs leading-5 text-slate-600 sm:text-sm sm:leading-6">
                  {course.description || "Découvrez les leçons de ce cours."}
                </span>
                <span className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[10px] font-bold text-slate-500 sm:mt-4 sm:text-xs">
                  <span className="min-w-0 truncate">Par {course.teacher}</span>
                  <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1.5 font-black text-emerald-800 transition group-hover:bg-emerald-700 group-hover:text-white">
                    Consulter →
                  </span>
                </span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Aucun cours ne correspond aux filtres.</p>
      )}
    </section>
  );
}
