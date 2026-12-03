import React from "react";
import { ArrowLeft, Bookmark, BookOpen, CalendarDays, Download, GraduationCap, MapPin, ShoppingBag } from "lucide-react";
import type { Paper } from "../types";
import { BrandLogo } from "../components/BrandLogo";

export function PaperDetailPage({
  paper,
  isPurchased,
  isSaved,
  onBack,
  onPaperAction,
  onToggleSaved,
}: {
  paper: Paper;
  isPurchased: boolean;
  isSaved: boolean;
  onBack: () => void;
  onPaperAction: (paper: Paper, purchased: boolean) => void;
  onToggleSaved: (paperId: string) => void;
}) {
  const isFrench = /fran[cç]/i.test(paper.subject);
  const coverImage = isFrench ? "/home-french.png" : "/home-math.png";

  return (
    <div className="app-shell min-h-screen">
      <header className="app-header sticky top-0 z-30">
        <div className="mx-auto flex min-h-14 max-w-6xl items-center gap-3 px-3 py-2 sm:px-4">
          <button type="button" onClick={onBack} aria-label="Retour au catalogue" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:border-emerald-200 hover:text-emerald-800">
            <ArrowLeft size={18} />
          </button>
          <BrandLogo className="w-[150px] sm:w-[190px]" />
          <button
            type="button"
            onClick={() => onToggleSaved(paper.id)}
            aria-pressed={isSaved}
            aria-label={isSaved ? "Retirer des favoris" : "Ajouter aux favoris"}
            className={`ml-auto grid h-10 w-10 shrink-0 place-items-center rounded-full transition ${isSaved ? "bg-rose-50 text-rose-600" : "bg-white text-slate-500 hover:bg-emerald-50 hover:text-emerald-800"}`}
          >
            <Bookmark size={18} fill={isSaved ? "currentColor" : "none"} />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 sm:pt-7">
        <div className="mb-5 flex items-center justify-between gap-3">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 transition hover:text-emerald-800">
            <ArrowLeft size={16} /> Retour au catalogue
          </button>
          <span className="hidden text-xs font-semibold text-slate-400 sm:inline">Catalogue <span className="mx-1">/</span> Détail du sujet</span>
        </div>

        <div className="grid gap-5 lg:grid-cols-[1fr_1.05fr] lg:items-start lg:gap-7">
          <section className="overflow-hidden rounded-[28px] border border-slate-100 bg-white p-3 shadow-[0_16px_40px_rgba(15,23,42,0.07)] sm:p-4">
            <div className="relative aspect-[1.08] overflow-hidden rounded-[22px] bg-emerald-50">
              <img src={coverImage} alt={`Aperçu illustré du sujet ${paper.subject}`} className="h-full w-full object-cover" />
              <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1.5 text-xs font-black text-emerald-900 shadow-sm">
                {paper.subject}
              </span>
              <span className="absolute bottom-4 right-4 grid h-12 w-12 place-items-center rounded-2xl text-sm font-black text-white shadow-lg" style={{ backgroundColor: paper.school.color || "#047857" }}>
                {paper.school.short}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 p-2 pt-4 sm:grid-cols-3">
              <div className="rounded-2xl bg-slate-50 p-3">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Niveau</p>
                <p className="mt-1 text-sm font-bold text-slate-800">{paper.level}</p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Année</p>
                <p className="mt-1 text-sm font-bold text-slate-800">{paper.year}</p>
              </div>
              <div className="col-span-2 rounded-2xl bg-slate-50 p-3 sm:col-span-1">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Téléchargements</p>
                <p className="mt-1 text-sm font-bold text-slate-800">{paper.downloads.toLocaleString("fr-FR")}</p>
              </div>
            </div>
          </section>

          <div className="space-y-4">
            <section className="rounded-[28px] border border-slate-100 bg-white p-5 shadow-[0_16px_40px_rgba(15,23,42,0.07)] sm:p-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-emerald-800">{paper.level}</span>
                {paper.type && <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-slate-600">{paper.type}</span>}
                {paper.period && <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-slate-600">{paper.period}</span>}
              </div>
              <h1 className="mt-4 text-2xl font-black leading-tight text-slate-950 sm:text-3xl">{paper.title}</h1>
              <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-slate-500">
                <BookOpen size={15} className="shrink-0 text-emerald-700" /> {paper.subject}
                <span className="text-slate-300">·</span> {paper.level}
              </p>

              <div className="mt-6 border-t border-slate-100 pt-5">
                <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-400">Prix du sujet</p>
                <p className="mt-1 text-3xl font-black tracking-tight text-emerald-800">
                  {paper.price.toLocaleString("fr-FR")} <span className="text-base font-bold text-emerald-700">FCFA</span>
                </p>
              </div>

              <div className="mt-6">
                <h2 className="text-sm font-black text-slate-900">À propos de ce sujet</h2>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-600">
                  {paper.description || "Aucune description n’a été ajoutée pour ce sujet."}
                </p>
              </div>

              {paper.tags.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-2">
                  {paper.tags.map(tag => <span key={tag} className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">{tag}</span>)}
                </div>
              )}
            </section>

            <section className="rounded-[28px] border border-slate-100 bg-white p-5 shadow-[0_16px_40px_rgba(15,23,42,0.07)] sm:p-6">
              <h2 className="text-xs font-black uppercase tracking-[0.16em] text-slate-400">Informations complémentaires</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="flex items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-800"><GraduationCap size={17} /></span>
                  <div><p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Enseignant</p><p className="mt-1 text-sm font-bold text-slate-800">{paper.teacher.name}</p></div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-800"><MapPin size={17} /></span>
                  <div><p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Établissement</p><p className="mt-1 text-sm font-bold text-slate-800">{paper.school.name}</p></div>
                </div>
                <div className="flex items-start gap-3 sm:col-span-2">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-800"><CalendarDays size={17} /></span>
                  <div><p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Publication</p><p className="mt-1 text-sm font-bold text-slate-800">{paper.date}</p></div>
                </div>
              </div>
              {paper.teacher.bio && <p className="mt-4 border-t border-slate-100 pt-4 text-sm leading-6 text-slate-600">{paper.teacher.bio}</p>}
              <button
                type="button"
                onClick={() => onPaperAction(paper, isPurchased)}
                className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-emerald-700 px-5 py-3 text-sm font-black text-white shadow-md shadow-emerald-900/15 transition hover:bg-emerald-800"
              >
                {isPurchased ? <Download size={17} /> : <ShoppingBag size={17} />}
                {isPurchased ? "Télécharger le sujet" : "Ajouter au panier"}
              </button>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
