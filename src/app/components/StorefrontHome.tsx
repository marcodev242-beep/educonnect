import React, { useEffect, useState } from "react";
import {
  Bell, BookOpen, Calculator, CheckCircle2, ChevronLeft, ChevronRight, ChevronDown, Dna, Download, Flame, LockKeyhole,
  FlaskConical, GraduationCap, Heart, Landmark, Search, ShieldCheck, SlidersHorizontal,
  ShoppingCart, School, Trophy, UserRound, Headset, ArrowRight,
} from "lucide-react";
import type { AuthUser, CatalogStats, CatalogSubject, Paper } from "../types";
import { BrandLogo } from "./BrandLogo";
import { CourseCatalog } from "./CourseCatalog";
import { paperMatchesSearch } from "../../lib/catalog-search";

type StorefrontHomeProps = {
  papers: Paper[];
  totalPaperCount: number;
  stats: CatalogStats;
  subjects: CatalogSubject[];
  search: string;
  setSearch: (value: string) => void;
  user: AuthUser | null;
  cartCount: number;
  isCartOpen?: boolean;
  activeSection: "home" | "explore";
  purchasedIds: Set<string>;
  savedIds: Set<string>;
  onExplore: () => void;
  onExams: () => void;
  onHome: () => void;
  onSelectLevel: (level: string) => void;
  onSelectSubject: (subject: string) => void;
  onMyPurchases: () => void;
  onProfile: () => void;
  onNotifications: () => void;
  onCart: () => void;
  onPaperAction: (paper: Paper, purchased: boolean) => void;
  onSelectPaper: (paper: Paper) => void;
  onToggleSaved: (paperId: string) => void;
};

const EXPLORE_ITEMS_PER_PAGE = 16;

const levels = [
  { label: "CEPE", icon: BookOpen, color: "text-emerald-600" },
  { label: "BEPC", icon: GraduationCap, color: "text-blue-600" },
  { label: "BAC", icon: Trophy, color: "text-amber-500" },
  { label: "Collège", icon: Landmark, color: "text-emerald-600" },
  { label: "Lycée", icon: School, color: "text-violet-600" },
];

const featuredSubjectRules = [
  { label: "Maths", match: /math/i, icon: Calculator, colors: "bg-blue-50 text-blue-600" },
  { label: "Français", match: /fran[cç]/i, icon: BookOpen, colors: "bg-indigo-50 text-blue-600" },
  { label: "Physique", match: /phys/i, icon: FlaskConical, colors: "bg-amber-50 text-amber-500" },
  { label: "SVT", match: /svt|science.*vie|biolog/i, icon: Dna, colors: "bg-emerald-50 text-emerald-600" },
];

export function StorefrontHome(props: StorefrontHomeProps) {
  const [selectedLevel, setSelectedLevel] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [explorePage, setExplorePage] = useState(1);
  const [exploreTab, setExploreTab] = useState<"papers" | "courses">("papers");
  const {
    papers, totalPaperCount, stats, subjects, search, setSearch, user, cartCount, isCartOpen = false, purchasedIds, savedIds,
    activeSection,
    onExplore, onExams, onHome, onSelectLevel, onSelectSubject, onMyPurchases, onProfile,
    onNotifications, onCart, onPaperAction, onSelectPaper, onToggleSaved,
  } = props;
  const initials = user?.name.split(/\s+/).filter(Boolean).map(part => part[0]).slice(0, 2).join("").toUpperCase();
  const popularPapers = [...papers]
    .filter(paper => paperMatchesSearch(paper, search))
    .sort((a, b) => b.downloads - a.downloads)
    .slice(0, 3);
  const newestPapers = papers.filter(paper => paperMatchesSearch(paper, search)).slice(0, 3);
  const featuredSubjects = featuredSubjectRules.map(rule => {
    const subject = subjects.find(item => rule.match.test(item.nom_matiere));
    return subject ? { ...rule, label: subject.nom_matiere, id: subject.id_matiere } : null;
  }).filter((item): item is NonNullable<typeof item> => Boolean(item));
  const fallbackSubjects = subjects
    .filter(subject => !featuredSubjects.some(featured => featured.id === subject.id_matiere))
    .slice(0, Math.max(0, 4 - featuredSubjects.length))
    .map((subject, index) => ({
      label: subject.nom_matiere,
      id: subject.id_matiere,
      icon: [Calculator, BookOpen, FlaskConical, Dna][index % 4],
      colors: ["bg-blue-50 text-blue-600", "bg-indigo-50 text-blue-600", "bg-amber-50 text-amber-500", "bg-emerald-50 text-emerald-600"][index % 4],
    }));
  const categoryItems = [...featuredSubjects, ...fallbackSubjects].slice(0, 4);
  const totalExplorePages = Math.max(1, Math.ceil(papers.length / EXPLORE_ITEMS_PER_PAGE));
  const explorePapers = papers.slice(
    (explorePage - 1) * EXPLORE_ITEMS_PER_PAGE,
    explorePage * EXPLORE_ITEMS_PER_PAGE,
  );

  useEffect(() => {
    setExplorePage(1);
  }, [activeSection, search, papers.length]);

  useEffect(() => {
    if (activeSection === "home") {
      setSelectedLevel("");
      setSelectedSubject("");
      setFiltersOpen(false);
    }
  }, [activeSection]);

  const openExplorer = () => {
    setSelectedLevel("");
    setSelectedSubject("");
    setFiltersOpen(false);
    setExplorePage(1);
    setExploreTab("papers");
    onExplore();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const openHome = () => {
    setSelectedLevel("");
    setSelectedSubject("");
    setExplorePage(1);
    onHome();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const selectLevel = (level: string) => {
    setExploreTab("papers");
    setSelectedLevel(level);
    setSelectedSubject("");
    setExplorePage(1);
    onSelectLevel(level);
  };
  const selectSubject = (subject: string) => {
    setExploreTab("papers");
    setSelectedLevel("");
    setSelectedSubject(subject);
    setExplorePage(1);
    onSelectSubject(subject);
  };
  const handleSearchChange = (value: string) => {
    setSelectedLevel("");
    setSelectedSubject("");
    setExplorePage(1);
    setSearch(value);
  };
  const selectedFilter = selectedLevel ? `level:${selectedLevel}` : selectedSubject ? `subject:${selectedSubject}` : "";
  const handleFilterChange = (value: string) => {
    if (!value) {
      setSelectedLevel("");
      setSelectedSubject("");
      setExplorePage(1);
      onExplore();
      handleSearchChange("");
      return;
    }

    const [type, ...labelParts] = value.split(":");
    const label = labelParts.join(":");
    if (type === "level") selectLevel(label);
    if (type === "subject") selectSubject(label);
    setFiltersOpen(false);
  };
  const filtersButton = (
    <button
      type="button"
      onClick={() => setFiltersOpen(open => !open)}
      aria-label={filtersOpen ? "Fermer les filtres" : "Ouvrir les filtres"}
      aria-expanded={filtersOpen}
      className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl border bg-white text-emerald-800 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50 ${filtersOpen ? "border-emerald-400" : "border-slate-200"}`}
    >
      <SlidersHorizontal size={20} />
    </button>
  );

  return (
    <div className="storefront min-h-screen bg-[#f8fbfa] text-slate-900">
      <header className="storefront-header mx-auto max-w-6xl px-4 pt-4 sm:px-6 sm:pt-6">
        <div className="flex items-center gap-2 sm:gap-4">
          <button type="button" onClick={openHome} className="shrink-0" aria-label="EduConnect Congo, accueil">
            <BrandLogo className="w-[180px] sm:w-[220px]" />
          </button>
          <form onSubmit={event => { event.preventDefault(); openExplorer(); }} className="hidden min-w-0 flex-1 items-center gap-2 md:flex">
            <label className="storefront-search min-w-0 flex-1">
              <Search size={21} className="shrink-0 text-emerald-700" />
              <input value={search} onChange={event => handleSearchChange(event.target.value)} placeholder="Rechercher un sujet, une matière..." aria-label="Rechercher un sujet ou une matière" />
            </label>
            {filtersButton}
          </form>
          <div className="ml-auto flex shrink-0 items-center gap-3 sm:gap-5">
            <button type="button" onClick={onNotifications} className="relative grid h-11 w-11 place-items-center rounded-full text-emerald-950 transition hover:bg-emerald-50" aria-label="Notifications">
              <Bell size={27} strokeWidth={2.1} />
            </button>
            <button type="button" onClick={onProfile} className="relative grid h-11 w-11 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-emerald-100 to-teal-200 text-sm font-black text-emerald-900 ring-2 ring-white shadow-sm" aria-label={user ? `Profil de ${user.name}` : "Se connecter"}>
              {initials || <UserRound size={22} />}
              <ChevronDown size={12} className="absolute bottom-0 right-0 rounded-full bg-white text-emerald-800" />
            </button>
          </div>
        </div>
        <form onSubmit={event => { event.preventDefault(); openExplorer(); }} className="mt-4 flex items-center gap-2 md:hidden">
          <label className="storefront-search min-w-0 flex-1">
            <Search size={22} className="shrink-0 text-emerald-700" />
            <input value={search} onChange={event => handleSearchChange(event.target.value)} placeholder="Rechercher un sujet, une matière..." aria-label="Rechercher un sujet ou une matière" />
          </label>
          {filtersButton}
        </form>
        <nav className="hidden items-center gap-7 pt-5 text-sm font-bold text-slate-600 md:flex" aria-label="Navigation principale">
          <button onClick={openHome} className={activeSection === "home" ? "text-emerald-800" : "hover:text-emerald-800"} aria-current={activeSection === "home" ? "page" : undefined}>Accueil</button>
          <button onClick={openExplorer} className={activeSection === "explore" ? "text-emerald-800" : "hover:text-emerald-800"} aria-current={activeSection === "explore" ? "page" : undefined}>Explorer</button>
          <button onClick={onExams} className="hover:text-emerald-800">Examens en ligne</button>
          <button onClick={onMyPurchases} className="hover:text-emerald-800">Mes achats</button>
          <button onClick={onCart} className={`inline-flex items-center gap-2 ${isCartOpen ? "text-emerald-800" : "hover:text-emerald-800"}`} aria-current={isCartOpen ? "page" : undefined}><ShoppingCart size={17}/> Panier {cartCount > 0 && <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px] text-white">{cartCount}</span>}</button>
        </nav>
        {filtersOpen && (
          <div className="mt-3 rounded-2xl border border-emerald-100 bg-white p-4 shadow-lg sm:ml-auto sm:max-w-xl">
            <label className="block text-xs font-black uppercase tracking-wide text-slate-500" htmlFor="storefront-filter">Filtrer par niveau ou matière</label>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <select id="storefront-filter" value={selectedFilter} onChange={event => handleFilterChange(event.target.value)} className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 outline-none focus:border-emerald-500">
                <option value="">Tous les sujets</option>
                <optgroup label="Niveaux">
                  {levels.map(({ label }) => <option key={label} value={`level:${label}`}>{label}</option>)}
                </optgroup>
                <optgroup label="Matières">
                  {subjects.map(subject => <option key={subject.id_matiere} value={`subject:${subject.nom_matiere}`}>{subject.nom_matiere}</option>)}
                </optgroup>
              </select>
              <button type="button" onClick={() => setFiltersOpen(false)} className="min-h-11 rounded-xl bg-emerald-700 px-5 text-sm font-black text-white transition hover:bg-emerald-800">Terminé</button>
            </div>
          </div>
        )}
      </header>

      <main className={`mx-auto px-3 pb-28 pt-5 sm:px-6 sm:pt-7 md:pb-12 ${activeSection === "explore" ? "max-w-7xl 2xl:max-w-[1440px]" : "max-w-6xl"}`}>
        {activeSection === "home" ? (
          <>
        <section className="storefront-banner relative mx-auto aspect-[1.98] w-full overflow-hidden rounded-[26px] shadow-[0_14px_28px_rgba(8,71,53,0.16)] sm:rounded-[32px]" aria-label="Prépare tes examens avec les meilleurs sujets">
          <img src="/home-banner.png" alt="Prépare tes examens avec les meilleurs sujets : sujets fiables, accès immédiat et prix abordables." className="absolute inset-0 h-full w-full object-cover" />
          <button type="button" onClick={openExplorer} className="absolute left-[4.5%] top-[78%] h-[17%] w-[42%] rounded-full bg-transparent" aria-label="Explorer maintenant" />
        </section>

        <section className="mt-4 grid grid-cols-5 gap-2 sm:mt-6 sm:gap-3" aria-label="Explorer par niveau">
          {levels.map(({ label, icon: Icon, color }) => (
            <button key={label} type="button" onClick={() => selectLevel(label)} className="level-tile flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-[23px] border border-slate-100 bg-white px-1 py-3 shadow-[0_8px_20px_rgba(15,23,42,0.07)] transition hover:-translate-y-0.5 hover:shadow-md sm:gap-2 sm:py-4">
              <Icon className={color} size={28} strokeWidth={2.6} />
              <span className="truncate text-[11px] font-extrabold text-slate-800 sm:text-sm">{label}</span>
            </button>
          ))}
        </section>

        <section className="mt-6 sm:mt-8" aria-labelledby="popular-heading">
          <div className="mb-3 flex items-center justify-between gap-3 sm:mb-4">
            <h2 id="popular-heading" className="flex items-center gap-2 text-[20px] font-black tracking-tight text-[#14243d] sm:text-2xl"><Flame size={27} className="fill-emerald-500 text-emerald-600" /> Les plus populaires</h2>
            <button type="button" onClick={openExplorer} className="inline-flex shrink-0 items-center gap-1 text-xs font-extrabold text-emerald-700 sm:text-sm">Voir tout <ArrowRight size={17}/></button>
          </div>
          {popularPapers.length ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
              {popularPapers.map((paper, index) => {
                const isFrench = /fran[cç]/i.test(paper.subject);
                const image = isFrench ? "/home-french.png" : "/home-math.png";
                const purchased = purchasedIds.has(paper.id);
                return (
                  <article key={paper.id} onClick={() => onSelectPaper(paper)} className="cursor-pointer overflow-hidden rounded-[24px] border border-slate-100 bg-white shadow-[0_6px_18px_rgba(15,23,42,0.08)] sm:rounded-[28px]">
                    <div className="relative">
                      <button type="button" onClick={event => { event.stopPropagation(); onSelectPaper(paper); }} className="relative block aspect-[1.98] w-full overflow-hidden bg-slate-100" aria-label={`Voir le détail de ${paper.title}`}>
                        <img src={image} alt="" className="h-full w-full object-cover" />
                        {index === 0 && paper.downloads > 0 && <span className="absolute left-2 top-2 rounded-full bg-emerald-700 px-2.5 py-1 text-[9px] font-black text-white shadow-sm sm:left-3 sm:top-3 sm:text-[10px]">Populaire</span>}
                      </button>
                      {!purchased && <span aria-label="Sujet verrouillé jusqu’à l’achat" className="pointer-events-none absolute bottom-2 left-2 grid h-8 w-8 place-items-center rounded-full bg-white/95 text-emerald-800 shadow-sm"><LockKeyhole size={15} /></span>}
                      <button type="button" onClick={event => { event.stopPropagation(); onToggleSaved(paper.id); }} className={`absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-white/80 ${savedIds.has(paper.id) ? "text-pink-600" : "text-slate-500"}`} aria-label={savedIds.has(paper.id) ? "Retirer des favoris" : "Ajouter aux favoris"}>
                        <Heart size={18} fill={savedIds.has(paper.id) ? "currentColor" : "none"} />
                      </button>
                    </div>
                    <div className="flex min-h-[88px] flex-col justify-between p-2.5 sm:min-h-[112px] sm:p-4">
                      <div>
                        <button type="button" onClick={event => { event.stopPropagation(); onSelectPaper(paper); }} className="line-clamp-1 text-left text-[13px] font-black leading-tight text-[#14243d] hover:text-emerald-800 sm:text-base">{paper.title}</button>
                        <p className="mt-1 line-clamp-1 text-[11px] font-semibold text-slate-500 sm:text-sm">{paper.level} <span className="mx-1">•</span> {paper.subject}</p>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <p className="text-[17px] font-black leading-none text-[#14243d] sm:text-xl"><span className="text-emerald-600">{paper.price.toLocaleString("fr-FR")}</span> FCFA</p>
                        <div className="flex items-center gap-1.5">
                          <button type="button" onClick={event => { event.stopPropagation(); onPaperAction(paper, purchased); }} className={`grid h-9 w-9 place-items-center rounded-full transition ${purchased ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-amber-100 text-amber-900 hover:bg-amber-200"}`} aria-label={purchased ? `Télécharger ${paper.title}` : `Acheter ${paper.title}`}>
                            {purchased ? <Download size={20} strokeWidth={3} /> : <LockKeyhole size={18} />}
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-emerald-200 bg-white p-8 text-center text-sm font-semibold text-slate-500">Les nouveaux sujets apparaîtront ici.</div>
          )}
        </section>

        <section className="mt-5 grid grid-cols-3 gap-2 rounded-[22px] border border-slate-100 bg-white p-3 shadow-[0_6px_18px_rgba(15,23,42,0.06)] sm:mt-7 sm:gap-4 sm:rounded-3xl sm:p-5" aria-label="EduConnect en chiffres">
          <div className="flex min-w-0 flex-col items-center justify-center gap-1 text-center sm:flex-row sm:gap-3">
            <UserRound size={22} className="shrink-0 text-emerald-700 sm:h-8 sm:w-8" />
            <div><p className="text-sm font-black text-[#14243d] sm:text-lg">+{stats.users.toLocaleString("fr-FR")}</p><p className="text-[9px] font-bold text-slate-500 sm:text-xs">Utilisateurs</p></div>
          </div>
          <div className="flex min-w-0 flex-col items-center justify-center gap-1 border-x border-slate-100 text-center sm:flex-row sm:gap-3">
            <BookOpen size={22} className="shrink-0 text-emerald-700 sm:h-8 sm:w-8" />
            <div><p className="text-sm font-black text-[#14243d] sm:text-lg">+{totalPaperCount.toLocaleString("fr-FR")}</p><p className="text-[9px] font-bold text-slate-500 sm:text-xs">Sujets disponibles</p></div>
          </div>
          <div className="flex min-w-0 flex-col items-center justify-center gap-1 text-center sm:flex-row sm:gap-3">
            <ShieldCheck size={22} className="shrink-0 text-emerald-700 sm:h-8 sm:w-8" />
            <div><p className="text-sm font-black text-[#14243d] sm:text-lg">Sécurisé</p><p className="text-[9px] font-bold text-slate-500 sm:text-xs">Paiement protégé</p></div>
          </div>
        </section>

        <section className="trust-strip mt-4 flex items-center justify-around gap-2 rounded-[22px] border border-emerald-100 px-3 py-3 sm:mt-5 sm:rounded-3xl sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-4"><CheckCircle2 size={32} className="shrink-0 text-emerald-700 sm:h-10 sm:w-10"/><div className="min-w-0"><h3 className="truncate text-[12px] font-black text-[#14243d] sm:text-base">Sujets vérifiés</h3><p className="truncate text-[10px] text-emerald-900 sm:text-sm">Validés avant publication</p></div></div>
          <span className="h-10 w-px bg-emerald-200 sm:h-12" />
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-4"><Headset size={30} className="shrink-0 text-emerald-950 sm:h-9 sm:w-9"/><div className="min-w-0"><h3 className="truncate text-[12px] font-black text-[#14243d] sm:text-base">Assistance 24/7</h3><p className="truncate text-[10px] text-emerald-900 sm:text-sm">Nous sommes là pour vous</p></div></div>
        </section>

        <section className="mt-5 overflow-hidden rounded-[24px] bg-gradient-to-r from-emerald-950 via-emerald-800 to-emerald-700 p-5 text-white shadow-lg sm:mt-7 sm:flex sm:items-center sm:justify-between sm:gap-6 sm:rounded-[30px] sm:px-8 sm:py-6" aria-label="Examens en ligne">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/10 text-emerald-100"><GraduationCap size={25} /></span>
            <div><h2 className="text-lg font-black sm:text-xl">Préparez vos examens en ligne</h2><p className="mt-1 text-xs leading-5 text-emerald-100 sm:text-sm">Entraînez-vous et suivez votre progression avec les examens disponibles.</p></div>
          </div>
          <button type="button" onClick={onExams} className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-white px-5 text-xs font-black text-emerald-900 transition hover:bg-emerald-50 sm:mt-0 sm:shrink-0">Découvrir les examens <ArrowRight size={16} /></button>
        </section>

        <section className="mt-6 sm:mt-8" aria-labelledby="newest-heading">
          <div className="mb-3 flex items-center justify-between gap-3 sm:mb-4">
            <h2 id="newest-heading" className="flex items-center gap-2 text-[20px] font-black tracking-tight text-[#14243d] sm:text-2xl"><BookOpen size={24} className="text-emerald-700" /> Nouveautés</h2>
            <button type="button" onClick={openExplorer} className="inline-flex shrink-0 items-center gap-1 text-xs font-extrabold text-emerald-700 sm:text-sm">Voir tout <ArrowRight size={17}/></button>
          </div>
          {newestPapers.length ? (
            <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
              {newestPapers.map(paper => {
                const purchased = purchasedIds.has(paper.id);
                return (
                  <article key={paper.id} onClick={() => onSelectPaper(paper)} className="cursor-pointer rounded-[22px] border border-slate-100 bg-white p-4 shadow-[0_6px_18px_rgba(15,23,42,0.06)] transition hover:-translate-y-0.5 hover:shadow-md sm:rounded-[26px] sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-black text-emerald-800">Nouveau</span>
                      <span className="truncate text-[10px] font-semibold text-slate-400">{paper.date || "Récemment ajouté"}</span>
                    </div>
                    <button type="button" onClick={event => { event.stopPropagation(); onSelectPaper(paper); }} className="mt-3 line-clamp-1 text-left text-sm font-black text-[#14243d] hover:text-emerald-800 sm:text-base">{paper.title}</button>
                    <p className="mt-1 line-clamp-1 text-xs font-semibold text-slate-500">{paper.level} <span className="mx-1">·</span> {paper.subject}</p>
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <span className="text-sm font-black text-emerald-800">{purchased ? "Déjà payé" : `${paper.price.toLocaleString("fr-FR")} FCFA`}</span>
                      <button type="button" onClick={event => { event.stopPropagation(); onPaperAction(paper, purchased); }} className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${purchased ? "bg-emerald-50 text-emerald-700" : "bg-amber-100 text-amber-900"}`} aria-label={purchased ? `Télécharger ${paper.title}` : `Acheter ${paper.title}`}>
                        {purchased ? <Download size={18} /> : <LockKeyhole size={17} />}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : <p className="rounded-2xl border border-dashed border-emerald-200 bg-white p-6 text-center text-sm text-slate-500">Les nouveaux sujets apparaîtront ici.</p>}
        </section>

        <section className="mt-6 sm:mt-8" aria-labelledby="categories-heading">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="categories-heading" className="flex items-center gap-2 text-[20px] font-black tracking-tight text-[#14243d] sm:text-2xl"><span className="text-amber-400"><Trophy size={26} fill="currentColor" /></span> Nos catégories</h2>
            <button type="button" onClick={openExplorer} className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700 sm:text-sm">Voir plus <ArrowRight size={17}/></button>
          </div>
          <div className="grid grid-cols-4 gap-2 sm:gap-3">
            {categoryItems.map(({ label, id, icon: Icon, colors }) => (
              <button key={id} type="button" onClick={() => selectSubject(label)} className={`flex min-w-0 flex-col items-center gap-2 rounded-[22px] px-1 py-3 ${colors} transition hover:-translate-y-0.5 sm:rounded-[26px] sm:py-5`}>
                <Icon size={30} strokeWidth={2.6} />
                <span className="max-w-full truncate text-[11px] font-extrabold sm:text-sm">{label}</span>
              </button>
            ))}
            {categoryItems.length === 0 && <p className="col-span-4 rounded-2xl bg-white p-4 text-center text-xs text-slate-500">Les matières seront affichées ici.</p>}
          </div>
        </section>
          </>
        ) : (
          <section aria-labelledby="explore-heading">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-black uppercase tracking-widest text-emerald-700">Catalogue</p>
                <h1 id="explore-heading" className="mt-1 text-2xl font-black text-[#14243d]">Explorer</h1>
              </div>
              {exploreTab === "papers" && <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">{papers.length} sujets</span>}
            </div>
            <div className="mb-5 flex w-fit rounded-full border border-emerald-100 bg-white p-1 shadow-sm" role="tablist" aria-label="Type de contenu">
              <button type="button" role="tab" aria-selected={exploreTab === "papers"} onClick={() => setExploreTab("papers")} className={`rounded-full px-5 py-2 text-xs font-black transition ${exploreTab === "papers" ? "bg-emerald-700 text-white" : "text-slate-600 hover:text-emerald-800"}`}>Sujets</button>
              <button type="button" role="tab" aria-selected={exploreTab === "courses"} onClick={() => setExploreTab("courses")} className={`rounded-full px-5 py-2 text-xs font-black transition ${exploreTab === "courses" ? "bg-emerald-700 text-white" : "text-slate-600 hover:text-emerald-800"}`}>Cours</button>
            </div>
            {exploreTab === "courses" ? <CourseCatalog search={search} /> : (
              <>
            <div className="mb-5 flex gap-2 overflow-x-auto pb-2" aria-label="Filtrer par niveau">
              <button type="button" onClick={() => { setSelectedLevel(""); setExplorePage(1); onExplore(); setSearch(""); }} className={`shrink-0 rounded-full px-4 py-2 text-xs font-extrabold ${selectedLevel ? "bg-white text-slate-600" : "bg-emerald-700 text-white"}`}>Tous</button>
              {levels.map(({ label }) => (
                <button key={label} type="button" onClick={() => selectLevel(label)} className={`shrink-0 rounded-full px-4 py-2 text-xs font-extrabold ${selectedLevel === label ? "bg-emerald-700 text-white" : "bg-white text-slate-600"}`}>{label}</button>
              ))}
            </div>
            {papers.length ? (
              <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-3 lg:gap-5 2xl:grid-cols-4">
                {explorePapers.map(paper => {
                  const isFrench = /fran[cç]/i.test(paper.subject);
                  const purchased = purchasedIds.has(paper.id);
                  return (
                    <React.Fragment key={paper.id}>
                    <article onClick={() => onSelectPaper(paper)} className={`group cursor-pointer overflow-hidden rounded-[22px] border shadow-[0_6px_18px_rgba(15,23,42,0.08)] transition hover:-translate-y-0.5 hover:shadow-lg lg:hidden ${purchased ? "border-emerald-200 bg-emerald-50/50" : "border-amber-100 bg-white"}`}>
                      <div className="relative">
                        <button type="button" onClick={event => { event.stopPropagation(); onSelectPaper(paper); }} className="block aspect-[1.98] w-full overflow-hidden bg-slate-100" aria-label={`Voir le détail de ${paper.title}`}>
                          <img src={isFrench ? "/home-french.png" : "/home-math.png"} alt="" className="h-full w-full object-cover" />
                        </button>
                        <span className={`absolute left-2 top-2 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-black shadow-sm ${purchased ? "bg-emerald-700 text-white" : "bg-amber-100 text-amber-900"}`}>
                          {purchased ? <CheckCircle2 size={12} /> : <LockKeyhole size={12} />}
                          {purchased ? "Déjà payé" : "À acheter"}
                        </span>
                        <button type="button" onClick={event => { event.stopPropagation(); onToggleSaved(paper.id); }} className={`absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-white/90 ${savedIds.has(paper.id) ? "text-pink-600" : "text-slate-500"}`} aria-label={savedIds.has(paper.id) ? "Retirer des favoris" : "Ajouter aux favoris"}>
                          <Heart size={17} fill={savedIds.has(paper.id) ? "currentColor" : "none"} />
                        </button>
                      </div>
                      <div className="p-3">
                        <button type="button" onClick={event => { event.stopPropagation(); onSelectPaper(paper); }} className="line-clamp-1 text-left text-sm font-black text-[#14243d] hover:text-emerald-800">{paper.title}</button>
                        <p className="mt-1 line-clamp-1 text-xs font-semibold text-slate-500">{paper.level} · {paper.subject}</p>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <p className={`text-xs font-black ${purchased ? "text-emerald-800" : "text-amber-900"}`}>{purchased ? "Accès acquis" : `${paper.price.toLocaleString("fr-FR")} FCFA`}</p>
                          <button type="button" onClick={event => { event.stopPropagation(); onPaperAction(paper, purchased); }} className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-white ${purchased ? "bg-emerald-700" : "bg-amber-600"}`} aria-label={purchased ? `Télécharger ${paper.title}` : `Acheter ${paper.title}`}>
                            {purchased ? <Download size={18} /> : <LockKeyhole size={17} />}
                          </button>
                        </div>
                      </div>
                    </article>
                    <article onClick={() => onSelectPaper(paper)} className={`group hidden cursor-pointer overflow-hidden rounded-[26px] border shadow-[0_12px_30px_rgba(15,23,42,0.07)] transition hover:-translate-y-1 hover:shadow-xl lg:flex lg:flex-col ${purchased ? "border-emerald-200 bg-gradient-to-br from-white to-emerald-50" : "border-amber-200/80 bg-white"}`}>
                      <div className="relative">
                        <button type="button" onClick={event => { event.stopPropagation(); onSelectPaper(paper); }} className="block aspect-[2.1] w-full overflow-hidden bg-slate-100" aria-label={`Voir le détail de ${paper.title}`}>
                          <img src={isFrench ? "/home-french.png" : "/home-math.png"} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]" />
                        </button>
                        <span className={`absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-black shadow-sm ${purchased ? "bg-emerald-700 text-white" : "bg-amber-100 text-amber-950"}`}>
                          {purchased ? <CheckCircle2 size={14} /> : <LockKeyhole size={14} />}
                          {purchased ? "Déjà payé" : "Non acheté"}
                        </span>
                        <button type="button" onClick={event => { event.stopPropagation(); onToggleSaved(paper.id); }} className={`absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/95 shadow-sm ${savedIds.has(paper.id) ? "text-pink-600" : "text-slate-500"}`} aria-label={savedIds.has(paper.id) ? "Retirer des favoris" : "Ajouter aux favoris"}>
                          <Heart size={18} fill={savedIds.has(paper.id) ? "currentColor" : "none"} />
                        </button>
                      </div>
                      <div className="flex flex-1 flex-col p-5">
                        <button type="button" onClick={event => { event.stopPropagation(); onSelectPaper(paper); }} className="line-clamp-2 min-h-12 text-left text-base font-black leading-6 text-[#14243d] hover:text-emerald-800">{paper.title}</button>
                        <p className="mt-2 text-sm font-semibold text-slate-500">{paper.level} <span className="mx-1 text-slate-300">·</span> {paper.subject}</p>
                        <div className={`mt-4 flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold ${purchased ? "bg-emerald-100/80 text-emerald-900" : "bg-amber-50 text-amber-950"}`}>
                          {purchased ? <CheckCircle2 size={16} className="shrink-0" /> : <LockKeyhole size={16} className="shrink-0" />}
                          <span>{purchased ? "Accès disponible dans vos achats" : "Paiement requis pour ouvrir le sujet"}</span>
                        </div>
                        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
                          <div>
                            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">{purchased ? "Statut" : "Prix"}</p>
                            <p className={`mt-1 text-lg font-black ${purchased ? "text-emerald-800" : "text-amber-900"}`}>{purchased ? "Payé" : `${paper.price.toLocaleString("fr-FR")} FCFA`}</p>
                          </div>
                          <button type="button" onClick={event => { event.stopPropagation(); onPaperAction(paper, purchased); }} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-black text-white transition ${purchased ? "bg-emerald-700 hover:bg-emerald-800" : "bg-amber-600 hover:bg-amber-700"}`} aria-label={purchased ? `Télécharger ${paper.title}` : `Acheter ${paper.title}`}>
                            {purchased ? <Download size={15} /> : <LockKeyhole size={15} />}
                            {purchased ? "Télécharger" : "Acheter"}
                          </button>
                        </div>
                      </div>
                    </article>
                    </React.Fragment>
                  );
                })}
              </div>
              {totalExplorePages > 1 && (
                <nav aria-label="Pagination des sujets" className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white px-4 py-3 shadow-sm">
                  <button
                    type="button"
                    onClick={() => setExplorePage(page => Math.max(1, page - 1))}
                    disabled={explorePage === 1}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:border-emerald-400 hover:text-emerald-700 disabled:pointer-events-none disabled:opacity-40"
                  >
                    <ChevronLeft size={15} /> Précédent
                  </button>
                  <span className="text-xs font-semibold text-slate-500">
                    Page <strong className="text-slate-900">{explorePage}</strong> sur{" "}
                    <strong className="text-slate-900">{totalExplorePages}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setExplorePage(page => Math.min(totalExplorePages, page + 1))}
                    disabled={explorePage === totalExplorePages}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:border-emerald-400 hover:text-emerald-700 disabled:pointer-events-none disabled:opacity-40"
                  >
                    Suivant <ChevronRight size={15} />
                  </button>
                </nav>
              )}
              </>
            ) : <p className="rounded-2xl border border-dashed border-emerald-200 bg-white p-8 text-center text-sm text-slate-500">Aucun sujet ne correspond à cette recherche.</p>}
              </>
            )}
          </section>
        )}
      </main>

    </div>
  );
}
