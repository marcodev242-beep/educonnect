import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  ChevronRight,
  Download,
  Eye,
  Gift,
  GraduationCap,
  Headphones,
  Heart,
  Info,
  LogOut,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Trash2,
  WalletCards,
  X,
} from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
import { DashboardHeader } from "../components/DashboardHeader";
import { AuthUser, Paper } from "../types";
import { apiUrl } from "../../lib/api";
import { StudentSettingsPage } from "./StudentSettingsPage";

type ProfilePanel = "settings" | "wallet" | "statistics" | "rewards" | "notifications" | "support" | "about";
type ProfileInfoPanel = Exclude<ProfilePanel, "settings">;

export function StudentDashboard({
  profileNavigationKey,
  purchasedPapers,
  savedPapers,
  onRemoveSaved,
  onLogout,
  onFeed,
  onExamCatalog,
  user,
  cartPapers,
  onRemoveFromCart,
  onCheckoutCart,
  onChangePassword,
  onUpdateProfile,
}: {
  profileNavigationKey: number;
  purchasedPapers: Paper[];
  savedPapers: Paper[];
  onRemoveSaved: (paperId: string) => void;
  onLogout: () => void;
  onFeed: () => void;
  onExamCatalog?: () => void;
  user: AuthUser;
  cartPapers: Paper[];
  onRemoveFromCart: (paperId: string) => void;
  onCheckoutCart: () => void;
  onChangePassword: () => void;
  onUpdateProfile: (fullName: string) => Promise<void>;
}) {
  const [tab, setTab] = useState<"overview" | "purchases" | "cart" | "saved">("overview");
  const [activePanel, setActivePanel] = useState<ProfilePanel | null>(null);
  const [viewingPaper, setViewingPaper] = useState<Paper | null>(null);
  const [viewerUrl, setViewerUrl] = useState("");
  const [viewerType, setViewerType] = useState("");
  const [viewerLoading, setViewerLoading] = useState(false);
  const [viewerError, setViewerError] = useState("");
  const [successfulTests, setSuccessfulTests] = useState<number | null>(null);
  const [successfulTestsError, setSuccessfulTestsError] = useState(false);
  const cartTotal = cartPapers.reduce((sum, paper) => sum + paper.price, 0);
  const downloadPaper = (paper: Paper) => {
    if (!paper.fileUrl) return;
    const link = document.createElement("a");
    link.href = paper.fileUrl;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  useEffect(() => {
    setTab("overview");
    setActivePanel(null);
  }, [profileNavigationKey]);

  useEffect(() => {
    const controller = new AbortController();
    setSuccessfulTests(null);
    setSuccessfulTestsError(false);
    fetch(apiUrl("/api/student/exams"), {
      credentials: "include",
      signal: controller.signal,
    })
      .then(async response => {
        if (!response.ok) throw new Error("Impossible de charger les résultats d’examens.");
        return response.json() as Promise<{ exams?: Array<{ note?: number | string | null }> }>;
      })
      .then(data => {
        setSuccessfulTests((data.exams || []).filter(exam =>
          exam.note !== null && exam.note !== undefined && Number(exam.note) >= 10,
        ).length);
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          console.error("Impossible de charger les tests réussis du tableau de bord", error);
          setSuccessfulTestsError(true);
        }
      });

    return () => controller.abort();
  }, [user.id]);

  useEffect(() => {
    if (!viewingPaper?.fileUrl) {
      setViewerUrl("");
      setViewerType("");
      setViewerError("");
      return;
    }

    const controller = new AbortController();
    let objectUrl = "";
    setViewerUrl("");
    setViewerType("");
    setViewerError("");
    setViewerLoading(true);

    const viewPath = viewingPaper.fileUrl.replace(/\/download(?:\?.*)?$/, "/view");
    fetch(apiUrl(viewPath), { credentials: "include", cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error(response.status === 404 ? "Le fichier du sujet est introuvable sur le serveur." : response.status === 403 ? "Cet achat ne donne pas accès au document." : "Impossible de charger le sujet.");
        const file = await response.blob();
        let type = file.type.toLowerCase();
        const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer());
        const startsWith = (...bytes: number[]) => bytes.every((byte, index) => signature[index] === byte);
        if (startsWith(0x25, 0x50, 0x44, 0x46)) type = "application/pdf";
        else if (startsWith(0x89, 0x50, 0x4e, 0x47)) type = "image/png";
        else if (startsWith(0xff, 0xd8, 0xff)) type = "image/jpeg";
        else if (startsWith(0x47, 0x49, 0x46, 0x38)) type = "image/gif";
        else if (startsWith(0x52, 0x49, 0x46, 0x46) && String.fromCharCode(...signature.slice(8, 12)) === "WEBP") type = "image/webp";
        else if (!type || type === "application/octet-stream") {
          const textSample = new TextDecoder().decode(signature).trimStart();
          if (textSample && !signature.some(byte => byte === 0)) type = "text/plain";
        }
        if (!(type.includes("pdf") || type.startsWith("image/") || type.startsWith("text/"))) {
          throw new Error("L’aperçu n’est pas disponible pour ce format. Utilisez le bouton Télécharger pour ouvrir le sujet.");
        }
        objectUrl = URL.createObjectURL(new Blob([file], { type }));
        setViewerType(type);
        setViewerUrl(objectUrl);
      })
      .catch(error => {
        if (!controller.signal.aborted) setViewerError(error instanceof Error ? error.message : "Impossible de charger le sujet.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setViewerLoading(false);
      });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [viewingPaper]);

  const initials = user.name
    .split(" ")
    .filter(Boolean)
    .map(part => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const menuItems = [
    { label: "Mes achats", Icon: ShoppingCart, color: "text-emerald-700", action: () => setTab("purchases") },
    { label: "Mes favoris", Icon: Heart, color: "text-rose-500", action: () => setTab("saved") },
    { label: "Mes téléchargements", Icon: Download, color: "text-emerald-700", action: () => setTab("purchases") },
    { label: "Mes statistiques", Icon: BarChart3, color: "text-emerald-700", action: () => setActivePanel("statistics") },
    { label: "Mes récompenses", Icon: Gift, color: "text-emerald-700", action: () => setActivePanel("rewards") },
    { label: "Notifications", Icon: Bell, color: "text-emerald-700", action: () => setActivePanel("notifications") },
    { label: "Aide & Support", Icon: Headphones, color: "text-slate-600", action: () => setActivePanel("support") },
    { label: "À propos", Icon: Info, color: "text-emerald-700", action: () => setActivePanel("about") },
  ];

  const panelContent: Record<ProfileInfoPanel, { title: string; description: string }> = {
    wallet: {
      title: "Portefeuille",
      description: "Le portefeuille et les recharges ne sont pas encore disponibles. Vous pouvez payer vos sujets au moment de l’achat.",
    },
    statistics: {
      title: "Mes statistiques",
      description: `Vous avez ${purchasedPapers.length} achat${purchasedPapers.length === 1 ? "" : "s"}, ${savedPapers.length} favori${savedPapers.length === 1 ? "" : "s"} et ${successfulTests === null ? "—" : successfulTests} test${successfulTests === 1 ? "" : "s"} réussi${successfulTests === 1 ? "" : "s"}.`,
    },
    rewards: {
      title: "Mes récompenses",
      description: "Aucune récompense n’est disponible pour le moment.",
    },
    notifications: {
      title: "Notifications",
      description: "Vous n’avez pas de nouvelle notification.",
    },
    support: {
      title: "Aide & Support",
      description: "Pour obtenir de l’aide, contactez l’équipe EduConnect ou l’administration de votre établissement.",
    },
    about: {
      title: "À propos d’EduConnect",
      description: "EduConnect Congo rassemble des sujets et des ressources scolaires pour accompagner les élèves et les enseignants.",
    },
  };

  const statCards = [
    { label: "Mes achats", value: purchasedPapers.length, Icon: ShoppingCart, tone: "bg-emerald-50 text-emerald-700" },
    { label: "Favoris", value: savedPapers.length, Icon: Heart, tone: "bg-sky-50 text-sky-600" },
    { label: "Tests réussis", value: successfulTests ?? "—", Icon: GraduationCap, tone: "bg-amber-50 text-amber-600" },
  ];

  if (activePanel === "settings") {
    return (
      <StudentSettingsPage
        user={user}
        onBack={() => setActivePanel(null)}
        onLogout={onLogout}
        onChangePassword={onChangePassword}
        onUpdateProfile={onUpdateProfile}
      />
    );
  }

  if (tab === "overview") {
    return (
      <div className="app-shell min-h-screen">
        <main className="mx-auto max-w-7xl space-y-4 px-4 pb-32 pt-5 sm:space-y-5 sm:pt-7">
          <h1 className="sr-only">Profil</h1>
          <header className="flex items-center justify-between gap-4">
            <button type="button" onClick={onFeed} aria-label="Retour à l’accueil" className="rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700">
              <BrandLogo className="w-[190px] sm:w-[220px]" />
            </button>
            <button
              type="button"
              onClick={() => setActivePanel("settings")}
              aria-label="Paramètres du compte"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-slate-900 transition hover:bg-emerald-50 hover:text-emerald-800"
            >
              <Settings size={27} />
            </button>
          </header>

          <button
            type="button"
            onClick={() => setActivePanel("settings")}
            aria-label="Afficher les informations du compte"
            className="flex w-full items-center gap-4 rounded-[28px] border border-emerald-100 bg-gradient-to-br from-white to-emerald-50/80 p-4 text-left shadow-[0_12px_30px_rgba(15,23,42,0.05)] transition hover:border-emerald-200 sm:p-5 lg:p-7"
          >
            <span aria-hidden="true" className="grid h-[82px] w-[82px] shrink-0 place-items-center rounded-full border-4 border-white bg-gradient-to-br from-emerald-100 to-teal-200 text-2xl font-black text-emerald-900 shadow-sm lg:h-24 lg:w-24 lg:text-3xl">
              {initials}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xl font-black leading-tight text-slate-950 sm:text-2xl lg:text-3xl">{user.name}</span>
              <span className="mt-1 block truncate text-sm font-semibold text-slate-700 lg:text-base">{user.email || "Adresse e-mail non renseignée"}</span>
              <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-black text-emerald-800">
                <GraduationCap size={15} className="text-emerald-700" />
                {user.verified ? "Compte vérifié" : "Utilisateur élève"}
              </span>
            </span>
            <ChevronRight size={22} className="shrink-0 text-slate-800" />
          </button>

          <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
          <section className="flex items-center justify-between gap-4 rounded-[28px] bg-gradient-to-r from-emerald-500 via-emerald-700 to-emerald-900 p-5 text-white shadow-[0_14px_30px_rgba(4,120,87,0.2)] sm:px-7 lg:col-span-4 lg:p-6">
            <div className="flex min-w-0 items-center gap-4">
              <WalletCards size={42} className="shrink-0 text-white" />
              <div className="border-r border-white/50 pr-4 sm:pr-7">
                <p className="text-sm font-bold text-emerald-50">Mon solde</p>
                <p className="mt-1 text-2xl font-black leading-none sm:text-3xl">— FCFA</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActivePanel("wallet")}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-black text-emerald-800 transition hover:bg-emerald-50 sm:px-5"
            >
              <WalletCards size={17} /> Recharger
            </button>
          </section>

          <section className="grid grid-cols-3 gap-2 sm:gap-3 lg:col-span-8" aria-label="Résumé du compte">
            {statCards.map(({ label, value, Icon, tone }) => (
              <div key={label} className="flex min-w-0 items-center gap-2 rounded-[22px] border border-slate-200/80 bg-white p-2.5 shadow-[0_6px_18px_rgba(15,23,42,0.05)] sm:gap-3 sm:p-3.5">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${tone}`}>
                  <Icon size={20} fill={Icon === Heart ? "currentColor" : "none"} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xl font-black leading-none text-slate-950 sm:text-2xl">{value}</span>
                  <span className="mt-1 block truncate text-[10px] font-bold text-slate-600 sm:text-xs">{label}</span>
                </span>
              </div>
            ))}
            {successfulTestsError && <p role="status" className="col-span-3 text-xs font-semibold text-amber-800">Impossible de charger le nombre de tests réussis pour le moment.</p>}
          </section>

          <nav aria-label="Rubriques du profil" className="overflow-hidden rounded-[28px] border border-slate-200 bg-white px-5 shadow-[0_8px_24px_rgba(15,23,42,0.04)] lg:col-span-8 lg:grid lg:grid-cols-2 lg:gap-3 lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent lg:px-0 lg:shadow-none">
            {menuItems.map(({ label, Icon, color, action }, index) => (
              <button
                key={label}
                type="button"
                onClick={action}
                className={`flex min-h-[58px] w-full items-center gap-4 text-left transition hover:bg-emerald-50/60 lg:min-h-[72px] lg:rounded-[22px] lg:border lg:border-slate-200/80 lg:bg-white lg:px-4 lg:py-3 lg:shadow-[0_8px_24px_rgba(15,23,42,0.04)] lg:hover:border-emerald-200 ${index < menuItems.length - 1 ? "border-b border-slate-200/80 lg:border-b-slate-200/80" : ""}`}
              >
                <Icon size={24} className={`shrink-0 ${color}`} fill={Icon === Heart ? "currentColor" : "none"} />
                <span className="min-w-0 flex-1 text-[15px] font-bold text-slate-900 sm:text-base">{label}</span>
                <ChevronRight size={21} className="shrink-0 text-slate-500" />
              </button>
            ))}
          </nav>

          <section className="flex items-center gap-4 rounded-[26px] border border-emerald-100 bg-gradient-to-r from-emerald-50 to-white p-4 sm:px-5 lg:col-span-4 lg:flex-col lg:items-start lg:justify-center lg:p-6">
            <ShieldCheck size={38} className="shrink-0 text-emerald-700" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-black text-slate-900">Compte sécurisé</p>
              <p className="mt-0.5 text-xs font-semibold text-slate-600">Vos données sont protégées</p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-700 px-3 py-2 text-[11px] font-black text-emerald-800 transition hover:bg-emerald-700 hover:text-white sm:px-4 sm:text-xs"
            >
              <LogOut size={15} /> Se déconnecter
            </button>
          </section>
          </div>
        </main>

        {activePanel && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm" onClick={() => setActivePanel(null)}>
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="student-profile-panel-title"
              className="w-full max-w-md rounded-[28px] border border-white/70 bg-white p-5 shadow-2xl sm:p-6"
              onClick={event => event.stopPropagation()}
            >
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h2 id="student-profile-panel-title" className="text-lg font-black text-slate-950">{panelContent[activePanel].title}</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{panelContent[activePanel].description}</p>
                </div>
                <button type="button" onClick={() => setActivePanel(null)} aria-label="Fermer" className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100">
                  <X size={18} />
                </button>
              </div>
              {activePanel === "statistics" && (
                <div className="mt-5 grid grid-cols-3 gap-2">
                  {statCards.map(item => (
                    <div key={item.label} className="rounded-2xl bg-slate-50 p-3 text-center">
                      <p className="text-xl font-black text-slate-900">{item.value}</p>
                      <p className="mt-1 text-[10px] font-bold text-slate-500">{item.label}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="app-shell min-h-screen">
      <DashboardHeader role="student" name={user.name} onLogout={onLogout} onFeed={onFeed} onExamCatalog={onExamCatalog} />
      <div className="max-w-6xl mx-auto px-4 pt-6 pb-12">
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <button onClick={() => setTab("overview")} className="mb-2 inline-flex items-center gap-1 text-xs font-bold text-emerald-800 hover:text-emerald-950">
              <ChevronRight size={14} className="rotate-180" /> Mon profil
            </button>
            <h2 className="text-xl font-black text-slate-900">
              {tab === "purchases" ? "Mes achats" : tab === "cart" ? "Mon panier" : "Mes favoris"}
            </h2>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setTab("purchases")} aria-label="Mes achats" className={`rounded-full p-2.5 ${tab === "purchases" ? "bg-emerald-700 text-white" : "bg-white text-slate-500"}`}><Download size={16} /></button>
            <button onClick={() => setTab("cart")} aria-label="Mon panier" className={`rounded-full p-2.5 ${tab === "cart" ? "bg-emerald-700 text-white" : "bg-white text-slate-500"}`}><ShoppingCart size={16} /></button>
            <button onClick={() => setTab("saved")} aria-label="Mes favoris" className={`rounded-full p-2.5 ${tab === "saved" ? "bg-emerald-700 text-white" : "bg-white text-slate-500"}`}><Heart size={16} /></button>
          </div>
        </div>

        {tab === "purchases" && (
          <div className="mt-6 space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-black uppercase tracking-[0.22em] text-slate-400">Bibliothèque</p>
              <button onClick={onFeed} className="text-xs font-bold text-green-600 hover:text-green-700">Découvrir le catalogue</button>
            </div>
            {purchasedPapers.length === 0 ? (
              <div className="rounded-[1.75rem] border border-dashed border-slate-200 bg-white/80 p-10 text-center shadow-[0_18px_50px_rgba(15,23,42,0.04)] backdrop-blur-xl">
                <BookOpen size={34} className="mx-auto mb-3 text-slate-200" />
                <p className="text-base font-bold text-slate-700">Aucun achat pour le moment</p>
                <p className="mt-2 text-sm text-slate-500">Choisissez un sujet dans le catalogue pour le télécharger.</p>
                <button onClick={onFeed} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-green-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-green-700">
                  Parcourir les sujets <ArrowRight size={14} />
                </button>
              </div>
            ) : purchasedPapers.map((p) => (
              <div key={p.id} className="rounded-[1.75rem] border border-white/70 bg-white/85 p-4 shadow-[0_18px_50px_rgba(15,23,42,0.08)] backdrop-blur-xl">
                <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-2xl text-xs font-black text-white shadow-lg"
                    style={{ background: `linear-gradient(135deg, ${p.school.color || '#22c55e'}, rgba(15,23,42,0.16))` }}
                  >
                    {p.school.short}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-black text-slate-800">{p.title}</p>
                    <p className="mt-1 text-xs text-slate-500">{p.level} · {p.subject}</p>
                  </div>
                  <button onClick={() => setViewingPaper(p)} disabled={!p.fileUrl} className="inline-flex items-center justify-center gap-2 rounded-full border border-emerald-200 bg-white px-3 py-2 text-[10px] font-black uppercase tracking-[0.08em] text-emerald-800 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:text-slate-300 sm:text-[11px] sm:tracking-[0.12em]">
                    <Eye size={12} /> Consulter
                  </button>
                  <button onClick={() => downloadPaper(p)} disabled={!p.fileUrl} className="inline-flex items-center justify-center gap-2 rounded-full bg-emerald-600 px-3 py-2 text-[10px] font-black uppercase tracking-[0.08em] text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300 sm:text-[11px] sm:tracking-[0.12em]">
                    <Download size={11} /> Télécharger
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "cart" && (
          <div className="mt-6 space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-black uppercase tracking-[0.22em] text-slate-400">Panier d'achat</p>
              <button onClick={onFeed} className="text-xs font-bold text-green-600 hover:text-green-700">Ajouter des sujets</button>
            </div>
            {cartPapers.length === 0 ? (
              <div className="rounded-[1.75rem] border border-dashed border-slate-200 bg-white/80 p-10 text-center shadow-[0_18px_50px_rgba(15,23,42,0.04)] backdrop-blur-xl">
                <ShoppingCart size={34} className="mx-auto mb-3 text-slate-200" />
                <p className="text-base font-bold text-slate-700">Votre panier est vide</p>
                <p className="mt-2 text-sm text-slate-500">Ajoutez des sujets depuis la page de publication.</p>
              </div>
            ) : (
              <div className="rounded-[1.75rem] border border-white/70 bg-white/85 p-4 shadow-[0_18px_50px_rgba(15,23,42,0.08)] backdrop-blur-xl">
                <div className="space-y-3">
                  {cartPapers.map((p) => (
                    <div key={p.id} className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-black text-slate-800">{p.title}</p>
                        <p className="mt-1 text-xs text-slate-500">{p.level} · {p.subject}</p>
                      </div>
                      <span className="text-sm font-black text-green-700">{p.price.toLocaleString("fr-FR")} F</span>
                      <button onClick={() => onRemoveFromCart(p.id)} className="rounded-full p-2 text-slate-300 hover:bg-red-50 hover:text-red-500">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-slate-500">Total <span className="text-xl font-black text-slate-900">{cartTotal.toLocaleString("fr-FR")} FCFA</span></p>
                  <button onClick={onCheckoutCart} className="rounded-xl bg-green-600 px-4 py-3 text-sm font-black text-white hover:bg-green-700">
                    Valider le panier
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === "saved" && (
          savedPapers.length === 0 ? (
            <div className="mt-6 rounded-[1.75rem] border border-dashed border-slate-200 bg-white/80 p-10 text-center shadow-[0_18px_50px_rgba(15,23,42,0.04)]">
              <Heart size={32} className="mx-auto mb-3 text-slate-200" />
              <p className="text-base font-bold text-slate-700">Aucun favori enregistré</p>
              <p className="mt-2 text-sm text-slate-500">Sauvegardez les sujets qui vous intéressent pour les retrouver ici.</p>
              <button onClick={onFeed} className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">
                Explorer les sujets <ArrowRight size={14} />
              </button>
            </div>
          ) : (
            <div className="mt-6 space-y-3">
              {savedPapers.map(paper => (
                <article key={paper.id} className="flex items-center gap-3 rounded-[24px] border border-slate-100 bg-white p-4 shadow-[0_12px_30px_rgba(29,45,38,0.06)]">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-xs font-black text-emerald-800">
                    {paper.school.short}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-black text-slate-900">{paper.title}</p>
                    <p className="mt-1 text-xs text-slate-500">{paper.level} · {paper.subject}</p>
                  </div>
                  <span className="hidden text-sm font-black text-emerald-800 sm:block">{paper.price.toLocaleString("fr-FR")} FCFA</span>
                  <button
                    type="button"
                    onClick={() => onRemoveSaved(paper.id)}
                    aria-label={`Retirer ${paper.title} des favoris`}
                    className="rounded-full p-2 text-rose-500 transition hover:bg-rose-50"
                  >
                    <Heart size={17} fill="currentColor" />
                  </button>
                </article>
              ))}
            </div>
          )
        )}
      </div>
      {viewingPaper && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={`Consultation de ${viewingPaper.title}`}>
          <div className="flex h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-3 sm:flex-nowrap sm:gap-3 sm:px-4">
              <p className="min-w-0 flex-1 truncate text-sm font-black text-slate-800">{viewingPaper.title}</p>
              <button onClick={() => downloadPaper(viewingPaper)} className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white"><Download size={14}/><span className="hidden sm:inline">Télécharger</span></button>
              <button onClick={() => setViewingPaper(null)} aria-label="Fermer" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={18}/></button>
            </div>
            <div className="relative min-h-0 flex-1 bg-slate-100">
              {viewerLoading && <div className="absolute inset-0 z-10 grid place-items-center text-sm font-semibold text-slate-500">Chargement du sujet…</div>}
              {viewerError && <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 p-6 text-center"><p className="max-w-md text-sm font-semibold text-slate-600">{viewerError}</p><button onClick={() => downloadPaper(viewingPaper)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold text-white"><Download size={15}/> Télécharger le sujet</button></div>}
              {viewerUrl && viewerType.startsWith("image/") && <div className="grid h-full w-full place-items-center overflow-auto p-3 sm:p-6"><img src={viewerUrl} alt={viewingPaper.title} className="max-h-full max-w-full object-contain" /></div>}
              {viewerUrl && !viewerType.startsWith("image/") && <iframe title={viewingPaper.title} src={viewerUrl} className="h-full w-full border-0" />}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
