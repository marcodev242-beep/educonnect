import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Bell,
  ChevronRight,
  Info,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  Moon,
  Settings,
  UserRound,
  X,
} from "lucide-react";
import type { AuthUser } from "../types";

type SettingsDialog = "profile" | "addresses" | "about" | "contact" | null;

function PreferenceSwitch({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? "bg-emerald-700" : "bg-slate-300"}`}
    >
      <span className={`absolute top-0.5 grid h-5 w-5 place-items-center rounded-full bg-white shadow transition-transform ${checked ? "translate-x-[22px]" : "translate-x-0.5"}`} />
    </button>
  );
}

export function StudentSettingsPage({
  user,
  onBack,
  onLogout,
  onChangePassword,
  onUpdateProfile,
}: {
  user: AuthUser;
  onBack: () => void;
  onLogout: () => void;
  onChangePassword: () => void;
  onUpdateProfile: (fullName: string) => Promise<void>;
}) {
  const [dialog, setDialog] = useState<SettingsDialog>(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    () => localStorage.getItem("educonnect-notifications-enabled") !== "false",
  );
  const [darkModeEnabled, setDarkModeEnabled] = useState(
    () => localStorage.getItem("educonnect-theme") === "dark",
  );
  const [fullName, setFullName] = useState(user.name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    localStorage.setItem("educonnect-notifications-enabled", String(notificationsEnabled));
  }, [notificationsEnabled]);

  useEffect(() => {
    localStorage.setItem("educonnect-theme", darkModeEnabled ? "dark" : "light");
    document.documentElement.classList.toggle("dark", darkModeEnabled);
  }, [darkModeEnabled]);

  useEffect(() => {
    setFullName(user.name);
  }, [user.name]);

  const saveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = fullName.trim();
    if (!name) {
      setError("Saisissez votre nom complet.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await onUpdateProfile(name);
      setDialog(null);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Impossible de modifier le profil.");
    } finally {
      setSaving(false);
    }
  };

  const openDialog = (nextDialog: SettingsDialog) => {
    setError("");
    setDialog(nextDialog);
  };

  const otherDialogContent = {
    addresses: {
      title: "Gérer mes adresses",
      description: "La gestion des adresses n’est pas encore disponible.",
      Icon: MapPin,
    },
    about: {
      title: "À propos d’EduConnect",
      description: "EduConnect Congo rassemble des sujets et des ressources scolaires pour accompagner les élèves et les enseignants.",
      Icon: Info,
    },
    contact: {
      title: "Nous contacter",
      description: "Pour obtenir de l’aide, contactez l’administration de votre établissement.",
      Icon: Mail,
    },
  };
  const DialogIcon = dialog && dialog !== "profile" ? otherDialogContent[dialog].Icon : UserRound;

  return (
    <div className="app-shell min-h-screen">
      <main className="mx-auto max-w-xl space-y-5 px-4 pb-32 pt-5 sm:pt-7 lg:max-w-4xl lg:space-y-7">
        <header className="flex items-center gap-3">
          <button type="button" onClick={onBack} aria-label="Retour au profil" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-slate-700 transition hover:bg-emerald-50">
            <ArrowLeft size={20} />
          </button>
          <h1 className="flex-1 text-center text-base font-black text-slate-950">Paramètres</h1>
          <span aria-hidden="true" className="grid h-10 w-10 place-items-center text-emerald-700"><Settings size={19} /></span>
        </header>

        <div className="grid gap-5 md:grid-cols-2 md:gap-6">
        <section aria-labelledby="settings-account-heading">
          <h2 id="settings-account-heading" className="mb-2 px-1 text-xs font-black text-slate-900">Compte</h2>
          <div className="overflow-hidden rounded-[22px] border border-slate-100 bg-white px-4 shadow-[0_8px_24px_rgba(15,23,42,0.04)]">
            <button type="button" onClick={() => openDialog("profile")} className="flex min-h-[54px] w-full items-center gap-3 border-b border-slate-100 text-left">
              <UserRound size={18} className="shrink-0 text-slate-700" />
              <span className="flex-1 text-xs font-semibold text-slate-800">Modifier mon profil</span>
              <ChevronRight size={17} className="text-slate-400" />
            </button>
            <button type="button" onClick={onChangePassword} className="flex min-h-[54px] w-full items-center gap-3 border-b border-slate-100 text-left">
              <KeyRound size={18} className="shrink-0 text-slate-700" />
              <span className="flex-1 text-xs font-semibold text-slate-800">Changer mon mot de passe</span>
              <ChevronRight size={17} className="text-slate-400" />
            </button>
            <button type="button" onClick={() => openDialog("addresses")} className="flex min-h-[54px] w-full items-center gap-3 text-left">
              <MapPin size={18} className="shrink-0 text-slate-700" />
              <span className="flex-1 text-xs font-semibold text-slate-800">Gérer mes adresses</span>
              <ChevronRight size={17} className="text-slate-400" />
            </button>
          </div>
        </section>

        <section aria-labelledby="settings-notifications-heading">
          <h2 id="settings-notifications-heading" className="mb-2 px-1 text-xs font-black text-slate-900">Notifications</h2>
          <div className="flex min-h-[58px] items-center gap-3 rounded-[22px] border border-slate-100 bg-white px-4 shadow-[0_8px_24px_rgba(15,23,42,0.04)]">
            <Bell size={18} className="shrink-0 text-slate-700" />
            <span className="flex-1 text-xs font-semibold text-slate-800">Recevoir les notifications</span>
            <PreferenceSwitch checked={notificationsEnabled} label="Recevoir les notifications" onChange={() => setNotificationsEnabled(enabled => !enabled)} />
          </div>
        </section>

        <section aria-labelledby="settings-appearance-heading">
          <h2 id="settings-appearance-heading" className="mb-2 px-1 text-xs font-black text-slate-900">Apparence</h2>
          <div className="flex min-h-[58px] items-center gap-3 rounded-[22px] border border-slate-100 bg-white px-4 shadow-[0_8px_24px_rgba(15,23,42,0.04)]">
            <Moon size={18} className="shrink-0 text-slate-700" />
            <span className="flex-1 text-xs font-semibold text-slate-800">Mode sombre</span>
            <PreferenceSwitch checked={darkModeEnabled} label="Mode sombre" onChange={() => setDarkModeEnabled(enabled => !enabled)} />
          </div>
        </section>

        <section aria-labelledby="settings-other-heading">
          <h2 id="settings-other-heading" className="mb-2 px-1 text-xs font-black text-slate-900">Autres</h2>
          <div className="overflow-hidden rounded-[22px] border border-slate-100 bg-white px-4 shadow-[0_8px_24px_rgba(15,23,42,0.04)]">
            <button type="button" onClick={() => openDialog("about")} className="flex min-h-[54px] w-full items-center gap-3 border-b border-slate-100 text-left">
              <Info size={18} className="shrink-0 text-slate-700" />
              <span className="flex-1 text-xs font-semibold text-slate-800">À propos d’EduConnect</span>
              <ChevronRight size={17} className="text-slate-400" />
            </button>
            <button type="button" onClick={() => openDialog("contact")} className="flex min-h-[54px] w-full items-center gap-3 border-b border-slate-100 text-left">
              <Mail size={18} className="shrink-0 text-slate-700" />
              <span className="flex-1 text-xs font-semibold text-slate-800">Nous contacter</span>
              <ChevronRight size={17} className="text-slate-400" />
            </button>
            <button type="button" onClick={onLogout} className="flex min-h-[54px] w-full items-center gap-3 text-left text-rose-600">
              <LogOut size={18} className="shrink-0" />
              <span className="flex-1 text-xs font-semibold">Déconnexion</span>
            </button>
          </div>
        </section>
        </div>
      </main>

      {dialog && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm" onClick={() => setDialog(null)}>
          <section role="dialog" aria-modal="true" aria-labelledby="settings-dialog-title" className="w-full max-w-md rounded-[26px] bg-white p-5 shadow-2xl" onClick={event => event.stopPropagation()}>
            <header className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-800"><DialogIcon size={19} /></span>
              <div className="min-w-0 flex-1">
                <h2 id="settings-dialog-title" className="text-base font-black text-slate-950">
                  {dialog === "profile" ? "Modifier mon profil" : otherDialogContent[dialog].title}
                </h2>
                {dialog !== "profile" && <p className="mt-2 text-sm leading-6 text-slate-600">{otherDialogContent[dialog].description}</p>}
              </div>
              <button type="button" onClick={() => setDialog(null)} aria-label="Fermer" className="rounded-full p-2 text-slate-500 hover:bg-slate-100"><X size={17} /></button>
            </header>
            {dialog === "profile" ? (
              <form onSubmit={event => void saveProfile(event)} className="mt-5 space-y-4">
                <label className="block text-xs font-bold text-slate-600">
                  Nom complet
                  <input value={fullName} onChange={event => setFullName(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" />
                </label>
                <p className="text-xs text-slate-500">Adresse e-mail : {user.email}</p>
                {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{error}</p>}
                <button type="submit" disabled={saving} className="w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-black text-white disabled:opacity-60">
                  {saving ? "Enregistrement…" : "Enregistrer"}
                </button>
              </form>
            ) : (
              <button type="button" onClick={() => setDialog(null)} className="mt-5 w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-black text-white">Fermer</button>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
