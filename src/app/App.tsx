import React, { useEffect, useRef, useState } from "react";
import { TrendingUp, Award, Download, BookOpenCheck, Building2, UserRoundCheck, ChevronLeft, ChevronRight, ShoppingCart, Trash2, X, CheckCircle } from "lucide-react";
import { AppHeader } from "./components/AppHeader";
import { Toaster } from "./components/ui/sonner";
import { toast } from "sonner";
import { HeroPanel } from "./components/HeroPanel";
import { StorefrontHome } from "./components/StorefrontHome";
import { PaperCard } from "./components/PaperCard";
import { AuthModal } from "./components/AuthModal";
import { apiUrl } from "../lib/api";
import { paperMatchesSearch } from "../lib/catalog-search";
import { PaymentModal } from "./components/PaymentModal";
import { StudentDashboard } from "./pages/StudentDashboard";
import { TeacherDashboard } from "./pages/TeacherDashboard";
import { SchoolDashboard } from "./pages/SchoolDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import AdminNiveaux from "./pages/AdminNiveaux";
import AdminMatieres from "./pages/AdminMatieres";
import AdminNiveauMatieres from "./pages/AdminNiveauMatieres";
import { ExamCatalogPage } from "./pages/ExamCatalogPage";
import { ExamDetailPage } from "./pages/ExamDetailPage";
import { StudentExamsPage } from "./pages/StudentExamsPage";
import { StudentExamSessionPage } from "./pages/StudentExamSessionPage";
import { TeacherExamsPage } from "./pages/TeacherExamsPage";
import { AuthMode, AuthUser, CatalogData, Paper, UserRole, ViewAll as View, CatalogClass, CatalogSubject, CatalogStats, PurchaseHistoryItem } from "./types";

const EMPTY_STATS: CatalogStats = { downloads: 0, teachers: 0, schools: 0, users: 0 };
const GRID_COLS = 5;
const GRID_ROWS = 3;
const ITEMS_PER_PAGE = GRID_COLS * GRID_ROWS;

export default function App() {
  const [view, setView] = useState<View>("home");
  const [authOpen, setAuthOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthMode>("login");
  const [loggedInAs, setLoggedInAs] = useState<UserRole | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [paymentPaper, setPaymentPaper] = useState<Paper | null>(null);
  const [paymentPapers, setPaymentPapers] = useState<Paper[] | null>(null);
  const [pendingPurchasePaper, setPendingPurchasePaper] = useState<Paper | null>(null);
  const [purchasedIds, setPurchasedIds] = useState<Set<string>>(new Set());
  const [purchaseHistory, setPurchaseHistory] = useState<PurchaseHistoryItem[]>([]);
  const [cartIds, setCartIds] = useState<string[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartTransactionStatus, setCartTransactionStatus] = useState<"idle" | "processing" | "success">("idle");
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [filterClass, setFilterClass] = useState("");
  const [filterSubject, setFilterSubject] = useState("");
  const [classesExpanded, setClassesExpanded] = useState(false);
  const [subjectsExpanded, setSubjectsExpanded] = useState(false);
  const [search, setSearch] = useState("");
  const [catalogPage, setCatalogPage] = useState(1);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [shouldRedirectTeacherAfterLogin, setShouldRedirectTeacherAfterLogin] = useState(false);
  const [shouldRedirectStudentToExams, setShouldRedirectStudentToExams] = useState(false);
  const [catalog, setCatalog] = useState<CatalogData>({
    classes: [],
    subjects: [],
    schools: [],
    papers: [],
    stats: EMPTY_STATS,
  });
  const [catalogError, setCatalogError] = useState("");
  const AUTH_STORAGE_KEY = "educonnect-auth-user";
  const CART_STORAGE_KEY_PREFIX = "educonnect-cart-";
  const protectedViews: View[] = ["student", "teacher", "school", "admin", "exams-catalog", "exam-detail", "exam-session", "student-exams", "teacher-exams", "create-exam"];
  const [schoolSubscriptionActive, setSchoolSubscriptionActive] = useState(false);
  const isHandlingPopState = useRef(false);
  const hasPushedInitialView = useRef(false);

  useEffect(() => {
    window.history.replaceState({ ...window.history.state, educonnectView: view }, "", window.location.href);
    const handlePopState = (event: PopStateEvent) => {
      const previousView = event.state?.educonnectView as View | undefined;
      if (previousView) {
        isHandlingPopState.current = true;
        setView(previousView);
        setAuthOpen(false);
        setCartOpen(false);
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (!hasPushedInitialView.current) {
      hasPushedInitialView.current = true;
      return;
    }
    if (isHandlingPopState.current) {
      isHandlingPopState.current = false;
      return;
    }
    window.history.pushState({ ...window.history.state, educonnectView: view }, "", window.location.href);
  }, [view]);

  const getDefaultViewForRole = (role: UserRole | null): View => {
    switch (role) {
      case 'teacher': return 'teacher';
      case 'school': return 'school';
      case 'admin': return 'admin';
      default: return 'feed';
    }
  };

  useEffect(() => {
    const stored = localStorage.getItem(AUTH_STORAGE_KEY)
    if (!stored) return

    let user: AuthUser
    try {
      user = JSON.parse(stored) as AuthUser
    } catch (e) {
      console.error('Impossible de restaurer la session', e)
      localStorage.removeItem(AUTH_STORAGE_KEY)
      return
    }

    fetch(apiUrl('/api/auth/me'), { credentials: 'include' })
      .then(response => {
        if (!response.ok) throw new Error('Session expirée')
        return response.json() as Promise<{ user: AuthUser }>
      })
      .then(data => {
        const currentUser = data.user || user
        setAuthUser(currentUser)
        setLoggedInAs(currentUser.role)
        setShouldRedirectTeacherAfterLogin(false)
        setView(getDefaultViewForRole(currentUser.role))
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(currentUser))
      })
      .catch(() => {
        localStorage.removeItem(AUTH_STORAGE_KEY)
        setAuthUser(null)
        setLoggedInAs(null)
      })
  }, [])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const googleError = params.get('google_error')
    if (googleError) {
      setCatalogError(googleError)
      window.history.replaceState({ ...window.history.state, educonnectView: view }, '', window.location.pathname)
      return
    }
    if (params.get('google') !== 'success') return
    window.history.replaceState({ ...window.history.state, educonnectView: view }, '', window.location.pathname)
    fetch('/api/auth/me')
      .then(response => {
        if (!response.ok) throw new Error('Session Google introuvable')
        return response.json()
      })
      .then(data => handleLogin(data.user as AuthUser))
      .catch(error => setCatalogError(error instanceof Error ? error.message : 'Connexion Google impossible'))
  }, [])

  useEffect(() => {
    fetchCatalog();
  }, []);

  const fetchCatalog = () => {
    fetch("/api/catalog")
      .then(res => {
        if (!res.ok) throw new Error("Erreur de chargement du catalogue");
        return res.json();
      })
      .then(setCatalog)
      .catch(error => {
        console.error("Impossible de charger le catalogue", error);
        setCatalogError("Impossible de charger les donnees depuis la base.");
      });
  };

  useEffect(() => {
    if (!authUser || (authUser.role !== "student" && authUser.role !== "teacher")) return;

    fetch(`/api/student/dashboard?userId=${encodeURIComponent(authUser.id)}`)
      .then(res => {
        if (!res.ok) throw new Error("Impossible de charger les achats");
        return res.json();
      })
      .then(data => {
        setPurchasedIds(new Set(data.purchasedIds || []));
        setPurchaseHistory(data.purchases || []);
      })
      .catch(error => console.error("Impossible de charger les achats", error));
  }, [authUser?.id, authUser?.role]);

  useEffect(() => {
    if (!authUser || authUser.role !== 'school') {
      setSchoolSubscriptionActive(false);
      return;
    }
    fetch('/api/school/subscription')
      .then(res => res.ok ? res.json() : Promise.reject(new Error('Abonnement indisponible')))
      .then(data => setSchoolSubscriptionActive(Boolean(data.subscription?.active)))
      .catch(error => {
        console.error("Impossible de vérifier l'abonnement école", error);
        setSchoolSubscriptionActive(false);
      });
  }, [authUser?.id, authUser?.role]);

  useEffect(() => {
    if (!authUser) {
      setCartIds([]);
      return;
    }

    try {
      const stored = localStorage.getItem(`${CART_STORAGE_KEY_PREFIX}${authUser.id}`);
      setCartIds(stored ? JSON.parse(stored) : []);
    } catch (error) {
      console.error("Impossible de restaurer le panier", error);
      setCartIds([]);
    }
  }, [authUser?.id]);

  useEffect(() => {
    if (!authUser) return;
    localStorage.setItem(`${CART_STORAGE_KEY_PREFIX}${authUser.id}`, JSON.stringify(cartIds));
  }, [authUser?.id, cartIds]);

  useEffect(() => {
    if (!authUser || authUser.role !== 'teacher') return
    setView('teacher')
  }, [authUser?.id, authUser?.role])

  useEffect(() => {
    if (!authUser && protectedViews.includes(view)) {
      setView("home");
      setAuthOpen(true);
    }
  }, [authUser, view]);

  // Global SSE subscription: listen for catalog/stat updates and refresh catalog automatically
  useEffect(() => {
    let es: EventSource | null = null
    try {
      es = new EventSource('/api/events/global')
      es.addEventListener('catalog', (ev: any) => {
        try {
          // optional: parse payload for more specific UI updates
          fetchCatalog()
        } catch (e) {}
      })
      es.onerror = () => { es?.close(); es = null }
    } catch (e) {
      es = null
    }

    return () => { es?.close() }
  }, [])

  const handleLogin = async (user: AuthUser) => {
    setAuthUser(user);
    setLoggedInAs(user.role);
    setShouldRedirectTeacherAfterLogin(false);
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
    setAuthOpen(false);

    if (pendingPurchasePaper) {
      setView("feed");
      if (user.role === "student" || user.role === "teacher") {
        setCartIds(prev => prev.includes(pendingPurchasePaper.id) ? prev : [...prev, pendingPurchasePaper.id]);
        toast.success("Sujet ajoute au panier.");
      } else {
        toast("Connectez-vous avec un compte grand public pour acheter ce sujet.");
      }
      setPendingPurchasePaper(null);
      return;
    }

    if (shouldRedirectStudentToExams) {
      setShouldRedirectStudentToExams(false);
      setView(user.role === "teacher" ? "teacher-exams" : user.role === "student" ? "student-exams" : "feed");
      return;
    }

    const map: Record<UserRole, View> = { student: "student", teacher: "teacher", school: "school", admin: "admin" };
    setView(map[user.role]);
  };

  const handleLogout = () => {
    void fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined)
    localStorage.removeItem(AUTH_STORAGE_KEY);
    setAuthUser(null);
    setLoggedInAs(null);
    setShouldRedirectTeacherAfterLogin(false);
    setShouldRedirectStudentToExams(false);
    setView("home");
    setPurchasedIds(new Set());
    setSavedIds(new Set());
    setPurchaseHistory([]);
    setCartIds([]);
    setCartOpen(false);
  };

  const handleEnterApp = () => {
    if (authUser) {
      setView(getDefaultViewForRole(authUser.role));
      return;
    }

    setView("feed");
  };

  const handleOpenAuth = (mode: AuthMode) => {
    setAuthModalMode(mode);
    setAuthOpen(true);
    if (mode === "register") {
      toast("Vous pouvez créer votre compte ici.");
    }
  };

  const handlePurchaseSuccess = async (items: Paper[]) => {
    if (!authUser) return;
    setPurchasedIds(prev => new Set([...prev, ...items.map(item => item.id)]));
    setCartOpen(false);
    setCartIds(prev => prev.filter(id => !items.some(item => item.id === id)));
    try {
      const response = await fetch(`/api/student/dashboard?userId=${encodeURIComponent(authUser.id)}`);
      if (!response.ok) throw new Error("Impossible de rafraîchir les achats");
      const data = await response.json();
      setPurchasedIds(new Set(data.purchasedIds || []));
      setPurchaseHistory(data.purchases || []);
    } catch (error) {
      console.error("Impossible de rafraîchir les achats", error);
    }
  };

  const { classes, subjects, schools, papers, stats } = catalog;
  const schoolHasActiveSubscription = authUser?.role === "school" && schoolSubscriptionActive;

  const schoolCatalogBlocked = authUser?.role === "school" && !schoolHasActiveSubscription;
  const filteredPapers = papers.filter(p => {
    if (schoolCatalogBlocked) return false;
    if (filterClass && p.level !== filterClass) return false;
    if (filterSubject && p.subject !== filterSubject) return false;
    if (search && !paperMatchesSearch(p, search)) return false;
    return true;
  });

  const totalCatalogPages = Math.max(1, Math.ceil(filteredPapers.length / ITEMS_PER_PAGE));
  const paginatedPapers = filteredPapers.slice(
    (catalogPage - 1) * ITEMS_PER_PAGE,
    catalogPage * ITEMS_PER_PAGE,
  );

  useEffect(() => {
    setCatalogPage(1);
  }, [filterClass, filterSubject, search]);

  const effectivePurchasedIds = new Set(purchasedIds);
  if (schoolHasActiveSubscription) {
    papers.forEach(paper => effectivePurchasedIds.add(paper.id));
  }

  const purchasedPapers = papers.filter(p => purchasedIds.has(p.id));
  const cartPapers = papers.filter(p => cartIds.includes(p.id) && !purchasedIds.has(p.id));
  const premiumPaperId = [...papers].sort((a, b) => b.downloads - a.downloads)[0]?.downloads > 0
    ? [...papers].sort((a, b) => b.downloads - a.downloads)[0]?.id
    : "";

  const addToCart = (paper: Paper) => {
    if (!loggedInAs) {
      setPendingPurchasePaper(paper);
      setAuthModalMode("login");
      setAuthOpen(true);
      toast("Connectez-vous ou creez un compte pour ajouter ce sujet au panier.");
      return;
    }

    if (authUser?.role !== "student" && authUser?.role !== "teacher") {
      setPaymentPaper(paper);
      return;
    }

    if (purchasedIds.has(paper.id)) {
      toast("Ce sujet est deja disponible dans vos achats.");
      return;
    }

    setCartIds(prev => prev.includes(paper.id) ? prev : [...prev, paper.id]);
    toast.success("Sujet ajoute au panier.");
  };

  const handlePaperBuy = (paper: Paper) => {
    if (authUser?.role === "school" && !schoolHasActiveSubscription) {
      toast.error("Abonnement non valide. Activez votre abonnement pour accéder aux sujets.");
      return;
    }
    if (authUser?.role === "school" && schoolHasActiveSubscription) {
      const schoolStorageKey = `educonnect-school-downloads-${authUser.id}`;
      const stored = localStorage.getItem(schoolStorageKey);
      const current = stored ? JSON.parse(stored) as string[] : [];
      localStorage.setItem(schoolStorageKey, JSON.stringify(Array.from(new Set([...current, paper.id]))));
      if (paper.fileUrl) {
        const link = document.createElement("a");
        link.href = paper.fileUrl;
        link.click();
      }
      return;
    }
    if (!authUser) {
      setPendingPurchasePaper(paper);
      setAuthModalMode("login");
      setAuthOpen(true);
      toast("Connectez-vous ou créez un compte pour finaliser l'achat.");
      return;
    }
    if (authUser.role === "student" || authUser.role === "teacher") {
      addToCart(paper);
      return;
    }
    setPaymentPaper(paper);
  };

  const downloadPaper = (paper: Paper) => {
    if (!paper.fileUrl) return;
    const link = document.createElement("a");
    link.href = paper.fileUrl;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const removeFromCart = (paperId: string) => {
    setCartIds(prev => prev.filter(id => id !== paperId));
  };

  const checkoutCart = async () => {
    if (cartPapers.length === 0) {
      toast("Votre panier est vide.");
      return;
    }

    const items = [...cartPapers];
    setCartOpen(false);
    setCartTransactionStatus("idle");
    setPaymentPaper(null);
    setPaymentPapers(items);
  };

  if (view === "home") {
    return (
      <>
        <Toaster />
        <StorefrontHome
          papers={papers}
          subjects={subjects}
          search={search}
          setSearch={setSearch}
          user={authUser}
          cartCount={cartPapers.length}
          purchasedIds={effectivePurchasedIds}
          savedIds={savedIds}
          onHome={() => setView("home")}
          onExplore={() => setView("feed")}
          onSelectLevel={level => { setFilterClass(""); setFilterSubject(""); setSearch(level); setView("feed"); }}
          onSelectSubject={subject => { setFilterClass(""); setSearch(""); setFilterSubject(subject); setView("feed"); }}
          onMyPurchases={() => {
            if (!authUser) { handleOpenAuth("login"); return; }
            setView(getDefaultViewForRole(authUser.role));
          }}
          onProfile={() => {
            if (!authUser) { handleOpenAuth("login"); return; }
            setView(getDefaultViewForRole(authUser.role));
          }}
          onNotifications={() => {
            if (!authUser) { handleOpenAuth("login"); return; }
            toast("Vous n’avez pas de nouvelle notification.");
          }}
          onCart={() => {
            if (!authUser) { handleOpenAuth("login"); return; }
            setCartOpen(true);
          }}
          onPaperAction={(paper, purchased) => purchased ? downloadPaper(paper) : handlePaperBuy(paper)}
          onToggleSaved={paperId => setSavedIds(current => {
            const next = new Set(current);
            if (next.has(paperId)) next.delete(paperId); else next.add(paperId);
            return next;
          })}
        />
        {authOpen && <AuthModal initialMode={authModalMode} onClose={() => { setAuthOpen(false); setShouldRedirectStudentToExams(false); }} onLogin={handleLogin} schools={schools} />}
        {(paymentPaper || paymentPapers) && authUser && <PaymentModal userId={authUser.id} paper={paymentPaper || undefined} papers={paymentPapers || undefined} onClose={() => { setPaymentPaper(null); setPaymentPapers(null); }} onSuccess={handlePurchaseSuccess} />}
        {cartOpen && authUser && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"><div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"><div className="flex items-center justify-between"><p className="font-black text-slate-900">Mon panier</p><button onClick={() => setCartOpen(false)} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Fermer le panier">×</button></div>{cartPapers.length ? <div className="mt-4 space-y-3">{cartPapers.map(paper => <div key={paper.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3"><div className="min-w-0"><p className="truncate text-sm font-bold">{paper.title}</p><p className="text-xs text-slate-500">{paper.subject} · {paper.level}</p></div><button onClick={() => removeFromCart(paper.id)} className="text-xs font-bold text-red-600">Retirer</button></div>)}<button onClick={() => void checkoutCart()} className="w-full rounded-xl bg-emerald-700 py-3 text-sm font-black text-white">Valider le panier · {cartPapers.reduce((sum, paper) => sum + paper.price, 0).toLocaleString("fr-FR")} FCFA</button></div> : <p className="mt-4 text-sm text-slate-500">Votre panier est vide.</p>}</div></div>}
      </>
    );
  }
  if (view === "student" && loggedInAs === "student" && authUser) {
    return (
      <>
        <StudentDashboard purchasedPapers={purchasedPapers} cartPapers={cartPapers} onRemoveFromCart={removeFromCart} onCheckoutCart={checkoutCart} onLogout={handleLogout} onFeed={() => setView("feed")} onExamCatalog={() => setView("student-exams")} user={authUser} />
        {(paymentPaper || paymentPapers) && <PaymentModal userId={authUser?.id || ""} paper={paymentPaper || undefined} papers={paymentPapers || undefined} onClose={() => { setPaymentPaper(null); setPaymentPapers(null); }} onSuccess={handlePurchaseSuccess} />}
      </>
    );
  }

  if (view === "teacher" && loggedInAs === "teacher" && authUser) {
    return <TeacherDashboard onLogout={handleLogout} onFeed={() => setView("feed")} onTeacherExams={() => setView("teacher-exams")} classes={classes} subjects={subjects} user={authUser} purchasedPapers={purchasedPapers} purchaseHistory={purchaseHistory} cartPapers={cartPapers} onRemoveFromCart={removeFromCart} onCheckoutCart={checkoutCart} />;
  }

  if (view === "school" && loggedInAs === "school" && authUser) {
    return <SchoolDashboard onLogout={handleLogout} onFeed={() => {
      fetch('/api/school/subscription')
        .then(res => res.ok ? res.json() : Promise.reject(new Error('Abonnement indisponible')))
        .then(data => setSchoolSubscriptionActive(Boolean(data.subscription?.active)))
        .catch(() => setSchoolSubscriptionActive(false));
      setView("feed");
    }} user={authUser} onCatalogRefresh={fetchCatalog} />;
  }

  if (view === "admin" && loggedInAs === "admin" && authUser) {
    return <AdminDashboard onLogout={handleLogout} onFeed={() => setView("feed")} user={authUser} onCatalogRefresh={fetchCatalog} setView={(nextView) => setView(nextView as View)} />;
  }

  if (view === 'admin-niveaux' && loggedInAs === 'admin' && authUser) {
    return <AdminNiveaux onBack={() => setView('admin')} setView={(nextView) => setView(nextView as View)} />;
  }

  if (view === 'admin-matieres' && loggedInAs === 'admin' && authUser) {
    return <AdminMatieres onBack={() => setView('admin')} setView={(nextView) => setView(nextView as View)} />;
  }

  if (view === 'admin-niveau-matieres' && loggedInAs === 'admin' && authUser) {
    return <AdminNiveauMatieres onBack={() => setView('admin')} />;
  }

  if (view === "exams-catalog" && loggedInAs === "student" && authUser) {
    return (
      <ExamCatalogPage
        onLogout={handleLogout}
        onFeed={() => setView("feed")}
        onExamCatalog={() => setView("student-exams")}
        user={authUser}
        onSelect={(exam) => {
          setSelectedExamId(exam.id_examen);
          setView("exam-detail");
        }}
      />
    );
  }

  if (view === "exam-detail" && selectedExamId && authUser) {
    return <ExamDetailPage onLogout={handleLogout} onFeed={() => setView("student-exams")} user={authUser} examId={selectedExamId} />;
  }

  if (view === "exam-session" && selectedExamId && authUser) {
    return <StudentExamSessionPage onLogout={handleLogout} onBack={() => setView("student-exams")} user={authUser} examId={selectedExamId} />;
  }

  if (view === "student-exams" && loggedInAs === "student" && authUser) {
    return <StudentExamsPage
      onLogout={handleLogout}
      onFeed={() => setView("feed")}
      onExamCatalog={() => setView("student-exams")}
      onSelectExam={exam => { setSelectedExamId(exam.id_examen); setView("exam-detail"); }}
      onOpenSession={exam => { setSelectedExamId(exam.id_examen); setView("exam-session"); }}
      user={authUser}
    />;
  }

  if (view === "teacher-exams" && loggedInAs === "teacher" && authUser) {
    return <TeacherExamsPage onLogout={handleLogout} onFeed={() => setView("feed")} onTeacherSubjects={() => setView("teacher")} onTeacherExams={() => setView("teacher-exams")} user={authUser} classes={classes} subjects={subjects} />;
  }

  if (view === "create-exam" && loggedInAs === "teacher" && authUser) {
    return <TeacherExamsPage onLogout={handleLogout} onFeed={() => setView("feed")} onTeacherSubjects={() => setView("teacher")} onTeacherExams={() => setView("teacher-exams")} user={authUser} classes={classes} subjects={subjects} />;
  }

  return (
    <div className="app-shell min-h-screen">
      <AppHeader
        search={search}
        setSearch={setSearch}
        loggedInAs={loggedInAs}
        authUser={authUser}
        setView={setView}
        onOpenAuth={handleOpenAuth}
        onOpenExams={() => {
          setShouldRedirectStudentToExams(true);
          handleOpenAuth("login");
        }}
        cartCount={cartPapers.length}
        onOpenCart={() => setCartOpen(true)}
      />

      <Toaster />

      <HeroPanel
        stats={stats}
        onExamOnline={() => {
          if (loggedInAs === "teacher") {
           setView("teacher-exams");
          } else if (loggedInAs === "student") {
            setView("student-exams");
          } else {
            setShouldRedirectStudentToExams(true);
            handleOpenAuth("login");
          }
        }}
      />

      <div className="max-w-[1400px] mx-auto px-4 py-8">
        <div className="flex flex-col gap-4">
          <aside className="w-full">
            <div className="surface-card grid gap-3 p-3 sm:grid-cols-2 sm:p-4">
              <div>
                <button type="button" aria-expanded={classesExpanded} onClick={() => setClassesExpanded(open => !open)} className="flex w-full items-center justify-between rounded-xl px-2 py-2 text-left text-[11px] font-black uppercase tracking-wider text-slate-500 transition-colors hover:bg-emerald-50 hover:text-emerald-700">
                  <span>Niveau{filterClass ? ` : ${filterClass}` : ""}</span>
                  <svg className={`h-4 w-4 transition-transform ${classesExpanded ? "rotate-180" : ""}`} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fillRule="evenodd" d="M5.22 7.22a.75.75 0 0 1 1.06 0L10 10.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 8.28a.75.75 0 0 1 0-1.06Z" clipRule="evenodd" /></svg>
                </button>
                {classesExpanded && <div className="mt-1 max-h-52 space-y-0.5 overflow-y-auto border-l-2 border-emerald-100 pl-2">
                  <button type="button" onClick={() => setFilterClass("")} className={`w-full rounded-lg px-2 py-1.5 text-left text-xs font-medium transition-colors ${filterClass === "" ? "bg-emerald-50 font-bold text-emerald-700" : "text-slate-500 hover:bg-slate-50 hover:text-slate-700"}`}>Tous les niveaux</button>
                  {classes.map(c => <button key={c.id_classe} type="button" onClick={() => setFilterClass(filterClass === c.nom_classe ? "" : c.nom_classe)} className={`w-full rounded-lg px-2 py-1.5 text-left text-xs font-medium transition-colors ${filterClass === c.nom_classe ? "bg-emerald-50 font-bold text-emerald-700" : "text-slate-500 hover:bg-slate-50 hover:text-slate-700"}`}>{c.nom_classe}</button>)}
                </div>}
              </div>
              <div>
                <button type="button" aria-expanded={subjectsExpanded} onClick={() => setSubjectsExpanded(open => !open)} className="flex w-full items-center justify-between rounded-xl px-2 py-2 text-left text-[11px] font-black uppercase tracking-wider text-slate-500 transition-colors hover:bg-emerald-50 hover:text-emerald-700">
                  <span>Matière{filterSubject ? ` : ${filterSubject}` : ""}</span>
                  <svg className={`h-4 w-4 transition-transform ${subjectsExpanded ? "rotate-180" : ""}`} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fillRule="evenodd" d="M5.22 7.22a.75.75 0 0 1 1.06 0L10 10.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 8.28a.75.75 0 0 1 0-1.06Z" clipRule="evenodd" /></svg>
                </button>
                {subjectsExpanded && <div className="mt-1 max-h-52 space-y-0.5 overflow-y-auto border-l-2 border-emerald-100 pl-2">
                  <button type="button" onClick={() => setFilterSubject("")} className={`w-full rounded-lg px-2 py-1.5 text-left text-xs font-medium transition-colors ${filterSubject === "" ? "bg-emerald-50 font-bold text-emerald-700" : "text-slate-500 hover:bg-slate-50 hover:text-slate-700"}`}>Toutes les matières</button>
                  {subjects.map(s => <button key={s.id_matiere} type="button" onClick={() => setFilterSubject(filterSubject === s.nom_matiere ? "" : s.nom_matiere)} className={`w-full rounded-lg px-2 py-1.5 text-left text-xs font-medium transition-colors ${filterSubject === s.nom_matiere ? "bg-emerald-50 font-bold text-emerald-700" : "text-slate-500 hover:bg-slate-50 hover:text-slate-700"}`}>{s.nom_matiere}</button>)}
                </div>}
              </div>
            </div>
          </aside>

          <main className="w-full min-w-0">
            <div className="surface-card mb-5 px-4 py-3 flex items-center justify-between gap-3">
              <p className="text-sm text-slate-500">
                <span className="font-black text-slate-900">{schoolCatalogBlocked ? 0 : filteredPapers.length}</span> sujet{schoolCatalogBlocked || filteredPapers.length !== 1 ? "s" : ""} disponible{schoolCatalogBlocked || filteredPapers.length !== 1 ? "s" : ""}
              </p>
              <div className="flex items-center gap-1.5 text-xs text-green-700 font-black bg-green-50 px-3 py-1.5 rounded-full">
                <TrendingUp size={12} /> {schoolCatalogBlocked ? "Abonnement requis" : "Plus populaires"}
              </div>
            </div>

            <div>
              {schoolCatalogBlocked ? (
                <div className="surface-card p-10 text-center">
                  <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-600">
                    <Download size={28} />
                  </div>
                  <p className="text-lg font-black text-slate-900">Abonnement non valide</p>
                  <p className="mt-2 text-sm text-slate-500">Votre accès aux sujets est bloqué tant que l’abonnement de votre école n’est pas actif. Les sujets déjà téléchargés restent visibles dans votre tableau de bord.</p>
                </div>
              ) : filteredPapers.length === 0 ? (
                <div className="surface-card p-10 text-center">
                  <Download size={32} className="text-green-200 mx-auto mb-3" />
                  <p className="text-slate-400 font-medium text-sm">Aucun sujet trouvé</p>
                  <button onClick={() => { setFilterClass(""); setFilterSubject(""); setSearch(""); }} className="mt-2 text-green-600 text-sm font-semibold hover:underline">
                    Réinitialiser les filtres
                  </button>
                </div>
              ) : (
                <>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3 auto-rows-fr">
                {paginatedPapers.map(p => (
                  <PaperCard
                    key={p.id}
                    paper={p}
                    onBuy={handlePaperBuy}
                    isPurchased={effectivePurchasedIds.has(p.id)}
                    isPremium={p.id === premiumPaperId}
                    isSaved={savedIds.has(p.id)}
                    onSave={id => setSavedIds(prev => {
                      const next = new Set(prev);
                      if (next.has(id)) next.delete(id); else next.add(id);
                      return next;
                    })}
                  />
                ))}
                </div>

                {totalCatalogPages > 1 && (
                  <div className="mt-5 flex items-center justify-between gap-3 surface-card px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setCatalogPage(p => Math.max(1, p - 1))}
                      disabled={catalogPage === 1}
                      className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-black text-slate-600 transition-colors hover:border-green-400 hover:text-green-700 disabled:opacity-40 disabled:pointer-events-none"
                    >
                      <ChevronLeft size={14} /> Precedent
                    </button>
                    <p className="text-xs text-slate-500 font-semibold">
                      Page <span className="font-black text-slate-900">{catalogPage}</span> sur{" "}
                      <span className="font-black text-slate-900">{totalCatalogPages}</span>
                      <span className="hidden sm:inline text-slate-400"> · {filteredPapers.length} sujet{filteredPapers.length !== 1 ? "s" : ""}</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => setCatalogPage(p => Math.min(totalCatalogPages, p + 1))}
                      disabled={catalogPage === totalCatalogPages}
                      className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-black text-slate-600 transition-colors hover:border-green-400 hover:text-green-700 disabled:opacity-40 disabled:pointer-events-none"
                    >
                      Suivant <ChevronRight size={14} />
                    </button>
                  </div>
                )}
                </>
              )}
            </div>
          </main>

        </div>
      </div>

      {authOpen && <AuthModal initialMode={authModalMode} onClose={() => { setAuthOpen(false); setShouldRedirectStudentToExams(false); }} onLogin={handleLogin} schools={schools} />}
      {cartOpen && authUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-slate-900">
                <ShoppingCart size={18} />
                <p className="font-black">Mon panier</p>
              </div>
              <button
                onClick={() => cartTransactionStatus === "idle" && setCartOpen(false)}
                disabled={cartTransactionStatus !== "idle"}
                className="rounded-full p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none"
              >
                <X size={16} />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              {cartTransactionStatus === "processing" ? (
                <div className="rounded-xl border border-green-100 bg-green-50 p-6 text-center">
                  <div className="mx-auto mb-3 h-8 w-8 rounded-full border-4 border-green-500 border-t-transparent animate-spin" />
                  <p className="text-sm font-black text-green-700">Transaction en cours</p>
                  <p className="mt-1 text-xs text-green-600/70">Veuillez patienter pendant la validation de votre panier.</p>
                </div>
              ) : cartTransactionStatus === "success" ? (
                <div className="rounded-xl border border-green-100 bg-green-50 p-6 text-center">
                  <CheckCircle size={34} className="mx-auto mb-3 text-green-600" />
                  <p className="text-sm font-black text-green-700">Transaction reussie</p>
                  <p className="mt-1 text-xs text-green-600/70">Vos sujets sont maintenant disponibles dans votre compte.</p>
                </div>
              ) : cartPapers.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">Votre panier est vide.</p>
              ) : cartPapers.map(paper => (
                <div key={paper.id} className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-black text-slate-800">{paper.title}</p>
                    <p className="text-xs text-slate-500">{paper.level} · {paper.subject}</p>
                  </div>
                  <button onClick={() => removeFromCart(paper.id)} className="rounded-full p-2 text-slate-300 hover:bg-red-50 hover:text-red-500">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
            {cartPapers.length > 0 && cartTransactionStatus === "idle" && (
              <button onClick={checkoutCart} className="mt-4 w-full rounded-xl bg-green-600 py-3 text-sm font-black text-white hover:bg-green-700">
                Valider le panier
              </button>
            )}
          </div>
        </div>
      )}
      {(paymentPaper || paymentPapers) && <PaymentModal userId={authUser?.id || ""} paper={paymentPaper || undefined} papers={paymentPapers || undefined} onClose={() => { setPaymentPaper(null); setPaymentPapers(null); }} onSuccess={handlePurchaseSuccess} />}
    </div>
  );
}
