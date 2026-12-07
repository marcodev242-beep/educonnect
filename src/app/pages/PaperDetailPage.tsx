import React from "react";
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Download,
  GraduationCap,
  LockKeyhole,
  MapPin,
  ShoppingBag,
  Zap,
} from "lucide-react";
import type { Paper } from "../types";

export function PaperDetailPage({
  paper,
  isPurchased,
  isSaved,
  onBack,
  onAddToCart,
  onBuyNow,
  onToggleSaved,
}: {
  paper: Paper;
  isPurchased: boolean;
  isSaved: boolean;
  onBack: () => void;
  onAddToCart: (paper: Paper) => void;
  onBuyNow: (paper: Paper) => void;
  onToggleSaved: (paperId: string) => void;
}) {
  const isFrench = /fran[cç]/i.test(paper.subject);
  const coverImage = isFrench ? "/home-french.png" : "/home-math.png";
  const isVerified = paper.status?.toUpperCase() === "VALIDE";

  return (
    <div className="app-shell min-h-screen">
      <header className="app-header sticky top-0 z-30">
        <div className="mx-auto flex min-h-14 max-w-xl items-center gap-3 px-3 py-2 sm:px-4 lg:max-w-6xl">
          <button
            type="button"
            onClick={onBack}
            aria-label="Retour au catalogue"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-800"
          >
            <ArrowLeft size={20} />
          </button>
          <h1 className="flex-1 text-center text-sm font-black text-slate-950">Détail du sujet</h1>
          <button
            type="button"
            onClick={() => onToggleSaved(paper.id)}
            aria-pressed={isSaved}
            aria-label={isSaved ? "Retirer des favoris" : "Ajouter aux favoris"}
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-full transition ${isSaved ? "bg-rose-50 text-rose-600" : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-800"}`}
          >
            <Bookmark size={19} fill={isSaved ? "currentColor" : "none"} />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-xl space-y-4 px-4 pb-32 pt-4 sm:max-w-4xl sm:space-y-5 sm:pt-6 lg:max-w-6xl lg:space-y-6 lg:pt-8">
        <article className="grid gap-4 lg:grid-cols-[1fr_1.05fr] lg:items-start lg:gap-6">
          <section className="overflow-hidden rounded-[26px] border border-slate-100 bg-white p-2.5 shadow-[0_12px_30px_rgba(15,23,42,0.07)] sm:rounded-[30px] sm:p-3">
            <div className="relative aspect-[1.65] overflow-hidden rounded-[20px] bg-emerald-50">
              <img src={coverImage} alt={`Aperçu du sujet ${paper.subject}`} className="h-full w-full object-cover" />
              <span className="absolute left-3 top-3 rounded-full bg-emerald-700 px-3 py-1.5 text-[10px] font-black text-white shadow-sm">
                {paper.downloads > 0 ? "Populaire" : "Nouveau"}
              </span>
              <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-3 py-1.5 text-[10px] font-black text-emerald-900 shadow-sm">
                {paper.subject}
              </span>
              {!isPurchased && (
                <span aria-label="Sujet verrouillé jusqu’à l’achat" className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/95 text-emerald-800 shadow-sm">
                  <LockKeyhole size={17} />
                </span>
              )}
              <span className="absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-xl text-xs font-black text-white shadow-lg" style={{ backgroundColor: paper.school.color || "#047857" }}>
                {paper.school.short}
              </span>
            </div>
          </section>

          <div className="space-y-4">
            <section className="rounded-[26px] border border-slate-100 bg-white p-4 shadow-[0_12px_30px_rgba(15,23,42,0.06)] sm:rounded-[30px] sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-sky-50 px-3 py-1 text-[10px] font-black uppercase tracking-wide text-sky-800">{paper.level}</span>
                {paper.period && <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-black uppercase tracking-wide text-slate-600">{paper.period}</span>}
                {paper.type && <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-black uppercase tracking-wide text-slate-600">{paper.type}</span>}
              </div>
              <h2 className="mt-3 text-xl font-black leading-tight text-slate-950 sm:text-2xl">{paper.title}</h2>
              <p className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-600">
                <BookOpen size={15} className="text-emerald-700" />
                {paper.subject} <span className="text-slate-300">·</span> {paper.level}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-bold">
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <Download size={14} className="text-emerald-700" />
                  {paper.downloads.toLocaleString("fr-FR")} téléchargement{paper.downloads === 1 ? "" : "s"}
                </span>
                {isVerified && (
                  <span className="inline-flex items-center gap-1.5 text-emerald-700">
                    <CheckCircle2 size={14} /> Sujet vérifié
                  </span>
                )}
              </div>
              <div className="mt-4 border-t border-slate-100 pt-4">
                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-400">Prix du sujet</p>
                <p className="mt-1 text-3xl font-black tracking-tight text-emerald-700">
                  {paper.price.toLocaleString("fr-FR")} <span className="text-base font-bold">FCFA</span>
                </p>
              </div>
              <div className="mt-4 border-t border-slate-100 pt-4">
                <h3 className="text-sm font-black text-slate-950">Description</h3>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                  {paper.description || "Aucune description n’a été ajoutée pour ce sujet."}
                </p>
                <ul className="mt-3 space-y-2 text-xs font-semibold text-slate-600">
                  <li className="flex items-start gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />Sujet complet pour réviser à votre niveau.</li>
                  <li className="flex items-start gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />Téléchargement disponible après l’achat.</li>
                  <li className="flex items-start gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />Retrouvez-le ensuite dans « Mes achats ».</li>
                </ul>
              </div>
              {paper.tags.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {paper.tags.map(tag => <span key={tag} className="rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-bold text-emerald-800">{tag}</span>)}
                </div>
              )}
            </section>

            <section className="rounded-[26px] border border-slate-100 bg-white p-4 shadow-[0_12px_30px_rgba(15,23,42,0.05)] sm:rounded-[30px] sm:p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex items-start gap-2.5">
                  <GraduationCap size={17} className="mt-0.5 shrink-0 text-emerald-700" />
                  <p className="text-xs text-slate-600"><span className="block font-black text-slate-400">Enseignant</span>{paper.teacher.name}</p>
                </div>
                <div className="flex items-start gap-2.5">
                  <MapPin size={16} className="mt-0.5 shrink-0 text-emerald-700" />
                  <p className="text-xs text-slate-600"><span className="block font-black text-slate-400">Établissement</span>{paper.school.name}</p>
                </div>
                <div className="flex items-start gap-2.5 sm:col-span-2">
                  <CalendarDays size={16} className="mt-0.5 shrink-0 text-emerald-700" />
                  <p className="text-xs text-slate-600"><span className="block font-black text-slate-400">Publication</span>{paper.date}</p>
                </div>
              </div>
              {paper.teacher.bio && <p className="mt-3 border-t border-slate-100 pt-3 text-xs leading-5 text-slate-600">{paper.teacher.bio}</p>}
            </section>

            <section className="grid gap-2 rounded-[26px] border border-slate-100 bg-white p-3 shadow-[0_12px_30px_rgba(15,23,42,0.05)] sm:rounded-[30px] sm:p-4">
              {isPurchased ? (
                <button type="button" onClick={() => onBuyNow(paper)} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-emerald-700 px-5 py-3 text-sm font-black text-white transition hover:bg-emerald-800">
                  <Download size={17} /> Télécharger le sujet
                </button>
              ) : (
                <>
                  <button type="button" onClick={() => onAddToCart(paper)} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-emerald-700 px-5 py-3 text-sm font-black text-white transition hover:bg-emerald-800">
                    <ShoppingBag size={17} /> Ajouter au panier
                  </button>
                  <button type="button" onClick={() => onBuyNow(paper)} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-emerald-700 px-5 py-3 text-sm font-black text-emerald-800 transition hover:bg-emerald-50">
                    <Zap size={17} className="fill-amber-400 text-amber-500" /> Acheter maintenant
                  </button>
                </>
              )}
            </section>
          </div>
        </article>
      </main>
    </div>
  );
}
