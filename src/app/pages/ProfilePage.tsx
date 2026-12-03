import React, { useEffect, useState } from "react";
import {
  BarChart3,
  Bell,
  ChevronRight,
  Download,
  Gift,
  GraduationCap,
  Headphones,
  Heart,
  Info,
  LogOut,
  Settings,
  ShieldCheck,
  ShoppingCart,
  WalletCards,
  X,
} from "lucide-react";
import { apiUrl } from "../../lib/api";
import type { AuthUser } from "../types";
import { BrandLogo } from "../components/BrandLogo";

type ProfilePanel = "settings" | "wallet" | "statistics" | "rewards" | "notifications" | "support" | "about";

export function ProfilePage({
  user,
  purchasesCount,
  favoritesCount,
  onHome,
  onOpenPurchases,
  onOpenFavorites,
  onOpenTests,
  onLogout,
}: {
  user: AuthUser;
  purchasesCount: number;
  favoritesCount: number;
  onHome: () => void;
  onOpenPurchases: () => void;
  onOpenFavorites: () => void;
  onOpenTests: () => void;
  onLogout: () => void;
}) {
  const [activePanel, setActivePanel] = useState<ProfilePanel | null>(null);
  const [successfulTests, setSuccessfulTests] = useState<number | null>(null);
  const [successfulTestsError, setSuccessfulTestsError] = useState(false);
  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .map(part => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const roleLabel = user.role === "student"
    ? "Élève"
    : user.role === "teacher"
      ? "Enseignant"
      : user.role === "school"
        ? "Établissement"
        : "Administrateur";

  useEffect(() => {
    if (user.role !== "student") {
      setSuccessfulTests(null);
      setSuccessfulTestsError(false);
      return;
    }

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
        const passed = (data.exams || []).filter(exam =>
          exam.note !== null && exam.note !== undefined && Number(exam.note) >= 10,
        ).length;
        setSuccessfulTests(passed);
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          console.error("Impossible de charger les tests réussis du profil", error);
          setSuccessfulTestsError(true);
        }
      });

    return () => controller.abort();
  }, [user.id, user.role]);

  const menuItems = [
    { label: "Mes achats", Icon: ShoppingCart, color: "text-emerald-700", action: onOpenPurchases },
    { label: "Mes favoris", Icon: Heart, color: "text-rose-500", action: onOpenFavorites },
    { label: "Mes téléchargements", Icon: Download, color: "text-emerald-700", action: onOpenPurchases },
    { label: "Mes statistiques", Icon: BarChart3, color: "text-emerald-700", action: () => setActivePanel("statistics") },
    { label: "Mes récompenses", Icon: Gift, color: "text-emerald-700", action: () => setActivePanel("rewards") },
    { label: "Notifications", Icon: Bell, color: "text-emerald-700", action: () => setActivePanel("notifications") },
    { label: "Aide & Support", Icon: Headphones, color: "text-slate-600", action: () => setActivePanel("support") },
    { label: "À propos", Icon: Info, color: "text-emerald-700", action: () => setActivePanel("about") },
  ];

  const panelContent: Record<ProfilePanel, { title: string; description: string }> = {
    settings: {
      title: "Paramètres du compte",
      description: "Consultez les informations associées à votre compte EduConnect.",
    },
    wallet: {
      title: "Portefeuille",
      description: "Le portefeuille et les recharges ne sont pas encore disponibles. Vous pouvez payer vos sujets au moment de l’achat.",
    },
    statistics: {
      title: "Mes statistiques",
      description: `Vous avez ${purchasesCount} achat${purchasesCount === 1 ? "" : "s"}, ${favoritesCount} favori${favoritesCount === 1 ? "" : "s"} et ${successfulTests === null ? "—" : successfulTests} test${successfulTests === 1 ? "" : "s"} réussi${successfulTests === 1 ? "" : "s"}.`,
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
    { label: "Mes achats", value: purchasesCount, Icon: ShoppingCart, tone: "bg-emerald-50 text-emerald-700", action: onOpenPurchases },
    { label: "Favoris", value: favoritesCount, Icon: Heart, tone: "bg-sky-50 text-sky-600", action: onOpenFavorites },
    { label: "Tests réussis", value: successfulTests ?? "—", Icon: GraduationCap, tone: "bg-amber-50 text-amber-600", action: onOpenTests },
  ];

  return (
    <div className="app-shell min-h-screen">
      <main className="mx-auto max-w-xl space-y-4 px-4 pb-32 pt-5 sm:space-y-5 sm:pt-7">
        <h1 className="sr-only">Profil</h1>
        <header className="flex items-center justify-between gap-4">
          <button type="button" onClick={onHome} aria-label="Retour à l’accueil" className="rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700">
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
          className="flex w-full items-center gap-4 rounded-[28px] border border-emerald-100 bg-gradient-to-br from-white to-emerald-50/80 p-4 text-left shadow-[0_12px_30px_rgba(15,23,42,0.05)] transition hover:border-emerald-200 sm:p-5"
        >
          <span
            aria-hidden="true"
            className="grid h-[82px] w-[82px] shrink-0 place-items-center rounded-full border-4 border-white bg-gradient-to-br from-emerald-100 to-teal-200 text-2xl font-black text-emerald-900 shadow-sm"
          >
            {initials}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xl font-black leading-tight text-slate-950 sm:text-2xl">{user.name}</span>
            <span className="mt-1 block truncate text-sm font-semibold text-slate-700">{user.email || "Adresse e-mail non renseignée"}</span>
            <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-black text-emerald-800">
              {user.verified ? <ShieldCheck size={15} className="text-emerald-700" /> : <GraduationCap size={15} className="text-emerald-700" />}
              {user.verified ? "Compte vérifié" : roleLabel}
            </span>
          </span>
          <ChevronRight size={22} className="shrink-0 text-slate-800" />
        </button>

        <section className="flex items-center justify-between gap-4 rounded-[28px] bg-gradient-to-r from-emerald-500 via-emerald-700 to-emerald-900 p-5 text-white shadow-[0_14px_30px_rgba(4,120,87,0.2)] sm:px-7">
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

        <section className="grid grid-cols-3 gap-2 sm:gap-3" aria-label="Résumé du compte">
          {statCards.map(({ label, value, Icon, tone, action }) => (
            <button key={label} type="button" onClick={action} aria-label={`Ouvrir ${label}`} className="flex min-w-0 items-center gap-2 rounded-[22px] border border-slate-200/80 bg-white p-2.5 text-left shadow-[0_6px_18px_rgba(15,23,42,0.05)] transition hover:border-emerald-200 sm:gap-3 sm:p-3.5">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${tone}`}>
                <Icon size={20} fill={Icon === Heart ? "currentColor" : "none"} />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xl font-black leading-none text-slate-950 sm:text-2xl">{value}</span>
                <span className="mt-1 block truncate text-[10px] font-bold text-slate-600 sm:text-xs">{label}</span>
              </span>
            </button>
          ))}
        </section>
        {successfulTestsError && <p role="status" className="text-xs font-semibold text-amber-800">Impossible de charger le nombre de tests réussis pour le moment.</p>}

        <nav aria-label="Rubriques du profil" className="overflow-hidden rounded-[28px] border border-slate-200 bg-white px-5 shadow-[0_8px_24px_rgba(15,23,42,0.04)]">
          {menuItems.map(({ label, Icon, color, action }, index) => (
            <button
              key={label}
              type="button"
              onClick={action}
              className={`flex min-h-[58px] w-full items-center gap-4 text-left transition hover:bg-emerald-50/60 ${index < menuItems.length - 1 ? "border-b border-slate-200/80" : ""}`}
            >
              <Icon size={24} className={`shrink-0 ${color}`} fill={Icon === Heart ? "currentColor" : "none"} />
              <span className="min-w-0 flex-1 text-[15px] font-bold text-slate-900 sm:text-base">{label}</span>
              <ChevronRight size={21} className="shrink-0 text-slate-500" />
            </button>
          ))}
        </nav>

        <section className="flex items-center gap-4 rounded-[26px] border border-emerald-100 bg-gradient-to-r from-emerald-50 to-white p-4 sm:px-5">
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
      </main>

      {activePanel && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm" onClick={() => setActivePanel(null)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-panel-title"
            className="w-full max-w-md rounded-[28px] border border-white/70 bg-white p-5 shadow-2xl sm:p-6"
            onClick={event => event.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 id="profile-panel-title" className="text-lg font-black text-slate-950">{panelContent[activePanel].title}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">{panelContent[activePanel].description}</p>
              </div>
              <button type="button" onClick={() => setActivePanel(null)} aria-label="Fermer" className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100">
                <X size={18} />
              </button>
            </div>
            {activePanel === "settings" && (
              <div className="mt-5 space-y-3 rounded-2xl bg-slate-50 p-4 text-sm">
                <p><span className="font-bold text-slate-500">Nom :</span> <span className="font-semibold text-slate-900">{user.name}</span></p>
                <p><span className="font-bold text-slate-500">E-mail :</span> <span className="font-semibold text-slate-900">{user.email || "Non renseigné"}</span></p>
                {user.phone && <p><span className="font-bold text-slate-500">Téléphone :</span> <span className="font-semibold text-slate-900">{user.phone}</span></p>}
                <p><span className="font-bold text-slate-500">Type de compte :</span> <span className="font-semibold text-slate-900">{roleLabel}</span></p>
              </div>
            )}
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
