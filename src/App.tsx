import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  MapPin,
  ShieldCheck,
  Clock,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Users,
  CheckCircle2,
  Home,
  Compass,
  Map as MapIcon,
  HeartHandshake,
  User,
  FileText,
  Plus,
} from 'lucide-react';
import { PlatformProvider, usePlatform } from './context/PlatformContext';
import {
  BENGALURU_LOCALITIES,
  NGO_CATEGORIES,
  getLocalityDistanceKm,
  getLocalityInfo,
  BENGALURU_IMAGES,
} from './data/bengaluruData';
import { NgoProfile, Requirement, Donation } from './types';
import { BengaluruInteractiveMap } from './components/BengaluruInteractiveMap';
import { RequirementCard } from './components/RequirementCard';
import { DonationFlowModal } from './components/DonationFlowModal';
import { ImpactReceiptModal } from './components/ImpactReceiptModal';
import { NgoProfileView } from './components/NgoProfileView';
import { NgoRegistrationView } from './components/NgoRegistrationView';
import { DashboardsView } from './components/DashboardsView';
import { ExploreView } from './components/ExploreView';
import { AuthModal } from './components/AuthModal';

type ActivePage = 'home' | 'explore' | 'map' | 'community' | 'dashboard' | 'ngo-profile' | 'register-ngo';

// Animated Counter Hook for Hero Statistics
function useAnimatedCounter(target: number, durationMs = 900): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    let startTime: number | null = null;
    let rafId: number;
    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / durationMs, 1);
      setValue(Math.round(progress * target));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs]);
  return value;
}

const SevaConnectShell: React.FC = () => {
  const {
    currentUser,
    selectedLocality,
    setSelectedLocality,
    ngos: allNgos,
    verifiedNgos: ngos,
    verifiedRequirements: requirements,
    donations,
    updates,
    campaigns,
    notifications,
    contributeToCampaign,
    createCommunityCampaign,
    markAllNotificationsRead,
  } = usePlatform();

  const [activePage, setActivePage] = useState<ActivePage>('home');
  const [inspectedNgo, setInspectedNgo] = useState<NgoProfile | null>(null);
  const [exploreQuery, setExploreQuery] = useState<string>('');
  const [homeNeedSearch, setHomeNeedSearch] = useState<string>('I want to donate books.');
  const [visualizedLocality, setVisualizedLocality] = useState<string>('Whitefield');
  const [homeCategoryTab, setHomeCategoryTab] = useState<string>('All');

  // Modals & Drawers
  const [donationModalTarget, setDonationModalTarget] = useState<{
    requirement: Requirement;
    ngo: NgoProfile;
  } | null>(null);
  const [receiptModalTarget, setReceiptModalTarget] = useState<Donation | null>(null);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [authModalRoleTab, setAuthModalRoleTab] = useState<'donor' | 'ngo' | 'admin'>('donor');
  const [showNotifications, setShowNotifications] = useState<boolean>(false);

  // New Community Campaign Modal State
  const [showNewCampaignForm, setShowNewCampaignForm] = useState(false);
  const [campTitle, setCampTitle] = useState('');
  const [campLocality, setCampLocality] = useState('HSR Layout');
  const [campCategory, setCampCategory] = useState('Clothing');
  const [campTarget, setCampTarget] = useState(100);
  const [campUnit, setCampUnit] = useState('blankets');
  const [campNgoName, setCampNgoName] = useState('');

  const ngoMap = useMemo(() => new Map(ngos.map((n) => [n.id, n])), [ngos]);

  const activeRequirements = useMemo(
    () => requirements.filter((r) => r.status === 'active'),
    [requirements]
  );

  // Animated Hero Stats (#3)
  const animatedNgoCount = useAnimatedCounter(ngos.length);
  const animatedActiveReqCount = useAnimatedCounter(activeRequirements.length);
  const animatedDonationsCount = useAnimatedCounter(donations.length);
  const animatedLocalitiesCount = useAnimatedCounter(BENGALURU_LOCALITIES.length);

  // "Needs Near You" sorted by distance from selectedLocality (#22)
  const needsNearYou = useMemo(() => {
    return [...activeRequirements]
      .map((req) => ({
        req,
        ngo: ngoMap.get(req.ngoId),
        dist: getLocalityDistanceKm(selectedLocality, req.locality),
      }))
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 6);
  }, [activeRequirements, ngoMap, selectedLocality]);

  // Special Feature #39: "Help Where You Live" Local Impact Matching
  const helpWhereYouLive = useMemo(() => {
    const locInfo = getLocalityInfo(selectedLocality);
    const highestMatch = ngos.filter(
      (n) => n.locality.toLowerCase() === selectedLocality.toLowerCase()
    );
    const nearbyMatch = ngos.filter(
      (n) =>
        n.locality.toLowerCase() !== selectedLocality.toLowerCase() &&
        (locInfo.neighbors.includes(n.locality) ||
          getLocalityDistanceKm(selectedLocality, n.locality) <= 6.5)
    );
    return { highestMatch, nearbyMatch };
  }, [ngos, selectedLocality]);

  // Special Feature #40: Homepage Need-First Requirement Matching ("I want to donate books.")
  const homeNeedMatches = useMemo(() => {
    const q = homeNeedSearch.toLowerCase();
    let keyword = 'book';
    let label = 'Books';
    if (q.includes('book')) {
      keyword = 'book';
      label = 'Books';
    } else if (q.includes('rice') || q.includes('food') || q.includes('dal')) {
      keyword = 'food';
      label = 'Food & Grains';
    } else if (q.includes('blanket') || q.includes('cloth') || q.includes('sweater')) {
      keyword = 'cloth';
      label = 'Blankets & Clothing';
    } else if (q.includes('wheelchair') || q.includes('medical') || q.includes('health')) {
      keyword = 'health';
      label = 'Wheelchairs & Medical Supplies';
    } else if (q.includes('bag') || q.includes('school')) {
      keyword = 'bag';
      label = 'School Bags & Kits';
    } else if (q.includes('laptop') || q.includes('computer')) {
      keyword = 'electronic';
      label = 'Laptops & Electronics';
    } else if (q.trim()) {
      keyword = q.trim();
      label = homeNeedSearch.trim();
    }

    const matched = activeRequirements
      .filter((r) => {
        const hay = `${r.title} ${r.category} ${r.description} ${r.unit}`.toLowerCase();
        return hay.includes(keyword);
      })
      .map((req) => ({
        req,
        ngo: ngoMap.get(req.ngoId),
        dist: getLocalityDistanceKm(selectedLocality, req.locality),
      }))
      .sort((a, b) => a.dist - b.dist);

    return { label, matched };
  }, [homeNeedSearch, activeRequirements, ngoMap, selectedLocality]);

  const unreadNotifCount = useMemo(
    () =>
      notifications.filter(
        (n) => !n.read && (!currentUser || n.userId === currentUser.uid)
      ).length,
    [notifications, currentUser]
  );

  const handleOpenNgoProfile = (ngo: NgoProfile) => {
    setInspectedNgo(ngo);
    setActivePage('ngo-profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenDonateModal = (req: Requirement, ngo?: NgoProfile) => {
    const resolvedNgo = ngo || ngoMap.get(req.ngoId) || ngos[0];
    setDonationModalTarget({ requirement: req, ngo: resolvedNgo });
  };

  const handleCreateCampaignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!campTitle.trim()) return;
    createCommunityCampaign({
      title: campTitle.trim(),
      locality: campLocality,
      category: campCategory,
      targetQuantity: Number(campTarget) || 100,
      unit: campUnit.trim() || 'items',
      ngoName: campNgoName,
      deadline: '20 Dec 2026',
    });
    setCampTitle('');
    setShowNewCampaignForm(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAF8] text-slate-900 pb-16 md:pb-0">
      {/* =====================================================================
          1. TOP BAR CONTRACT (Strictly 3 Zones separated by gap-8)
      ===================================================================== */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => setActivePage('home')}
          className="text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display"
        >
          Seva Connect
        </button>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => setActivePage('home')}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
              activePage === 'home' ? 'text-slate-900 font-semibold underline underline-offset-8 decoration-emerald-700 decoration-2' : ''
            }`}
          >
            Landing Page
          </button>
          <button
            type="button"
            onClick={() => setActivePage('explore')}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
              activePage === 'explore' ? 'text-slate-900 font-semibold underline underline-offset-8 decoration-emerald-700 decoration-2' : ''
            }`}
          >
            Explore NGOs
          </button>
          <button
            type="button"
            onClick={() => setActivePage('map')}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
              activePage === 'map' ? 'text-slate-900 font-semibold underline underline-offset-8 decoration-emerald-700 decoration-2' : ''
            }`}
          >
            Bengaluru Map
          </button>
          <button
            type="button"
            onClick={() => setActivePage('community')}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
              activePage === 'community' ? 'text-slate-900 font-semibold underline underline-offset-8 decoration-emerald-700 decoration-2' : ''
            }`}
          >
            Community
          </button>
          <button
            type="button"
            onClick={() => setActivePage('dashboard')}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
              activePage === 'dashboard' ? 'text-slate-900 font-semibold underline underline-offset-8 decoration-emerald-700 decoration-2' : ''
            }`}
          >
            Dashboard
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setShowAuthModal(true)}
            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {currentUser ? `${currentUser.role.toUpperCase()} · Switch Role` : 'Sign In'}
          </button>
        </div>
      </header>

      {/* Contextual Workspace Utility Bar below the Top Bar Contract */}
      <div className="bg-slate-900 text-slate-200 px-4 sm:px-8 py-2 text-xs border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Quick Bengaluru Locality Selector */}
          <div className="flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="text-slate-400 hidden sm:inline">Bengaluru Locality:</span>
            <select
              aria-label="Select Bengaluru Locality"
              value={selectedLocality}
              onChange={(e) => setSelectedLocality(e.target.value)}
              className="bg-slate-800 text-white font-semibold px-2.5 py-1 rounded border border-slate-700 focus:outline-none focus:border-emerald-500 text-xs"
            >
              {BENGALURU_LOCALITIES.map((loc) => (
                <option key={loc.name} value={loc.name}>
                  {loc.name} ({loc.zone})
                </option>
              ))}
            </select>
          </div>

          {/* 3 Role Login Portals, Register NGO & Notifications (#25 & #38) */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActivePage('register-ngo')}
              className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap border ${
                activePage === 'register-ngo'
                  ? 'bg-emerald-700 text-white border-emerald-600'
                  : 'bg-emerald-950/60 text-emerald-300 border-emerald-700/70 hover:text-white hover:bg-emerald-800'
              }`}
            >
              + Register NGO
            </button>
            <span className="text-slate-600 hidden sm:inline">|</span>
            <span className="text-slate-400 hidden lg:inline">3 Role Logins:</span>
            {(['donor', 'ngo', 'admin'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setAuthModalRoleTab(r);
                  setShowAuthModal(true);
                }}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  currentUser?.role === r
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {r === 'ngo' ? 'NGO Login' : r === 'admin' ? 'Admin Login' : 'Donor Login'}
              </button>
            ))}

            <div className="relative ml-1">
              <button
                type="button"
                onClick={() => setShowNotifications((v) => !v)}
                aria-label="Open notifications"
                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 relative flex items-center gap-1"
              >
                <Bell className="w-3.5 h-3.5" />
                {unreadNotifCount > 0 && (
                  <span className="px-1.5 py-0.2 bg-amber-500 text-slate-950 font-mono font-bold text-[10px] rounded">
                    {unreadNotifCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white text-slate-900 border border-slate-200 rounded-xl shadow-xl z-50 p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <span className="text-xs font-bold text-slate-900">
                      Notifications ({notifications.length})
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[11px] font-semibold text-emerald-800 hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.slice(0, 6).map((n) => (
                      <div key={n.id} className="py-2.5 space-y-0.5">
                        <div className="flex items-center justify-between text-xs">
                          <strong className={n.read ? 'text-slate-700' : 'text-slate-900'}>
                            {n.title}
                          </strong>
                          {!n.read && (
                            <span className="text-[10px] font-semibold text-emerald-800">New</span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 leading-snug">{n.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          MAIN VIEW ROUTER
      ===================================================================== */}
      <main className="flex-1">
        {activePage === 'ngo-profile' && inspectedNgo ? (
          <NgoProfileView
            ngo={inspectedNgo}
            onBack={() => setActivePage('home')}
            onDonateToRequirement={(req, ngo) => handleOpenDonateModal(req, ngo)}
            onViewOnMap={(ngo) => {
              setSelectedLocality(ngo.locality);
              setActivePage('map');
            }}
          />
        ) : activePage === 'register-ngo' ? (
          <NgoRegistrationView
            onComplete={() => {
              setAuthModalRoleTab('admin');
              setShowAuthModal(true);
              setActivePage('dashboard');
            }}
            onCancel={() => setActivePage('home')}
          />
        ) : activePage === 'dashboard' ? (
          <DashboardsView
            onSelectNgo={handleOpenNgoProfile}
            onDonateToRequirement={(req, ngo) => handleOpenDonateModal(req, ngo)}
            onOpenReceipt={(don) => setReceiptModalTarget(don)}
            onOpenNgoRegistration={() => setActivePage('register-ngo')}
            onOpenAuthModal={(role) => {
              setAuthModalRoleTab(role);
              setShowAuthModal(true);
            }}
          />
        ) : activePage === 'explore' ? (
          <ExploreView
            initialQuery={exploreQuery}
            onSelectNgo={handleOpenNgoProfile}
            onDonateToRequirement={(req, ngo) => handleOpenDonateModal(req, ngo)}
          />
        ) : activePage === 'map' ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6">
            <div>
              <p className="text-xs font-semibold text-emerald-800">
                Spatial Discovery · {BENGALURU_LOCALITIES.length} Bengaluru Wards
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5">
                Interactive Bengaluru NGO & Resource Need Map
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Click any NGO marker to inspect current requirements and distance from {selectedLocality}.
              </p>
            </div>
            <BengaluruInteractiveMap
              ngos={ngos}
              requirements={requirements}
              selectedLocality={selectedLocality}
              onSelectLocality={setSelectedLocality}
              onSelectNgo={handleOpenNgoProfile}
              onDonateToRequirement={(req, ngo) => handleOpenDonateModal(req, ngo)}
            />
          </div>
        ) : activePage === 'community' ? (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-emerald-800">
                  Citizen Drives & Full Donation Transparency
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5">
                  Bengaluru Community Support Campaigns & Impact Ledger
                </h1>
              </div>
              <button
                type="button"
                onClick={() => setShowNewCampaignForm((v) => !v)}
                className="px-4 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Start Locality Campaign</span>
              </button>
            </div>

            {showNewCampaignForm && (
              <form
                onSubmit={handleCreateCampaignSubmit}
                className="border border-slate-200 rounded-xl bg-white p-6 space-y-4"
              >
                <h2 className="text-base font-bold text-slate-900">
                  Launch a Neighborhood Donation Campaign
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Campaign Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={campTitle}
                      onChange={(e) => setCampTitle(e.target.value)}
                      placeholder="E.g., Indiranagar Community – 150 School Kits for Winter Term"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Bengaluru Locality
                    </label>
                    <select
                      value={campLocality}
                      onChange={(e) => setCampLocality(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {BENGALURU_LOCALITIES.map((l) => (
                        <option key={l.name} value={l.name}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Target Quantity
                    </label>
                    <input
                      type="number"
                      min={5}
                      value={campTarget}
                      onChange={(e) => setCampTarget(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Item Unit
                    </label>
                    <input
                      type="text"
                      value={campUnit}
                      onChange={(e) => setCampUnit(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Partner NGO
                    </label>
                    <select
                      value={campNgoName}
                      onChange={(e) => setCampNgoName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {ngos.map((n) => (
                        <option key={n.id} value={n.name}>
                          {n.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewCampaignForm(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs font-semibold text-white bg-emerald-800 rounded-lg"
                  >
                    Launch Campaign
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {campaigns.map((camp) => {
                const remaining = Math.max(0, camp.targetQuantity - camp.collectedQuantity);
                const pct = Math.min(
                  100,
                  Math.round((camp.collectedQuantity / camp.targetQuantity) * 100)
                );
                return (
                  <div
                    key={camp.id}
                    className="border border-slate-200 rounded-xl bg-white p-5 space-y-3.5"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>
                        {camp.locality} · {camp.category} · {camp.participantsCount} neighbors joined
                      </span>
                      <span className="font-mono text-emerald-800 font-semibold">
                        Due {camp.deadline}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900">{camp.title}</h3>
                    <p className="text-xs text-slate-600">
                      Partner NGO: <strong>{camp.ngoName}</strong> · Organized by {camp.creatorName}
                    </p>
                    <div className="space-y-1.5 pt-1">
                      <div className="flex justify-between text-xs font-mono tabular-nums">
                        <span>Target: {camp.targetQuantity}</span>
                        <span>Collected: {camp.collectedQuantity}</span>
                        <span className="font-bold text-emerald-800">Remaining: {remaining}</span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-700 rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                    <div className="pt-2 flex items-center justify-between">
                      <span className="text-xs font-mono text-slate-500">{pct}% collected</span>
                      <button
                        type="button"
                        onClick={() => contributeToCampaign(camp.id, 5)}
                        disabled={remaining === 0}
                        className="px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 disabled:opacity-40 rounded-lg"
                      >
                        {remaining === 0 ? '✓ Target Reached' : `+ Pledge 5 ${camp.unit}`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* ===================================================================
             LANDING PAGE (Strictly ordered sections #28)
          =================================================================== */
          <div className="space-y-16 py-8 sm:py-12">
            {/* ---------------------------------------------------------------
                2. LANDING PAGE HEADER & HERO SECTION (#3)
            --------------------------------------------------------------- */}
            <section className="max-w-7xl mx-auto px-4 sm:px-8 space-y-8">
              <div className="border-b border-slate-200 pb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                    Seva Connect · Bengaluru NGO & Donor Community Platform
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-0.5">
                    Landing Page
                  </h1>
                </div>
                <span className="text-xs font-medium text-slate-500">
                  Active Locality: <strong className="text-slate-900">{selectedLocality}</strong>
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                {/* Left Copy & CTAs */}
                <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <p className="text-xs font-semibold text-emerald-800 tracking-wide">
                      Bengaluru Hyperlocal Social Impact Platform · {selectedLocality}
                    </p>

                    <h2 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.12]">
                      Turn Your Intention to Help Into Real Local Impact.
                    </h2>

                    <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                      Connect with NGOs across Bengaluru, discover what they need, and make a difference right in your locality.
                    </p>

                    {/* Primary & Secondary Action Buttons (#3) */}
                    <div className="pt-2 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          if (activeRequirements[0]) {
                            handleOpenDonateModal(activeRequirements[0]);
                          } else {
                            setActivePage('explore');
                          }
                        }}
                        className="px-6 py-3 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap"
                      >
                        Donate Now
                      </button>

                      <button
                        type="button"
                        onClick={() => setActivePage('register-ngo')}
                        className="px-5 py-3 text-sm font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                      >
                        Register Your NGO
                      </button>

                      <button
                        type="button"
                        onClick={() => setActivePage('explore')}
                        className="px-4 py-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <span>Explore NGOs</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Documentary Photo Preview Strip */}
                  <div className="p-4 rounded-xl border border-slate-200 bg-white flex items-center gap-4">
                    <img
                      src={BENGALURU_IMAGES.hero}
                      alt="Bengaluru community volunteers organizing books and food kits"
                      referrerPolicy="no-referrer"
                      className="w-24 h-16 object-cover rounded-lg shrink-0 bg-slate-100"
                    />
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold text-slate-900">
                        Transparent Ward-by-Ward Resource Matching
                      </p>
                      <p className="text-xs text-slate-600 leading-snug">
                        Every listed NGO requirement displays exact quantities needed, quantities received, and verified drop-off landmarks across Bengaluru.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Right Simplified Interactive Bengaluru Map (#3) */}
                <div className="lg:col-span-6 flex flex-col justify-between">
                  <BengaluruInteractiveMap
                    ngos={ngos}
                    requirements={requirements}
                    selectedLocality={selectedLocality}
                    onSelectLocality={setSelectedLocality}
                    onSelectNgo={handleOpenNgoProfile}
                    onDonateToRequirement={(req, ngo) => handleOpenDonateModal(req, ngo)}
                    compactHeroMode={true}
                  />
                </div>
              </div>

              {/* Animated Statistics Strip (#3) */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-xl border border-slate-200 bg-white">
                  <span className="text-xs text-slate-500 font-medium">Verified NGOs Visible</span>
                  <p className="text-3xl font-extrabold text-slate-900 font-mono tabular-nums mt-1">
                    {animatedNgoCount}
                  </p>
                  <span className="text-xs text-slate-500">
                    100% Admin-Verified ({allNgos.filter((n) => n.verificationStatus === 'pending').length} Pending in Admin Queue)
                  </span>
                </div>

                <div className="p-5 rounded-xl border border-slate-200 bg-white">
                  <span className="text-xs text-slate-500 font-medium">Active Requirements</span>
                  <p className="text-3xl font-extrabold text-emerald-800 font-mono tabular-nums mt-1">
                    {animatedActiveReqCount}
                  </p>
                  <span className="text-xs text-slate-500">
                    Food, books, mobility aids & blankets
                  </span>
                </div>

                <div className="p-5 rounded-xl border border-slate-200 bg-white">
                  <span className="text-xs text-slate-500 font-medium">Donations Completed</span>
                  <p className="text-3xl font-extrabold text-slate-900 font-mono tabular-nums mt-1">
                    {animatedDonationsCount}
                  </p>
                  <span className="text-xs text-slate-500">
                    Tracked with digital Impact Receipts
                  </span>
                </div>

                <div className="p-5 rounded-xl border border-slate-200 bg-white">
                  <span className="text-xs text-slate-500 font-medium">
                    Bengaluru Localities Covered
                  </span>
                  <p className="text-3xl font-extrabold text-slate-900 font-mono tabular-nums mt-1">
                    {animatedLocalitiesCount}
                  </p>
                  <span className="text-xs text-slate-500">
                    Whitefield, HSR, Koramangala, Jayanagar & more
                  </span>
                </div>
              </div>
            </section>

            {/* ---------------------------------------------------------------
                3. SEARCH NGO / NEED & REQUIREMENT MATCHING (#21 & #40)
            --------------------------------------------------------------- */}
            <section className="max-w-7xl mx-auto px-4 sm:px-8">
              <div className="border border-slate-200 rounded-xl bg-white p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-emerald-800">
                      Need-First Donation Experience
                    </p>
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
                      What Would You Like to Contribute Today?
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Type a specific item (such as “I want to donate books” or “Rice”) to match directly with NGOs needing that exact resource near {selectedLocality}.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setExploreQuery(homeNeedSearch);
                      setActivePage('explore');
                    }}
                    className="text-xs font-semibold text-emerald-800 hover:underline inline-flex items-center gap-1"
                  >
                    <span>Open Advanced Search & Filters</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Search Input & Presets */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={homeNeedSearch}
                      onChange={(e) => setHomeNeedSearch(e.target.value)}
                      placeholder="E.g., I want to donate books."
                      className="w-full pl-10 pr-4 py-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setExploreQuery(homeNeedSearch);
                      setActivePage('explore');
                    }}
                    className="px-6 py-3 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap"
                  >
                    Search All Needs
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-slate-500">Try matching:</span>
                  {[
                    'I want to donate books.',
                    'I want to donate rice.',
                    'I want to donate blankets.',
                    'I want to donate wheelchairs.',
                    'I want to donate school bags.',
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setHomeNeedSearch(sample)}
                      className={`px-3 py-1 rounded-md border transition-colors ${
                        homeNeedSearch === sample
                          ? 'border-emerald-800 bg-emerald-50 text-emerald-950 font-semibold'
                          : 'border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {sample}
                    </button>
                  ))}
                </div>

                {/* Live Requirement Match Results (#40) */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">
                      {homeNeedMatches.label} needed near you ({selectedLocality})
                    </h3>
                    <span className="text-xs font-mono text-slate-500">
                      Sorted by proximity to {selectedLocality}
                    </span>
                  </div>

                  {homeNeedMatches.matched.length > 0 ? (
                    <div className="divide-y divide-slate-200/80">
                      {homeNeedMatches.matched.slice(0, 4).map((item, idx) => {
                        const rem = Math.max(0, item.req.quantityNeeded - item.req.quantityReceived);
                        return (
                          <div
                            key={item.req.id}
                            className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                          >
                            <div className="space-y-0.5">
                              <div>
                                <strong className="font-mono text-emerald-800 mr-2">
                                  {idx + 1}.
                                </strong>
                                <strong className="text-slate-900 text-sm">
                                  {item.req.ngoName}
                                </strong>
                                <span className="text-slate-500"> — {item.req.locality} — </span>
                                <strong className="font-mono text-slate-900">
                                  {item.req.quantityNeeded} {item.req.unit}
                                </strong>{' '}
                                <span className="text-emerald-800 font-mono font-semibold">
                                  ({rem} {item.req.unit} remaining)
                                </span>
                              </div>
                              <p className="text-slate-500 pl-5">
                                {item.req.title} · {item.dist} km from {selectedLocality} · Category:{' '}
                                <strong>{item.req.category}</strong>
                              </p>
                            </div>

                            <div className="flex items-center gap-2">
                              {item.ngo && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenNgoProfile(item.ngo!)}
                                  className="px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-200/70 rounded-md"
                                >
                                  View NGO
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleOpenDonateModal(item.req, item.ngo)}
                                className="px-3.5 py-1.5 font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-md"
                              >
                                Help Now
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      No active requirement matches that exact keyword. Try “books”, “rice”, “blankets”, or “wheelchairs”.
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* ---------------------------------------------------------------
                3B. NGO REQUIREMENTS CATEGORIZED BY NGO-SELECTED CATEGORIES
            --------------------------------------------------------------- */}
            <section className="max-w-7xl mx-auto px-4 sm:px-8">
              {(() => {
                const allSelectedCategories = Array.from(
                  new Set([
                    ...ngos.flatMap((n) => [n.category, ...(n.secondaryCategories || [])]),
                    ...activeRequirements.map((r) => r.category),
                  ])
                ).filter(Boolean);

                const categoriesToDisplay =
                  homeCategoryTab === 'All'
                    ? allSelectedCategories
                    : allSelectedCategories.filter(
                        (c) => c.toLowerCase() === homeCategoryTab.toLowerCase()
                      );

                return (
                  <div className="border border-slate-200 rounded-xl bg-white p-6 sm:p-8 space-y-5">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold text-emerald-800">
                          Categorized by NGO Selected Categories
                        </p>
                        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
                          Verified NGO Requirements by Selected Category ({activeRequirements.length})
                        </h2>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Every requirement listed by an approved NGO is categorized under the categories that NGO selected.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActivePage('explore')}
                        className="text-xs font-semibold text-emerald-800 hover:underline"
                      >
                        Browse all categorized requirements →
                      </button>
                    </div>

                    {allSelectedCategories.length > 0 ? (
                      <>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {['All', ...allSelectedCategories].map((cat) => {
                            const count =
                              cat === 'All'
                                ? activeRequirements.length
                                : activeRequirements.filter(
                                    (r) => r.category.toLowerCase() === cat.toLowerCase()
                                  ).length;
                            const isActive = homeCategoryTab === cat;
                            return (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => setHomeCategoryTab(cat)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                                  isActive
                                    ? 'bg-emerald-800 text-white border-emerald-800 font-semibold'
                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                {cat === 'All'
                                  ? `All NGO Selected Categories (${count})`
                                  : `${cat} (${count})`}
                              </button>
                            );
                          })}
                        </div>

                        <div className="space-y-5">
                          {categoriesToDisplay.map((cat) => {
                            const catReqs = activeRequirements.filter(
                              (r) => r.category.toLowerCase() === cat.toLowerCase()
                            );
                            const catNgos = ngos.filter(
                              (n) =>
                                n.category.toLowerCase() === cat.toLowerCase() ||
                                n.secondaryCategories?.some(
                                  (sc) => sc.toLowerCase() === cat.toLowerCase()
                                )
                            );
                            return (
                              <div
                                key={cat}
                                className="border border-slate-200 rounded-xl bg-slate-50/60 p-4 space-y-3"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                                  <div>
                                    <span className="text-xs font-bold text-emerald-800 uppercase tracking-wide">
                                      NGO Selected Category: {cat}
                                    </span>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                      Selected by NGOs:{' '}
                                      {catNgos.length > 0
                                        ? catNgos.map((n) => `${n.name} (${n.locality})`).join(' · ')
                                        : 'Verified NGOs'}
                                    </p>
                                  </div>
                                  <span className="text-xs font-mono font-semibold text-slate-700">
                                    {catReqs.length} requirement{catReqs.length === 1 ? '' : 's'}
                                  </span>
                                </div>

                                {catReqs.length > 0 ? (
                                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {catReqs.map((req) => {
                                      const ngo = ngoMap.get(req.ngoId);
                                      return (
                                        <RequirementCard
                                          key={req.id}
                                          requirement={req}
                                          ngo={ngo}
                                          selectedLocality={selectedLocality}
                                          onDonate={(r) => handleOpenDonateModal(r, ngo)}
                                          onViewNgo={(n) => handleOpenNgoProfile(n)}
                                        />
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <p className="text-xs text-slate-500 py-1.5">
                                    No active requirements listed under {cat} right now.
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </>
                    ) : (
                      <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                        No verified NGOs or requirements have been listed yet. Once an NGO registers, receives Admin approval, and publishes requirements under its selected categories, donors will see them categorized here.
                      </div>
                    )}
                  </div>
                );
              })()}
            </section>

            {/* ---------------------------------------------------------------
                4. BENGALURU LOCALITY SELECTOR & "HELP WHERE YOU LIVE" (#4 & #39)
            --------------------------------------------------------------- */}
            <section className="max-w-7xl mx-auto px-4 sm:px-8 space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-emerald-800">
                    Locality-First Discovery · No GPS Required
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5">
                    Help Where You Live — Select Your Bengaluru Locality
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Choose any of the 30 major Bengaluru localities below to prioritize NGOs in your neighborhood and adjacent wards.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActivePage('explore')}
                  className="px-4 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Find NGOs near me ({selectedLocality})</span>
                </button>
              </div>

              {/* 30 Bengaluru Localities Selector Grid (#4) */}
              <div className="border border-slate-200 rounded-xl bg-white p-5 space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {BENGALURU_LOCALITIES.map((loc) => {
                    const isSelected =
                      loc.name.toLowerCase() === selectedLocality.toLowerCase();
                    return (
                      <button
                        key={loc.name}
                        type="button"
                        onClick={() => setSelectedLocality(loc.name)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                          isSelected
                            ? 'bg-emerald-800 text-white font-semibold shadow-xs'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {loc.name}
                      </button>
                    );
                  })}
                </div>

                {/* 2-Tier "Help Where You Live" Matching Buckets (#39) */}
                <div className="pt-4 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {/* Bucket 1: Highest Match */}
                  <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-950">
                        01. Highest Match · NGOs in {selectedLocality}
                      </span>
                      <span className="text-xs font-mono text-emerald-800 font-semibold">
                        {helpWhereYouLive.highestMatch.length} found
                      </span>
                    </div>
                    {helpWhereYouLive.highestMatch.length > 0 ? (
                      <div className="space-y-2">
                        {helpWhereYouLive.highestMatch.map((ngo) => (
                          <div
                            key={ngo.id}
                            className="p-3 rounded-lg bg-white border border-emerald-200/80 flex items-center justify-between gap-2"
                          >
                            <div>
                              <p className="text-xs font-bold text-slate-900">{ngo.name}</p>
                              <p className="text-[11px] text-slate-500">
                                {ngo.locality} · {ngo.category}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleOpenNgoProfile(ngo)}
                              className="px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 rounded"
                            >
                              View →
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-600">
                        No NGOs registered directly inside {selectedLocality} yet. See nearby wards in Column 2.
                      </p>
                    )}
                  </div>

                  {/* Bucket 2: Nearby */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">
                        02. Nearby · Adjacent Localities
                      </span>
                      <span className="text-xs font-mono text-slate-500">
                        {getLocalityInfo(selectedLocality).neighbors.slice(0, 3).join(' / ')}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {helpWhereYouLive.nearbyMatch.slice(0, 3).map((ngo) => (
                        <div
                          key={ngo.id}
                          className="p-3 rounded-lg bg-white border border-slate-200 flex items-center justify-between gap-2"
                        >
                          <div>
                            <p className="text-xs font-bold text-slate-900">{ngo.name}</p>
                            <p className="text-[11px] text-slate-500">
                              {ngo.locality} ·{' '}
                              <span className="font-mono">
                                {getLocalityDistanceKm(selectedLocality, ngo.locality)} km
                              </span>
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleOpenNgoProfile(ngo)}
                            className="px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded"
                          >
                            View →
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* ---------------------------------------------------------------
                6. "NEEDS NEAR YOU" & NGOS NEAR YOU (#22)
            --------------------------------------------------------------- */}
            <section className="max-w-7xl mx-auto px-4 sm:px-8 space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-emerald-800">
                    Proximity-Ranked Requirements · Based on {selectedLocality}
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5">
                    Needs Near You ({selectedLocality})
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Calculated using locality coordinates from {selectedLocality} so you can drop off items close to home.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {needsNearYou.slice(0, 3).map(({ req, ngo, dist }) => {
                  const isSame =
                    req.locality.toLowerCase() === selectedLocality.toLowerCase();
                  const rem = Math.max(0, req.quantityNeeded - req.quantityReceived);
                  return (
                    <div
                      key={`near_${req.id}`}
                      className="border border-slate-200 rounded-xl bg-white p-5 flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-bold text-emerald-800 text-sm">
                            {isSame ? `Nearby – ${req.locality}` : `${dist} km away`}
                          </span>
                          <span className="text-slate-500">
                            {req.category} requirement
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-slate-900">{req.title}</h3>
                        <p className="text-xs text-slate-600">
                          NGO: <strong>{req.ngoName}</strong> ({req.locality})
                        </p>
                        <p className="text-xs text-slate-500 font-mono">
                          Remaining: <strong>{rem} {req.unit}</strong> · Needed by {req.deadline}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                        {ngo && (
                          <button
                            type="button"
                            onClick={() => handleOpenNgoProfile(ngo)}
                            className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                          >
                            View NGO Profile
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenDonateModal(req, ngo)}
                          className="px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg"
                        >
                          Help Now
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* ---------------------------------------------------------------
                7. INTERACTIVE BENGALURU MAP & LOCALITY VISUALIZATION (#5 & #30)
            --------------------------------------------------------------- */}
            <section className="max-w-7xl mx-auto px-4 sm:px-8 space-y-6">
              <div>
                <p className="text-xs font-semibold text-emerald-800">
                  Spatial Distribution & Need Density
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5">
                  Interactive Bengaluru NGO Map & Locality Activity Dashboard
                </h2>
              </div>

              <BengaluruInteractiveMap
                ngos={ngos}
                requirements={requirements}
                selectedLocality={selectedLocality}
                onSelectLocality={setSelectedLocality}
                onSelectNgo={handleOpenNgoProfile}
                onDonateToRequirement={(req, ngo) => handleOpenDonateModal(req, ngo)}
              />

              {/* #30 Bengaluru Locality Visualization Board */}
              <div className="border border-slate-200 rounded-xl bg-white p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Bengaluru Locality Activity Visualization
                    </h3>
                    <p className="text-xs text-slate-500">
                      Click any Bengaluru area below to inspect NGOs in that locality and their current resource needs.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {['Whitefield', 'Electronic City', 'Koramangala', 'HSR Layout', 'Jayanagar', 'Indiranagar', 'Malleshwaram', 'Rajajinagar', 'Hebbal', 'BTM Layout'].map(
                    (locName) => {
                      const locNgos = ngos.filter((n) => n.locality === locName);
                      const locReqs = activeRequirements.filter((r) => r.locality === locName);
                      const dots = Array.from({ length: Math.max(1, locNgos.length + locReqs.length) })
                        .slice(0, 5)
                        .map(() => '●')
                        .join(' ');
                      const isActive = visualizedLocality === locName;
                      return (
                        <button
                          key={locName}
                          type="button"
                          onClick={() => setVisualizedLocality(locName)}
                          className={`p-3 rounded-lg border text-left transition-colors ${
                            isActive
                              ? 'border-emerald-800 bg-emerald-50/70 text-slate-900'
                              : 'border-slate-200 hover:border-slate-300 text-slate-700'
                          }`}
                        >
                          <div className="text-xs font-bold">{locName}</div>
                          <div className="text-emerald-800 font-mono text-xs mt-1">{dots}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {locNgos.length} NGO · {locReqs.length} active needs
                          </div>
                        </button>
                      );
                    }
                  )}
                </div>

                {/* Selected Locality Inspector */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 mb-2">
                      NGOs in {visualizedLocality}
                    </h4>
                    <div className="space-y-2">
                      {ngos
                        .filter((n) => n.locality === visualizedLocality)
                        .map((ngo) => (
                          <div
                            key={ngo.id}
                            className="p-3 rounded-lg bg-white border border-slate-200 flex items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <strong className="text-slate-900 block">{ngo.name}</strong>
                              <span className="text-slate-500">
                                {ngo.category} · {ngo.address}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleOpenNgoProfile(ngo)}
                              className="px-3 py-1.5 font-semibold text-emerald-800 bg-emerald-50 rounded-md shrink-0"
                            >
                              Profile
                            </button>
                          </div>
                        ))}
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold text-slate-900 mb-2">
                      Current Needs in {visualizedLocality}
                    </h4>
                    <div className="space-y-2">
                      {activeRequirements
                        .filter((r) => r.locality === visualizedLocality)
                        .map((req) => (
                          <div
                            key={req.id}
                            className="p-3 rounded-lg bg-white border border-slate-200 flex items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <strong className="text-slate-900 block">{req.title}</strong>
                              <span className="text-slate-500 font-mono">
                                {Math.max(0, req.quantityNeeded - req.quantityReceived)} {req.unit}{' '}
                                needed · {req.category}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleOpenDonateModal(req)}
                              className="px-3 py-1.5 font-semibold text-white bg-emerald-800 rounded-md shrink-0"
                            >
                              Donate
                            </button>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* ---------------------------------------------------------------
                8. HOW IT WORKS (#29)
            --------------------------------------------------------------- */}
            <section className="max-w-7xl mx-auto px-4 sm:px-8 space-y-6">
              <div>
                <p className="text-xs font-semibold text-emerald-800">
                  Simple, Transparent Workflow
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5">
                  How Seva Connect Works for Donors & NGOs
                </h2>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* For Donors */}
                <div className="border border-slate-200 rounded-xl bg-white p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h3 className="text-lg font-bold text-slate-900">For Donors</h3>
                    <span className="text-xs text-emerald-800 font-semibold">
                      Hyperlocal Giving
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <span className="text-xs font-mono font-bold text-emerald-800">
                        01 – Find
                      </span>
                      <h4 className="text-sm font-bold text-slate-900">Discover Near You</h4>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Discover NGOs and verified resource requirements near your Bengaluru locality.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <span className="text-xs font-mono font-bold text-emerald-800">
                        02 – Choose
                      </span>
                      <h4 className="text-sm font-bold text-slate-900">Select a Requirement</h4>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Select a specific need—books, food, blankets, or volunteer hours—you want to support.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <span className="text-xs font-mono font-bold text-emerald-800">
                        03 – Impact
                      </span>
                      <h4 className="text-sm font-bold text-slate-900">Track & Verify</h4>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Donate, track the 6-stage fulfillment timeline, and download your Impact Receipt.
                      </p>
                    </div>
                  </div>
                </div>

                {/* For NGOs */}
                <div className="border border-slate-200 rounded-xl bg-white p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h3 className="text-lg font-bold text-slate-900">For NGOs</h3>
                    <span className="text-xs text-emerald-800 font-semibold">
                      Verified Resource Fulfillment
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <span className="text-xs font-mono font-bold text-emerald-800">
                        01 – Register
                      </span>
                      <h4 className="text-sm font-bold text-slate-900">Create NGO Profile</h4>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Register your NGO with Bengaluru locality coordinates and verification credentials.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <span className="text-xs font-mono font-bold text-emerald-800">
                        02 – Share Needs
                      </span>
                      <h4 className="text-sm font-bold text-slate-900">Publish Requirements</h4>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Publish exact item quantities, selected categories, and drop-off instructions.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <span className="text-xs font-mono font-bold text-emerald-800">
                        03 – Receive Support
                      </span>
                      <h4 className="text-sm font-bold text-slate-900">Fulfill & Post Updates</h4>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Connect with local donors, fulfill requirements, and post field photos.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* ---------------------------------------------------------------
                9. COMMUNITY SUPPORT CAMPAIGNS & TRANSPARENCY LEDGER (#31 & #32)
            --------------------------------------------------------------- */}
            <section className="max-w-7xl mx-auto px-4 sm:px-8 space-y-8">
              {/* #31 Community Support */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-emerald-800">
                      Neighborhood Collective Drives
                    </p>
                    <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5">
                      Community Support Campaigns Across Bengaluru
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActivePage('community')}
                    className="text-xs font-semibold text-emerald-800 hover:underline"
                  >
                    Start or browse all community campaigns →
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {campaigns.map((camp) => {
                    const rem = Math.max(0, camp.targetQuantity - camp.collectedQuantity);
                    const pct = Math.min(
                      100,
                      Math.round((camp.collectedQuantity / camp.targetQuantity) * 100)
                    );
                    return (
                      <div
                        key={camp.id}
                        className="border border-slate-200 rounded-xl bg-white p-5 flex flex-col justify-between space-y-4"
                      >
                        <div className="space-y-2">
                          <div className="text-xs text-slate-500">
                            {camp.locality} · {camp.category}
                          </div>
                          <h3 className="text-sm font-bold text-slate-900 leading-snug">
                            {camp.title}
                          </h3>
                          <div className="text-xs font-mono tabular-nums text-slate-700 space-y-0.5 pt-1">
                            <div className="flex justify-between">
                              <span>Target: {camp.targetQuantity}</span>
                              <span>Collected: {camp.collectedQuantity}</span>
                            </div>
                            <div className="text-emerald-800 font-bold">
                              Remaining: {rem} {camp.unit}
                            </div>
                          </div>
                          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-700 rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => contributeToCampaign(camp.id, 4)}
                          disabled={rem === 0}
                          className="w-full py-2 text-xs font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors"
                        >
                          {rem === 0 ? '✓ Campaign Complete' : `+ Contribute 4 ${camp.unit}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* #32 Transparency Feature: "Where Your Help Goes" */}
              <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-emerald-800">
                      100% Verifiable Fulfillment Ledger
                    </p>
                    <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                      Where Your Help Goes — Completed Requirements & Verified Deliveries
                    </h2>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-semibold">
                        <th className="py-3 px-4">Requirement</th>
                        <th className="py-3 px-4">NGO</th>
                        <th className="py-3 px-4">Locality</th>
                        <th className="py-3 px-4">Item Donated</th>
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Verified Impact / Update</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {donations.map((don) => (
                        <tr key={`trans_${don.id}`} className="hover:bg-slate-50/80">
                          <td className="py-3.5 px-4 font-bold text-slate-900">
                            {don.requirementTitle}
                          </td>
                          <td className="py-3.5 px-4 text-slate-700">{don.ngoName}</td>
                          <td className="py-3.5 px-4 text-slate-600">{don.locality}</td>
                          <td className="py-3.5 px-4 font-mono font-semibold text-emerald-800">
                            {don.quantity} {don.unit}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-slate-500">
                            {don.scheduledDate}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-slate-900">
                            {don.status}
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 max-w-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate">{don.impactSummary}</span>
                              <button
                                type="button"
                                onClick={() => setReceiptModalTarget(don)}
                                className="text-emerald-800 font-semibold hover:underline shrink-0"
                              >
                                Receipt
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            {/* ---------------------------------------------------------------
                10. SUCCESS STORIES / NGO FIELD UPDATES (#20 & #28)
            --------------------------------------------------------------- */}
            <section className="max-w-7xl mx-auto px-4 sm:px-8 space-y-6">
              <div>
                <p className="text-xs font-semibold text-emerald-800">
                  Real-World Proof from Bengaluru Wards
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5">
                  Recent NGO Updates & Community Success Stories
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                {updates.slice(0, 4).map((upd) => (
                  <div
                    key={upd.id}
                    className="border border-slate-200 rounded-xl bg-white overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <img
                        src={upd.imageUrl || BENGALURU_IMAGES.education}
                        alt={upd.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-40 object-cover bg-slate-100"
                      />
                      <div className="p-4 space-y-2">
                        <div className="text-xs text-slate-500">
                          <span>{upd.locality}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{upd.dateLabel}</span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 leading-snug">
                          {upd.title}
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                          {upd.description}
                        </p>
                      </div>
                    </div>
                    <div className="px-4 py-3 border-t border-slate-100 text-xs font-semibold text-emerald-800">
                      {upd.ngoName}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* ---------------------------------------------------------------
                11. NGO REGISTRATION CTA (#28)
            --------------------------------------------------------------- */}
            <section className="max-w-7xl mx-auto px-4 sm:px-8">
              <div className="rounded-xl bg-slate-900 text-white p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2 max-w-2xl">
                  <p className="text-xs font-semibold text-emerald-400">
                    For Bengaluru Non-Profits, Trusts & Shelters
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold">
                    Are You Running an NGO or Community Initiative in Bengaluru?
                  </h2>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Register your organization, complete document verification, and publish your exact resource requirements to connect with donors right in your locality.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActivePage('register-ngo')}
                    className="px-6 py-3 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Register Your NGO Now
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthModalRoleTab('ngo');
                      setShowAuthModal(true);
                    }}
                    className="px-5 py-3 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap"
                  >
                    NGO Portal Login
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* =====================================================================
          12. QUIET FOOTER (#28)
      ===================================================================== */}
      <footer className="border-t border-slate-200 bg-white px-4 sm:px-8 py-8 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <span className="font-bold text-slate-900">Seva Connect</span> — NGO & Donor Community Platform for Bengaluru.
            <p className="text-[11px] text-slate-400 mt-0.5">
              Only registered NGOs verified and approved by the Platform Admin appear on the platform.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => setActivePage('home')}
              className="hover:text-slate-900"
            >
              Landing Page
            </button>
            <button
              type="button"
              onClick={() => setActivePage('explore')}
              className="hover:text-slate-900"
            >
              Explore NGOs
            </button>
            <button
              type="button"
              onClick={() => setActivePage('map')}
              className="hover:text-slate-900"
            >
              Bengaluru Map
            </button>
            <button
              type="button"
              onClick={() => setActivePage('register-ngo')}
              className="hover:text-slate-900"
            >
              Register NGO
            </button>
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="hover:text-slate-900"
            >
              Sign In
            </button>
          </div>
        </div>
      </footer>

      {/* =====================================================================
          MOBILE BOTTOM NAVIGATION (#26: Home | Explore | Map | Donations | Profile)
      ===================================================================== */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white border-t border-slate-200 grid grid-cols-5 items-center text-[11px] font-medium text-slate-600"
      >
        <button
          type="button"
          onClick={() => setActivePage('home')}
          className={`flex flex-col items-center justify-center gap-0.5 h-full ${
            activePage === 'home' ? 'text-emerald-800 font-bold' : ''
          }`}
        >
          <Home className="w-4 h-4" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => setActivePage('explore')}
          className={`flex flex-col items-center justify-center gap-0.5 h-full ${
            activePage === 'explore' ? 'text-emerald-800 font-bold' : ''
          }`}
        >
          <Compass className="w-4 h-4" />
          <span>Explore</span>
        </button>

        <button
          type="button"
          onClick={() => setActivePage('map')}
          className={`flex flex-col items-center justify-center gap-0.5 h-full ${
            activePage === 'map' ? 'text-emerald-800 font-bold' : ''
          }`}
        >
          <MapIcon className="w-4 h-4" />
          <span>Map</span>
        </button>

        <button
          type="button"
          onClick={() => setActivePage('community')}
          className={`flex flex-col items-center justify-center gap-0.5 h-full ${
            activePage === 'community' ? 'text-emerald-800 font-bold' : ''
          }`}
        >
          <HeartHandshake className="w-4 h-4" />
          <span>Donations</span>
        </button>

        <button
          type="button"
          onClick={() => setActivePage('dashboard')}
          className={`flex flex-col items-center justify-center gap-0.5 h-full ${
            activePage === 'dashboard' ? 'text-emerald-800 font-bold' : ''
          }`}
        >
          <User className="w-4 h-4" />
          <span>Profile</span>
        </button>
      </nav>

      {/* =====================================================================
          MODALS
      ===================================================================== */}
      {donationModalTarget && (
        <DonationFlowModal
          requirement={donationModalTarget.requirement}
          ngo={donationModalTarget.ngo}
          onClose={() => setDonationModalTarget(null)}
          onOpenReceipt={(don) => setReceiptModalTarget(don)}
        />
      )}

      {receiptModalTarget && (
        <ImpactReceiptModal
          donation={receiptModalTarget}
          onClose={() => setReceiptModalTarget(null)}
        />
      )}

      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onSuccessNavigate={(dest) => setActivePage(dest)}
          initialRoleTab={authModalRoleTab}
        />
      )}
    </div>
  );
};

export default function App() {
  return (
    <PlatformProvider>
      <SevaConnectShell />
    </PlatformProvider>
  );
}
