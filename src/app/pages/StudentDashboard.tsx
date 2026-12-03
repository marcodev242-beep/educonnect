import React, { useEffect, useState } from "react";
import { Download, Heart, BookOpen, Sparkles, ArrowRight, ShoppingCart, Trash2, Eye, X } from "lucide-react";
import { DashboardHeader } from "../components/DashboardHeader";
import { AuthUser, Paper } from "../types";
import { apiUrl } from "../../lib/api";

export function StudentDashboard({
  purchasedPapers,
  onLogout,
  onFeed,
  onExamCatalog,
  user,
  cartPapers,
  onRemoveFromCart,
  onCheckoutCart,
}: {
  purchasedPapers: Paper[];
  onLogout: () => void;
  onFeed: () => void;
  onExamCatalog?: () => void;
  user: AuthUser;
  cartPapers: Paper[];
  onRemoveFromCart: (paperId: string) => void;
  onCheckoutCart: () => void;
}) {
  const [tab, setTab] = useState<"purchases" | "cart" | "saved">("purchases");
  const [viewingPaper, setViewingPaper] = useState<Paper | null>(null);
  const [viewerUrl, setViewerUrl] = useState("");
  const [viewerType, setViewerType] = useState("");
  const [viewerLoading, setViewerLoading] = useState(false);
  const [viewerError, setViewerError] = useState("");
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

  return (
    <div className="app-shell min-h-screen">
      <DashboardHeader role="student" name={user.name} onLogout={onLogout} onFeed={onFeed} onExamCatalog={onExamCatalog} />
      <div className="max-w-6xl mx-auto px-4 pt-6 pb-12">
        <div className="dashboard-hero p-6 text-white">
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-xl">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.26em] text-emerald-50">
                <Sparkles size={12} /> Tableau de bord
              </div>
              <h1 className="dashboard-title text-3xl leading-tight sm:text-4xl">Bienvenue, {user.name}</h1>
              <p className="mt-2 text-sm text-emerald-50/80 sm:text-base">
                Retrouvez vos documents déjà achetés, suivez votre progression et accédez rapidement à vos matières favorites.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex gap-1 rounded-2xl border border-white/80 bg-white/85 p-1 shadow-[0_18px_50px_rgba(15,23,42,0.08)] backdrop-blur-xl">
          {([
            ["purchases", "Mes Achats", Download],
            ["cart", "Mon Panier", ShoppingCart],
            ["saved", "Mes Favoris", Heart],
          ] as const).map(([t, label, Icon]) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 rounded-lg px-3 py-2.5 text-sm font-bold transition-all ${tab === t ? "bg-emerald-800 text-white shadow-md" : "text-slate-500 hover:text-emerald-900"}`}
            >
              <span className="inline-flex items-center justify-center gap-2">
                <Icon size={14} /> {label}
              </span>
            </button>
          ))}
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
          <div className="mt-6 rounded-[1.75rem] border border-slate-100 bg-white/80 p-10 text-center shadow-[0_18px_50px_rgba(15,23,42,0.04)] backdrop-blur-xl">
            <Heart size={32} className="mx-auto mb-3 text-slate-200" />
            <p className="text-base font-bold text-slate-700">Aucun favori enregistré</p>
            <p className="mt-2 text-sm text-slate-500">Sauvegardez les documents qui vous intéressent pour les retrouver plus rapidement.</p>
          </div>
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
