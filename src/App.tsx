import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  Award,
  Briefcase,
  Compass,
  Menu,
  MessageSquare,
  ShieldCheck,
  UserCircle2,
  X,
} from 'lucide-react';
import { auth, googleAuthProvider } from './lib/firebase';
import { apiFetch, setAuthToken } from './lib/api';
import type { UserRole } from './lib/accessControl';
import type {
  ActiveView,
  AthleteDossier,
  AthleteSummary,
  CurrentUser,
  DirectMessageItem,
  ScoutPortfolio,
} from './types';
import { AthleteDiscoveryView } from './components/AthleteDiscoveryView';
import { AthleteDossierView } from './components/AthleteDossierView';
import { ScoutPortfoliosView } from './components/ScoutPortfoliosView';
import { DirectMessagesView } from './components/DirectMessagesView';
import { AthleteStudioView } from './components/AthleteStudioView';
import { ScoutStudioView } from './components/ScoutStudioView';
import { AdminQueueView } from './components/AdminQueueView';
import { AuthRoleModal } from './components/AuthRoleModal';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('discovery');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [ownDossier, setOwnDossier] = useState<AthleteDossier | null>(null);
  const [authMode, setAuthMode] = useState<'firebase' | 'demo' | 'anonymous'>('anonymous');

  // Discovery state
  const [athletes, setAthletes] = useState<AthleteSummary[]>([]);
  const [totalPlatformAthletes, setTotalPlatformAthletes] = useState(0);
  const [scopedToSports, setScopedToSports] = useState<string[] | null>(null);
  const [athletesLoading, setAthletesLoading] = useState(true);
  const [athletesError, setAthletesError] = useState<string | null>(null);

  // Selected Athlete Dossier state
  const [selectedAthleteId, setSelectedAthleteId] = useState<number | null>(null);
  const [activeDossier, setActiveDossier] = useState<AthleteDossier | null>(null);
  const [dossierLoading, setDossierLoading] = useState(false);
  const [dossierError, setDossierError] = useState<string | null>(null);

  // Scout Portfolios state
  const [scouts, setScouts] = useState<ScoutPortfolio[]>([]);
  const [scoutsLoading, setScoutsLoading] = useState(false);
  const [scoutsError, setScoutsError] = useState<string | null>(null);

  // Admin Verification Queue state
  const [adminScouts, setAdminScouts] = useState<ScoutPortfolio[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);

  // Direct Messages state
  const [messages, setMessages] = useState<DirectMessageItem[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState<string | null>(null);

  const loadAthletes = useCallback(async () => {
    setAthletesLoading(true);
    setAthletesError(null);
    try {
      const res = await apiFetch<{
        athletes: AthleteSummary[];
        totalPlatformAthletes: number;
        scopedToSports: string[] | null;
      }>('/api/athletes');
      setAthletes(res.athletes);
      setTotalPlatformAthletes(res.totalPlatformAthletes);
      setScopedToSports(res.scopedToSports);
    } catch (err: any) {
      setAthletesError(err.message || 'Unable to load athletes.');
    } finally {
      setAthletesLoading(false);
    }
  }, []);

  const loadScouts = useCallback(async () => {
    setScoutsLoading(true);
    setScoutsError(null);
    try {
      const res = await apiFetch<{ scouts: ScoutPortfolio[] }>('/api/scouts');
      setScouts(res.scouts);
    } catch (err: any) {
      setScoutsError(err.message || 'Unable to load scout portfolios.');
    } finally {
      setScoutsLoading(false);
    }
  }, []);

  const loadAdminScouts = useCallback(async () => {
    setAdminLoading(true);
    setAdminError(null);
    try {
      const res = await apiFetch<{ scouts: ScoutPortfolio[] }>('/api/admin/scouts');
      setAdminScouts(res.scouts);
    } catch (err: any) {
      setAdminError(err.message || 'Unable to load admin verification queue.');
    } finally {
      setAdminLoading(false);
    }
  }, []);

  const loadMessages = useCallback(async () => {
    setMessagesLoading(true);
    setMessagesError(null);
    try {
      const res = await apiFetch<{ messages: DirectMessageItem[] }>('/api/messages');
      setMessages(res.messages);
    } catch (err: any) {
      setMessagesError(err.message || 'Unable to load direct messages.');
    } finally {
      setMessagesLoading(false);
    }
  }, []);

  const loadDossier = useCallback(async (athleteId: number) => {
    setDossierLoading(true);
    setDossierError(null);
    try {
      const data = await apiFetch<AthleteDossier>(`/api/athletes/${athleteId}`);
      setActiveDossier(data);
    } catch (err: any) {
      setActiveDossier(null);
      setDossierError(err.message || 'Unable to load athlete dossier.');
    } finally {
      setDossierLoading(false);
    }
  }, []);

  const hydrateCurrentSession = useCallback(async () => {
    try {
      const res = await apiFetch<{
        user: CurrentUser;
        authMode: 'firebase' | 'demo' | 'anonymous';
        ownDossier: AthleteDossier | null;
      }>('/api/me');
      setCurrentUser(res.user);
      setOwnDossier(res.ownDossier);
      setAuthMode(res.authMode);
    } catch {
      setCurrentUser(null);
      setOwnDossier(null);
      setAuthMode('anonymous');
    }
  }, []);

  // Listen to Firebase Auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const token = await fbUser.getIdToken();
          setAuthToken(token);
          await hydrateCurrentSession();
        } catch (err) {
          console.error('Failed to initialize Firebase session:', err);
        }
      }
    });
    return () => unsubscribe();
  }, [hydrateCurrentSession]);

  // Reload primary data whenever user identity changes
  useEffect(() => {
    loadAthletes();
    loadScouts();
    if (selectedAthleteId !== null) {
      loadDossier(selectedAthleteId);
    }
    if (currentUser?.role === 'admin') {
      loadAdminScouts();
    }
    if (currentUser?.role === 'athlete' || currentUser?.role === 'scout') {
      loadMessages();
    } else {
      setMessages([]);
    }
  }, [
    currentUser?.id,
    currentUser?.role,
    currentUser?.scoutProfile?.verificationStatus,
    loadAthletes,
    loadScouts,
    loadAdminScouts,
    loadMessages,
    loadDossier,
    selectedAthleteId,
  ]);

  async function handleGoogleSignIn() {
    const cred = await signInWithPopup(auth, googleAuthProvider);
    const idToken = await cred.user.getIdToken();
    setAuthToken(idToken);
    await hydrateCurrentSession();
  }

  async function handleSelectDemoPersona(uid: string) {
    if (auth.currentUser) {
      await signOut(auth).catch(() => {});
    }
    const res = await apiFetch<{ token: string; user: CurrentUser }>(
      '/api/auth/demo-session',
      {
        method: 'POST',
        body: JSON.stringify({ uid }),
      }
    );
    setAuthToken(res.token);
    await hydrateCurrentSession();
    setSelectedAthleteId(null);
    setActiveDossier(null);

    if (res.user.role === 'admin') {
      setActiveView('admin-queue');
    } else if (res.user.role === 'athlete') {
      setActiveView('athlete-studio');
    } else {
      setActiveView('discovery');
    }
  }

  async function handleUpdateFirebaseRole(role: UserRole, fullName: string) {
    await apiFetch('/api/me/role', {
      method: 'POST',
      body: JSON.stringify({ role, fullName }),
    });
    await hydrateCurrentSession();
    if (role === 'athlete') setActiveView('athlete-studio');
    else if (role === 'scout') setActiveView('scout-studio');
    else if (role === 'admin') setActiveView('admin-queue');
    else setActiveView('discovery');
  }

  async function handleSignOut() {
    await signOut(auth).catch(() => {});
    setAuthToken(null);
    setCurrentUser(null);
    setOwnDossier(null);
    setAuthMode('anonymous');
    setSelectedAthleteId(null);
    setActiveDossier(null);
    setActiveView('discovery');
  }

  function handleSelectAthlete(id: number) {
    setSelectedAthleteId(id);
    setActiveView('discovery');
    loadDossier(id);
  }

  function navigateTo(view: ActiveView) {
    setActiveView(view);
    setSelectedAthleteId(null);
    setActiveDossier(null);
    setDossierError(null);
    setMobileMenuOpen(false);
    if (view === 'scouts') loadScouts();
    if (view === 'admin-queue' && currentUser?.role === 'admin') loadAdminScouts();
    if (view === 'messages' && (currentUser?.role === 'athlete' || currentUser?.role === 'scout')) {
      loadMessages();
    }
  }

  const navItems: Array<{ id: ActiveView; label: string; icon: typeof Compass }> = [
    { id: 'discovery', label: 'Talent Discovery', icon: Compass },
    { id: 'scouts', label: 'Scout Portfolios', icon: Briefcase },
    { id: 'messages', label: 'Direct Messages', icon: MessageSquare },
  ];

  if (currentUser?.role === 'athlete') {
    navItems.push({ id: 'athlete-studio', label: 'Athlete Studio', icon: Award });
  } else if (currentUser?.role === 'scout') {
    navItems.push({ id: 'scout-studio', label: 'Scout Console', icon: ShieldCheck });
  } else if (currentUser?.role === 'admin') {
    navItems.push({ id: 'admin-queue', label: 'Verification Queue', icon: ShieldCheck });
  }

  const breadcrumbLabel =
    selectedAthleteId && activeDossier
      ? `Talent Discovery / ${activeDossier.fullName}`
      : activeView === 'discovery'
      ? 'Talent Discovery'
      : activeView === 'scouts'
      ? 'Scout Portfolios'
      : activeView === 'messages'
      ? 'Direct Messages'
      : activeView === 'athlete-studio'
      ? 'Athlete Studio'
      : activeView === 'scout-studio'
      ? 'Scout Console'
      : 'Admin Verification Queue';

  const roleSummaryText = currentUser
    ? currentUser.role === 'scout'
      ? currentUser.scoutProfile?.verificationStatus === 'verified'
        ? 'Authorized Scout'
        : 'Pending Scout'
      : currentUser.role.charAt(0).toUpperCase() + currentUser.role.slice(1)
    : 'Guardian / Public';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-stone-200 pt-[3px]">
      <div className="h-16 px-6 flex items-center justify-between border-b border-stone-200 shrink-0">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            navigateTo('discovery');
          }}
          className="inline-flex items-baseline gap-2 font-display text-xl font-bold tracking-tight text-[#1B365D] whitespace-nowrap shrink-0"
        >
          <span>Drona</span>
          <span className="font-devanagari text-xs font-semibold text-orange-700">द्रोण</span>
        </a>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="Primary Navigation" className="flex-1 px-3 py-5 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTo(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-orange-50 text-orange-950'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-stone-50'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-orange-700' : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 space-y-3 shrink-0">
        <div className="flex items-center gap-2.5 px-1">
          <UserCircle2 className="w-8 h-8 text-slate-400 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">
              {currentUser?.fullName ?? 'Public Observer'}
            </p>
            <p className="text-xs text-slate-500 truncate">{roleSummaryText}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            setAuthModalOpen(true);
          }}
          className="w-full px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
        >
          Switch Role / Sign In
        </button>
      </div>
    </div>
  );

  return (
    <div id="top" className="min-h-screen flex bg-[#FAF9F6] text-slate-900">
      {/* Subtle National Tricolour Accent Hairline */}
      <div className="fixed top-0 inset-x-0 h-[3px] z-50 drona-tricolour-strip pointer-events-none" aria-hidden="true" />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-50">{sidebarContent}</div>
        </div>
      ) : null}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Top Bar Contract: Breadcrumb on Left, Single Primary Action on Right */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-xs border-b border-stone-200 px-4 sm:px-8 pt-[3px] flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <nav aria-label="Breadcrumb" className="min-w-0">
              <p className="text-sm font-medium text-slate-600 truncate">
                <span className="text-[#1B365D] font-semibold">Drona</span>
                <span className="mx-2 text-stone-300">/</span>
                <span className="text-slate-900 font-semibold">{breadcrumbLabel}</span>
              </p>
            </nav>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden sm:inline text-xs text-slate-500 whitespace-nowrap">
              {currentUser?.fullName ?? 'Guest'} · {roleSummaryText}
            </span>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1B365D] hover:bg-[#152B4A] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {currentUser ? 'Switch Role' : 'Sign In'}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-8 py-8">
          {activeView === 'discovery' ? (
            selectedAthleteId !== null ? (
              dossierLoading ? (
                <div className="h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
              ) : dossierError ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4">
                  <p role="alert" className="text-sm font-medium text-red-700">
                    {dossierError}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAthleteId(null);
                      setDossierError(null);
                    }}
                    className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                  >
                    Return to Talent Discovery
                  </button>
                </div>
              ) : activeDossier ? (
                <AthleteDossierView
                  dossier={activeDossier}
                  currentUser={currentUser}
                  onBack={() => {
                    setSelectedAthleteId(null);
                    setActiveDossier(null);
                  }}
                  onRefreshDossier={() => loadDossier(selectedAthleteId)}
                  onNavigateMessages={() => navigateTo('messages')}
                />
              ) : null
            ) : (
              <AthleteDiscoveryView
                athletes={athletes}
                totalPlatformAthletes={totalPlatformAthletes}
                scopedToSports={scopedToSports}
                currentUser={currentUser}
                loading={athletesLoading}
                error={athletesError}
                onSelectAthlete={handleSelectAthlete}
                onOpenRoleModal={() => setAuthModalOpen(true)}
              />
            )
          ) : null}

          {activeView === 'scouts' ? (
            <ScoutPortfoliosView
              scouts={scouts}
              loading={scoutsLoading}
              error={scoutsError}
            />
          ) : null}

          {activeView === 'messages' ? (
            <DirectMessagesView
              currentUser={currentUser}
              messages={messages}
              loading={messagesLoading}
              error={messagesError}
              onRefresh={loadMessages}
            />
          ) : null}

          {activeView === 'athlete-studio' && currentUser?.role === 'athlete' ? (
            <AthleteStudioView
              currentUser={currentUser}
              ownDossier={ownDossier}
              onProfileUpdated={async () => {
                await hydrateCurrentSession();
                await loadAthletes();
              }}
            />
          ) : null}

          {activeView === 'scout-studio' && currentUser?.role === 'scout' ? (
            <ScoutStudioView
              currentUser={currentUser}
              onUpdated={async () => {
                await hydrateCurrentSession();
                await loadAthletes();
                await loadScouts();
              }}
            />
          ) : null}

          {activeView === 'admin-queue' && currentUser?.role === 'admin' ? (
            <AdminQueueView
              scouts={adminScouts}
              loading={adminLoading}
              error={adminError}
              onRefresh={async () => {
                await loadAdminScouts();
                await loadScouts();
              }}
            />
          ) : null}
        </main>
      </div>

      <AuthRoleModal
        isOpen={authModalOpen}
        currentUser={currentUser}
        authMode={authMode}
        onClose={() => setAuthModalOpen(false)}
        onGoogleSignIn={handleGoogleSignIn}
        onSelectDemoPersona={handleSelectDemoPersona}
        onUpdateFirebaseRole={handleUpdateFirebaseRole}
        onSignOut={handleSignOut}
      />
    </div>
  );
}
