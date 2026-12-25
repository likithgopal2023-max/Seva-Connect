import React, { useState, useMemo } from 'react';
import {
  Plus,
  ShieldCheck,
  Clock,
  FileText,
  CheckCircle2,
  XCircle,
  MapPin,
  Trash2,
  TrendingUp,
  Send,
  Heart,
  Award,
  Sparkles,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import {
  NgoProfile,
  Requirement,
  Donation,
  DonationStatus,
} from '../types';
import {
  BENGALURU_LOCALITIES,
  NGO_CATEGORIES,
  DONOR_PREFERENCE_CATEGORIES,
  getLocalityDistanceKm,
  BENGALURU_IMAGES,
} from '../data/bengaluruData';
import { RequirementCard } from './RequirementCard';

interface DashboardsViewProps {
  onSelectNgo: (ngo: NgoProfile) => void;
  onDonateToRequirement: (req: Requirement, ngo: NgoProfile) => void;
  onOpenReceipt: (donation: Donation) => void;
  onOpenNgoRegistration: () => void;
  onOpenAuthModal: (role: 'donor' | 'ngo' | 'admin') => void;
}

const DONATION_STATUS_ORDER: DonationStatus[] = [
  'Request Submitted',
  'NGO Accepted',
  'Scheduled',
  'Donated',
  'Received',
  'Completed',
];

export const DashboardsView: React.FC<DashboardsViewProps> = ({
  onSelectNgo,
  onDonateToRequirement,
  onOpenReceipt,
  onOpenNgoRegistration,
  onOpenAuthModal,
}) => {
  const {
    currentUser,
    isFirebaseAdmin,
    firebaseUser,
    loginWithGoogle,
    selectedLocality,
    setSelectedLocality,
    ngos,
    requirements,
    donations,
    favoriteNgoIds,
    registeredDonorsCount,
    activeNgoForCurrentUser,
    lastIssuedCredentials,
    clearLastIssuedCredentials,
    updateNgoCategories,
    addRequirement,
    updateRequirementProgress,
    updateDonationStatus,
    postNgoUpdate,
    verifyNgoAsAdmin,
    deleteRequirementAsAdmin,
  } = usePlatform();

  const [adminActionError, setAdminActionError] = useState('');
  const [adminActionBusyId, setAdminActionBusyId] = useState<string | null>(null);

  // NGO Dashboard Add Requirement Modal State
  const [showAddReqModal, setShowAddReqModal] = useState(false);
  const [showEditNgoCategories, setShowEditNgoCategories] = useState(false);
  const [ngoCategoryFilter, setNgoCategoryFilter] = useState<string>('All');
  const [donorCategoryFilter, setDonorCategoryFilter] = useState<string>('All');
  const [reqTitle, setReqTitle] = useState('');
  const [reqCategory, setReqCategory] = useState('');
  const [reqDesc, setReqDesc] = useState('');
  const [reqQtyNeeded, setReqQtyNeeded] = useState(50);
  const [reqQtyReceived, setReqQtyReceived] = useState(0);
  const [reqUnit, setReqUnit] = useState('kg');
  const [reqDeadline, setReqDeadline] = useState('15 Dec 2026');
  const [reqEstValue, setReqEstValue] = useState(15000);
  const [reqPrefType, setReqPrefType] = useState<'Physical' | 'Financial' | 'Volunteer' | 'Any'>('Physical');
  const [reqInstructions, setReqInstructions] = useState('');

  // NGO Post Update Form State
  const [updTitle, setUpdTitle] = useState('');
  const [updDesc, setUpdDesc] = useState('');
  const [updImage, setUpdImage] = useState(BENGALURU_IMAGES.education);

  // Admin Filter State
  const [adminTab, setAdminTab] = useState<'verification' | 'requirements' | 'donations' | 'localities'>('verification');

  // Smart NGO Recommendation Engine (#13) - top-level hook before any conditional returns
  const recommendedNgos = useMemo(() => {
    const donorLoc = selectedLocality || currentUser?.locality || 'HSR Layout';
    const interests = (currentUser?.preferredCategories || ['Education', 'Food']).map((c) =>
      c.toLowerCase()
    );

    return [...ngos]
      .filter((n) => n.verificationStatus === 'verified')
      .map((ngo) => {
        const ngoReqs = requirements.filter((r) => r.ngoId === ngo.id && r.status === 'active');
        const dist = getLocalityDistanceKm(donorLoc, ngo.locality);
        const inSameLocality = ngo.locality.toLowerCase() === donorLoc.toLowerCase();
        const isNearby = dist <= 6.5;
        const matchesInterest =
          interests.includes(ngo.category.toLowerCase()) ||
          ngoReqs.some((r) => interests.includes(r.category.toLowerCase()));

        let tier = 4;
        let matchReason = `Verified in ${ngo.locality}`;
        if (inSameLocality && matchesInterest) {
          tier = 1;
          matchReason = `Tier 1 Match · In ${donorLoc} & needs ${ngo.category}`;
        } else if (isNearby && matchesInterest) {
          tier = 2;
          matchReason = `Nearby (${dist} km) · Matches your interest in ${ngo.category}`;
        } else if (inSameLocality) {
          tier = 3;
          matchReason = `Located right in ${donorLoc}`;
        }

        return { ngo, ngoReqs, dist, tier, matchReason };
      })
      .sort((a, b) => a.tier - b.tier || a.dist - b.dist)
      .slice(0, 6);
  }, [ngos, requirements, selectedLocality, currentUser]);

  // If not logged in, prompt role login
  if (!currentUser) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-2xl font-bold text-slate-900">Sign In to Access Your Dashboard</h2>
        <p className="text-sm text-slate-600">
          Select your role below to sign in to the Donor, NGO, or Admin portal.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onOpenAuthModal('donor')}
            className="px-4 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg"
          >
            Donor Login
          </button>
          <button
            type="button"
            onClick={() => onOpenAuthModal('ngo')}
            className="px-4 py-2.5 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg"
          >
            NGO Login
          </button>
          <button
            type="button"
            onClick={() => onOpenAuthModal('admin')}
            className="px-4 py-2.5 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg"
          >
            Admin Login
          </button>
        </div>
      </div>
    );
  }

  // ============================================================================
  // ROLE 1: DONOR DASHBOARD (#12, #13, #17, #18)
  // ============================================================================
  if (currentUser.role === 'donor') {
    const myDonations = donations.filter((d) => d.donorId === currentUser.uid);
    const uniqueNgosSupported = Array.from(new Set(myDonations.map((d) => d.ngoId)));
    const uniqueLocalitiesImpacted = Array.from(new Set(myDonations.map((d) => d.locality)));
    const completedDonationsCount = myDonations.filter((d) => d.status === 'Completed').length;
    const totalItemsDonated = myDonations.reduce((acc, d) => acc + d.quantity, 0);
    const savedNgosList = ngos.filter(
      (n) => n.verificationStatus === 'verified' && favoriteNgoIds.includes(n.id)
    );

    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Donor Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-xs font-semibold text-emerald-800">
              Donor Impact Workspace · Citizen Account
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5">
              Welcome, {currentUser.name}
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              Home Locality: <strong>{selectedLocality}</strong> · Interests:{' '}
              {currentUser.preferredCategories.join(' · ')}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-600">My Locality:</label>
            <select
              value={selectedLocality}
              onChange={(e) => setSelectedLocality(e.target.value)}
              className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-emerald-700"
            >
              {BENGALURU_LOCALITIES.map((loc) => (
                <option key={loc.name} value={loc.name}>
                  {loc.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* My Impact KPI Cards (#12) */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          <div className="p-4 rounded-xl border border-slate-200 bg-white">
            <span className="text-xs text-slate-500">Total Donations</span>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
              {myDonations.length}
            </p>
            <span className="text-[11px] text-slate-500">{totalItemsDonated} total units pledged</span>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-white">
            <span className="text-xs text-slate-500">NGOs Supported</span>
            <p className="text-2xl font-bold text-emerald-800 font-mono tabular-nums mt-1">
              {uniqueNgosSupported.length}
            </p>
            <span className="text-[11px] text-slate-500">Verified Bengaluru partners</span>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-white">
            <span className="text-xs text-slate-500">Requirements Fulfilled</span>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
              {completedDonationsCount}
            </p>
            <span className="text-[11px] text-slate-500">With digital impact receipts</span>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-white">
            <span className="text-xs text-slate-500">Localities Impacted</span>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
              {uniqueLocalitiesImpacted.length}
            </p>
            <span className="text-[11px] text-slate-500 truncate block">
              {uniqueLocalitiesImpacted.join(', ')}
            </span>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-white col-span-2 sm:col-span-1">
            <span className="text-xs text-slate-500">Beneficiaries Helped</span>
            <p className="text-2xl font-bold text-emerald-800 font-mono tabular-nums mt-1">
              {totalItemsDonated * 3}
            </p>
            <span className="text-[11px] text-slate-500">Direct local citizens</span>
          </div>
        </div>

        {/* “Your Bengaluru Impact” Feature (#18) */}
        <div className="border border-slate-200 rounded-xl bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-emerald-800">Local Impact Footprints</p>
              <h2 className="text-lg font-bold text-slate-900">
                Your Bengaluru Impact — You helped {uniqueNgosSupported.length} NGOs across Bengaluru
              </h2>
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {totalItemsDonated} items donated across {uniqueLocalitiesImpacted.length} wards
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {myDonations.map((don) => (
              <div
                key={`imp_${don.id}`}
                className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900">{don.locality}</span>
                  <span className="text-emerald-800 font-semibold">→ {don.category}</span>
                </div>
                <p className="text-xs text-slate-700 font-medium truncate">{don.ngoName}</p>
                <p className="text-[11px] text-slate-500 font-mono">
                  {don.quantity} {don.unit} · {don.requirementTitle}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Categorized Verified NGO Requirements (Grouped by NGO-Selected Categories) */}
        {(() => {
          const verifiedNgosList = ngos.filter((n) => n.verificationStatus === 'verified');
          const verifiedNgoMap = new Map(verifiedNgosList.map((n) => [n.id, n]));
          const activeVerifiedReqs = requirements.filter(
            (r) => r.status === 'active' && verifiedNgoMap.has(r.ngoId)
          );
          const allSelectedCategories = Array.from(
            new Set([
              ...verifiedNgosList.flatMap((n) => [n.category, ...(n.secondaryCategories || [])]),
              ...activeVerifiedReqs.map((r) => r.category),
            ])
          ).filter(Boolean);

          const categoriesToDisplay =
            donorCategoryFilter === 'All'
              ? allSelectedCategories
              : allSelectedCategories.filter(
                  (c) => c.toLowerCase() === donorCategoryFilter.toLowerCase()
                );

          return (
            <div className="border border-slate-200 rounded-xl bg-white p-6 space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-emerald-800">
                    Direct Requirement Discovery · Categorized by NGO Selected Categories
                  </p>
                  <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                    NGO Requirements by Selected Categories ({activeVerifiedReqs.length})
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Browse requirements published by verified NGOs, organized under the categories each NGO selected.
                  </p>
                </div>
              </div>

              {/* Category Filter Tabs */}
              {allSelectedCategories.length > 0 ? (
                <>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {['All', ...allSelectedCategories].map((cat) => {
                      const count =
                        cat === 'All'
                          ? activeVerifiedReqs.length
                          : activeVerifiedReqs.filter(
                              (r) => r.category.toLowerCase() === cat.toLowerCase()
                            ).length;
                      const isActive = donorCategoryFilter === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setDonorCategoryFilter(cat)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                            isActive
                              ? 'bg-emerald-800 text-white border-emerald-800 font-semibold'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {cat === 'All' ? `All NGO Selected Categories (${count})` : `${cat} (${count})`}
                        </button>
                      );
                    })}
                  </div>

                  {/* Categorized Requirements Display */}
                  <div className="space-y-6">
                    {categoriesToDisplay.map((cat) => {
                      const catReqs = activeVerifiedReqs.filter(
                        (r) => r.category.toLowerCase() === cat.toLowerCase()
                      );
                      const catNgos = verifiedNgosList.filter(
                        (n) =>
                          n.category.toLowerCase() === cat.toLowerCase() ||
                          n.secondaryCategories?.some((sc) => sc.toLowerCase() === cat.toLowerCase())
                      );
                      return (
                        <div
                          key={cat}
                          className="border border-slate-200 rounded-xl bg-slate-50/60 p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                            <div>
                              <span className="text-xs font-bold text-emerald-800 uppercase tracking-wide">
                                Category: {cat}
                              </span>
                              <p className="text-xs text-slate-500 mt-0.5">
                                Selected by:{' '}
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
                                const parentNgo = verifiedNgoMap.get(req.ngoId);
                                return (
                                  <RequirementCard
                                    key={req.id}
                                    requirement={req}
                                    ngo={parentNgo}
                                    selectedLocality={selectedLocality}
                                    onDonate={(r) => {
                                      if (parentNgo) onDonateToRequirement(r, parentNgo);
                                    }}
                                    onViewNgo={(n) => onSelectNgo(n)}
                                  />
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-xs text-slate-500 py-2">
                              No active requirements published under {cat} right now.
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="p-6 rounded-lg bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                  No verified NGOs or requirements have been published yet. Once an NGO registers, is approved by the Admin, and lists requirements under its selected categories, they will appear here by category.
                </div>
              )}
            </div>
          );
        })()}

        {/* Smart NGO Recommendations ("Recommended for You" / "Recommended NGOs Near You") (#12 & #13) */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-emerald-800">
                Smart Recommendation Engine · Locality: {selectedLocality} · Interests:{' '}
                {currentUser.preferredCategories.join(', ')}
              </p>
              <h2 className="text-xl font-bold text-slate-900">Recommended NGOs Near You</h2>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {recommendedNgos.map(({ ngo, ngoReqs, dist, matchReason }) => {
              const topReq = ngoReqs[0];
              return (
                <div
                  key={ngo.id}
                  className="border border-slate-200 rounded-xl bg-white p-5 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs text-emerald-800 font-semibold">
                      <span>{matchReason}</span>
                      <span className="font-mono text-slate-500">{dist} km</span>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-slate-900">{ngo.name}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {ngo.locality} · {ngo.category} · ✓ Verified NGO
                      </p>
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-2">{ngo.description}</p>

                    {topReq && (
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-900 truncate">
                            Need: {topReq.title}
                          </span>
                          <span className="text-emerald-800 font-semibold shrink-0">
                            {topReq.category}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          Remaining: {Math.max(0, topReq.quantityNeeded - topReq.quantityReceived)}{' '}
                          {topReq.unit} of {topReq.quantityNeeded} {topReq.unit}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectNgo(ngo)}
                      className="px-3 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                    >
                      View NGO Profile
                    </button>
                    {topReq && (
                      <button
                        type="button"
                        onClick={() => onDonateToRequirement(topReq, ngo)}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg"
                      >
                        Help Now
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Donation Tracking History & Impact Receipts (#17 & #41) */}
        <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                My Donation History & Real-Time Tracking Timeline
              </h2>
              <p className="text-xs text-slate-500">
                Track every contribution from Request Submitted to Completed and download official Impact Receipts.
              </p>
            </div>
          </div>

          {myDonations.length > 0 ? (
            <div className="divide-y divide-slate-200">
              {myDonations.map((don) => {
                const currentIdx = DONATION_STATUS_ORDER.indexOf(don.status);
                return (
                  <div key={don.id} className="p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                          <strong className="text-slate-900">{don.donationCode}</strong>
                          <span>·</span>
                          <span>{don.scheduledDate}</span>
                          <span>·</span>
                          <span>{don.locality}</span>
                          <span>·</span>
                          <span>
                            {don.donationType} ({don.logisticsType})
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-slate-900 mt-1">
                          {don.quantity} {don.unit} — {don.requirementTitle}
                        </h3>
                        <p className="text-xs text-slate-600">
                          Recipient NGO: <strong>{don.ngoName}</strong>
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenReceipt(don)}
                          className="px-3.5 py-2 text-xs font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors inline-flex items-center gap-1.5"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Impact Receipt</span>
                        </button>
                      </div>
                    </div>

                    {/* Visual 6-Step Status Timeline (#17) */}
                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-1">
                      {DONATION_STATUS_ORDER.map((step, idx) => {
                        const isDone = idx < currentIdx || don.status === 'Completed';
                        const isCurrent = idx === currentIdx && don.status !== 'Completed';
                        return (
                          <div
                            key={step}
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center gap-1.5 ${
                              isDone
                                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 font-medium'
                                : isCurrent
                                ? 'border-amber-300 bg-amber-50 text-amber-900 font-bold'
                                : 'border-slate-200 bg-slate-50 text-slate-400'
                            }`}
                          >
                            <span className="font-mono">
                              {isDone ? '✓' : isCurrent ? '●' : '○'}
                            </span>
                            <span className="truncate">{step}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-slate-500">
              No donations yet. Choose a requirement in your Bengaluru locality to make your first contribution.
            </div>
          )}
        </div>

        {/* Saved / Favorite NGOs */}
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">
            Saved / Favourite NGOs ({savedNgosList.length})
          </h2>
          {savedNgosList.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {savedNgosList.map((ngo) => (
                <div
                  key={`fav_${ngo.id}`}
                  className="p-4 rounded-xl border border-slate-200 bg-white flex flex-col justify-between gap-3"
                >
                  <div>
                    <p className="text-xs text-slate-500">
                      {ngo.locality} · {ngo.category}
                    </p>
                    <h3 className="text-sm font-bold text-slate-900 mt-0.5">{ngo.name}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectNgo(ngo)}
                    className="w-full py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors"
                  >
                    Open NGO Profile
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">No saved NGOs yet.</p>
          )}
        </div>
      </div>
    );
  }

  // ============================================================================
  // ROLE 2: NGO DASHBOARD (#7, #8, #19, #20)
  // ============================================================================
  if (currentUser.role === 'ngo') {
    const myNgo = activeNgoForCurrentUser;
    if (!myNgo) {
      return (
        <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
          <h2 className="text-xl font-bold text-slate-900">No Registered NGO Profile Found</h2>
          <p className="text-xs text-slate-600">
            Register your NGO to submit it for Admin approval, or sign in with the Google account you used to register.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenNgoRegistration}
              className="px-4 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg"
            >
              Register Your NGO
            </button>
            {!firebaseUser && (
              <button
                type="button"
                onClick={async () => {
                  setAdminActionError('');
                  try {
                    await loginWithGoogle('ngo', selectedLocality);
                  } catch (err) {
                    setAdminActionError(
                      err instanceof Error ? err.message : 'Google Sign-In failed.'
                    );
                  }
                }}
                className="px-4 py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
              >
                Sign in with Google
              </button>
            )}
          </div>
          {adminActionError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 font-medium text-left">
              {adminActionError}
            </div>
          )}
        </div>
      );
    }
    const myReqs = requirements.filter((r) => r.ngoId === myNgo.id);
    const activeReqs = myReqs.filter((r) => r.status === 'active');
    const fulfilledReqs = myReqs.filter((r) => r.status === 'fulfilled');
    const myDonations = donations.filter((d) => d.ngoId === myNgo.id);
    const pendingDonations = myDonations.filter((d) => d.status !== 'Completed');
    const uniqueDonors = Array.from(new Set(myDonations.map((d) => d.donorName)));

    // Categories selected by this NGO during registration (plus any categories already used by its requirements)
    const myNgoSelectedCategories = Array.from(
      new Set([
        myNgo.category,
        ...(myNgo.secondaryCategories || []),
        ...myReqs.map((r) => r.category),
      ])
    ).filter(Boolean);

    const effectiveReqCategory =
      reqCategory && myNgoSelectedCategories.includes(reqCategory)
        ? reqCategory
        : myNgoSelectedCategories[0] || myNgo.category;

    const handleToggleNgoSelectedCategory = (cat: string) => {
      if (cat === myNgo.category) return;
      const currentSec = myNgo.secondaryCategories || [];
      const nextSec = currentSec.includes(cat)
        ? currentSec.filter((c) => c !== cat)
        : [...currentSec, cat];
      updateNgoCategories(myNgo.id, nextSec);
    };

    const handleCreateRequirement = (e: React.FormEvent) => {
      e.preventDefault();
      if (!reqTitle.trim()) return;
      addRequirement({
        ngoId: myNgo.id,
        ngoName: myNgo.name,
        locality: myNgo.locality,
        title: reqTitle.trim(),
        category: effectiveReqCategory,
        description: reqDesc.trim() || `${reqTitle} needed for beneficiaries in ${myNgo.locality}.`,
        quantityNeeded: Math.max(1, Number(reqQtyNeeded)),
        quantityReceived: Math.max(0, Number(reqQtyReceived)),
        unit: reqUnit.trim() || 'units',
        deadline: reqDeadline.trim() || '20 Dec 2026',
        estimatedValue: Number(reqEstValue) || 10000,
        preferredDonationType: reqPrefType,
        photoUrl: BENGALURU_IMAGES.education,
        instructions: reqInstructions.trim() || `Drop-off accepted at ${myNgo.address}`,
      });
      setReqTitle('');
      setReqDesc('');
      setShowAddReqModal(false);
    };

    const handlePostUpdate = (e: React.FormEvent) => {
      e.preventDefault();
      if (!updTitle.trim() || !updDesc.trim()) return;
      postNgoUpdate({
        ngoId: myNgo.id,
        ngoName: myNgo.name,
        locality: myNgo.locality,
        title: updTitle.trim(),
        description: updDesc.trim(),
        imageUrl: updImage,
      });
      setUpdTitle('');
      setUpdDesc('');
    };

    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* NGO Header & Verification Banner */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {myNgo.verificationStatus === 'verified' ? (
                <span className="inline-flex items-center gap-1 font-bold text-emerald-800">
                  <ShieldCheck className="w-4 h-4" />
                  ✓ Admin-Verified NGO
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                  <Clock className="w-4 h-4" />
                  Verification Pending
                </span>
              )}
              <span>·</span>
              <span className="text-slate-600">
                {myNgo.locality} ({myNgo.zone} Bengaluru)
              </span>
              <span>·</span>
              <span className="font-mono text-slate-500">Reg: {myNgo.registrationNumber}</span>
              {myNgo.ngoUsername && (
                <>
                  <span>·</span>
                  <span className="font-mono font-semibold text-emerald-800">
                    NGO Login ID: {myNgo.ngoUsername}
                  </span>
                </>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
              {myNgo.name} — NGO Management Dashboard
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              Authorized Coordinator: {myNgo.authorizedPersonName} · Selected NGO Categories:{' '}
              <strong className="text-emerald-800">{myNgoSelectedCategories.join(' · ')}</strong> ·{' '}
              {myNgo.address}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onSelectNgo(myNgo)}
              className="px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
            >
              View Public NGO Profile
            </button>
            <button
              type="button"
              onClick={() => setShowEditNgoCategories((v) => !v)}
              className="px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              {showEditNgoCategories ? 'Done Editing Categories' : 'Manage NGO Categories'}
            </button>
            {myNgo.verificationStatus === 'verified' && (
              <button
                type="button"
                onClick={() => {
                  setReqCategory(
                    ngoCategoryFilter !== 'All' ? ngoCategoryFilter : myNgo.category
                  );
                  setShowAddReqModal(true);
                }}
                className="px-4 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>+ List Requirement in Selected Category</span>
              </button>
            )}
          </div>
        </div>

        {/* NGO Status & Issued Credentials Banner */}
        {myNgo.verificationStatus === 'pending' ? (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 space-y-1">
            <p className="font-bold">Verification Pending — Waiting for Admin Approval</p>
            <p className="text-amber-900">
              Your NGO <strong>{myNgo.name}</strong> ({myNgo.locality}) is saved and visible in the Admin verification queue. Once the Admin approves it, it will appear in the public directory and your unique NGO Username &amp; Password will show here.
            </p>
          </div>
        ) : myNgo.verificationStatus === 'verified' && myNgo.ngoUsername && myNgo.ngoPassword ? (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="space-y-0.5 text-emerald-950">
              <p className="font-bold">Approved NGO Login Credentials</p>
              <p className="text-emerald-900">
                Use these Admin-issued credentials anytime in the NGO Login portal:
              </p>
            </div>
            <div className="flex flex-wrap gap-3 font-mono">
              <span className="px-3 py-1.5 rounded bg-white border border-emerald-300 text-slate-900">
                Username: <strong className="text-emerald-900">{myNgo.ngoUsername}</strong>
              </span>
              <span className="px-3 py-1.5 rounded bg-white border border-emerald-300 text-slate-900">
                Password: <strong className="text-emerald-900">{myNgo.ngoPassword}</strong>
              </span>
            </div>
          </div>
        ) : null}

        {/* NGO Selected Categories Drawer */}
        {showEditNgoCategories && (
          <div className="border border-emerald-200 rounded-xl bg-emerald-50/40 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Categories Selected by {myNgo.name}
                </h3>
                <p className="text-xs text-slate-600">
                  Select the categories your NGO works in. Every requirement you publish will be categorized under one of your selected categories and displayed to donors under that category.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {NGO_CATEGORIES.map((cat) => {
                const isPrimary = cat === myNgo.category;
                const isSelected = isPrimary || (myNgo.secondaryCategories || []).includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleToggleNgoSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      isPrimary
                        ? 'bg-emerald-900 text-white border-emerald-900 font-semibold'
                        : isSelected
                        ? 'bg-emerald-700 text-white border-emerald-700 font-semibold'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {isPrimary ? `✓ ${cat} (Primary)` : isSelected ? `✓ ${cat}` : `+ ${cat}`}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 6 NGO Dashboard KPI Cards (#7) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="p-4 rounded-xl border border-slate-200 bg-white">
            <span className="text-xs text-slate-500">Total Donations</span>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
              {myDonations.length}
            </p>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 bg-white">
            <span className="text-xs text-slate-500">Active Requirements</span>
            <p className="text-2xl font-bold text-emerald-800 font-mono tabular-nums mt-1">
              {activeReqs.length}
            </p>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 bg-white">
            <span className="text-xs text-slate-500">Fulfilled Needs</span>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
              {fulfilledReqs.length}
            </p>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 bg-white">
            <span className="text-xs text-slate-500">Pending Donations</span>
            <p className="text-2xl font-bold text-amber-700 font-mono tabular-nums mt-1">
              {pendingDonations.length}
            </p>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 bg-white">
            <span className="text-xs text-slate-500">Total Donors</span>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
              {uniqueDonors.length}
            </p>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 bg-white">
            <span className="text-xs text-slate-500">Selected Categories</span>
            <p className="text-2xl font-bold text-emerald-800 font-mono tabular-nums mt-1">
              {myNgoSelectedCategories.length}
            </p>
          </div>
        </div>

        {/* Add Requirement Modal (#8) */}
        {showAddReqModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full p-6 shadow-xl my-8 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Publish New NGO Resource Requirement
                  </h2>
                  <p className="text-xs text-slate-500">
                    Publishing for {myNgo.name} · {myNgo.locality} · Selected Categories:{' '}
                    <strong>{myNgoSelectedCategories.join(', ')}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddReqModal(false)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Close
                </button>
              </div>

              <form onSubmit={handleCreateRequirement} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Requirement Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={reqTitle}
                      onChange={(e) => setReqTitle(e.target.value)}
                      placeholder="E.g., Sona Masoori Rice (100 kg) or School Bags (50 units)"
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      NGO Selected Category *
                    </label>
                    <select
                      value={effectiveReqCategory}
                      onChange={(e) => setReqCategory(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {myNgoSelectedCategories.map((c) => (
                        <option key={c} value={c}>
                          {c} {c === myNgo.category ? '(Primary NGO Category)' : '(Selected NGO Category)'}
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Categorized under your NGO&apos;s selected categories. Need another category? Use &ldquo;Manage NGO Categories&rdquo;.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Quantity Needed *
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={reqQtyNeeded}
                      onChange={(e) => setReqQtyNeeded(Number(e.target.value))}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Quantity Already Received
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={reqQtyReceived}
                      onChange={(e) => setReqQtyReceived(Number(e.target.value))}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Unit (e.g., kg, bags, books, wheelchairs) *
                    </label>
                    <input
                      type="text"
                      required
                      value={reqUnit}
                      onChange={(e) => setReqUnit(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Needed By Deadline *
                    </label>
                    <input
                      type="text"
                      required
                      value={reqDeadline}
                      onChange={(e) => setReqDeadline(e.target.value)}
                      placeholder="15 Dec 2026"
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Estimated Value (INR)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={reqEstValue}
                      onChange={(e) => setReqEstValue(Number(e.target.value))}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Preferred Donation Type
                    </label>
                    <select
                      value={reqPrefType}
                      onChange={(e) =>
                        setReqPrefType(e.target.value as 'Physical' | 'Financial' | 'Volunteer' | 'Any')
                      }
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="Physical">Physical Donation</option>
                      <option value="Financial">Financial Support</option>
                      <option value="Volunteer">Volunteer Support</option>
                      <option value="Any">Any Mode</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Requirement Description *
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={reqDesc}
                      onChange={(e) => setReqDesc(e.target.value)}
                      placeholder="Specify quality, sizes, or beneficiary details..."
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Drop-off / Additional Instructions
                    </label>
                    <input
                      type="text"
                      value={reqInstructions}
                      onChange={(e) => setReqInstructions(e.target.value)}
                      placeholder="E.g., Drop off between 9 AM and 6 PM at our HSR Sector 3 office"
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowAddReqModal(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg"
                  >
                    Publish Requirement under {effectiveReqCategory}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Requirement Management Section Organized by NGO Selected Categories (#7, #8, #9) */}
        <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
          <div className="p-5 border-b border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Requirements Categorized by Your NGO&apos;s Selected Categories
                </h2>
                <p className="text-xs text-slate-500">
                  Selected Categories for {myNgo.name}:{' '}
                  <strong className="text-emerald-800">{myNgoSelectedCategories.join(' · ')}</strong>. Donors see your requirements grouped under these categories.
                </p>
              </div>
              {myNgo.verificationStatus === 'verified' && (
                <button
                  type="button"
                  onClick={() => {
                    setReqCategory(
                      ngoCategoryFilter !== 'All' ? ngoCategoryFilter : myNgo.category
                    );
                    setShowAddReqModal(true);
                  }}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg"
                >
                  {ngoCategoryFilter === 'All'
                    ? `+ Add ${myNgo.category} Requirement`
                    : `+ Add ${ngoCategoryFilter} Requirement`}
                </button>
              )}
            </div>

            {/* Category Selector Tabs Scoped to NGO's Selected Categories */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {['All', ...myNgoSelectedCategories].map((cat) => {
                const countInCat =
                  cat === 'All'
                    ? myReqs.length
                    : myReqs.filter((r) => r.category.toLowerCase() === cat.toLowerCase()).length;
                const active = ngoCategoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setNgoCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-emerald-800 text-white border-emerald-800 font-semibold'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {cat === 'All'
                      ? `All Selected Categories (${countInCat})`
                      : `${cat}${cat === myNgo.category ? ' · Primary' : ''} (${countInCat})`}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-5 space-y-6">
            {(ngoCategoryFilter === 'All'
              ? myNgoSelectedCategories
              : myNgoSelectedCategories.filter(
                  (c) => c.toLowerCase() === ngoCategoryFilter.toLowerCase()
                )
            ).map((cat) => {
              const catReqs = myReqs.filter(
                (r) => r.category.toLowerCase() === cat.toLowerCase()
              );
              return (
                <div
                  key={cat}
                  className="border border-slate-200 rounded-xl bg-slate-50/50 overflow-hidden"
                >
                  <div className="px-4 py-3 bg-slate-100/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-emerald-900">
                        Category: {cat}
                      </span>
                      {cat === myNgo.category && (
                        <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                          Primary NGO Category
                        </span>
                      )}
                      <span className="text-xs text-slate-500 font-mono">
                        ({catReqs.length} requirement{catReqs.length === 1 ? '' : 's'})
                      </span>
                    </div>
                    {myNgo.verificationStatus === 'verified' && (
                      <button
                        type="button"
                        onClick={() => {
                          setReqCategory(cat);
                          setShowAddReqModal(true);
                        }}
                        className="px-3 py-1 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-md"
                      >
                        + Add {cat} Requirement
                      </button>
                    )}
                  </div>

                  {catReqs.length > 0 ? (
                    <div className="divide-y divide-slate-200 bg-white">
                      {catReqs.map((req) => {
                        const remaining = Math.max(0, req.quantityNeeded - req.quantityReceived);
                        const pct = Math.min(
                          100,
                          Math.round((req.quantityReceived / req.quantityNeeded) * 100)
                        );
                        return (
                          <div
                            key={req.id}
                            className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                          >
                            <div className="space-y-1.5 flex-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-semibold text-emerald-800">
                                  Category: {req.category}
                                </span>
                                <span>·</span>
                                <span className="text-slate-500">Deadline: {req.deadline}</span>
                                <span>·</span>
                                <span className="font-semibold text-slate-900">
                                  Status: {req.status === 'fulfilled' ? '✓ Fulfilled' : 'Active'}
                                </span>
                              </div>
                              <h3 className="text-base font-bold text-slate-900">{req.title}</h3>
                              <p className="text-xs text-slate-600">{req.description}</p>
                              <div className="max-w-md space-y-1 pt-1">
                                <div className="flex justify-between text-xs font-mono tabular-nums">
                                  <span>
                                    Needed: {req.quantityNeeded} {req.unit} · Received:{' '}
                                    {req.quantityReceived} {req.unit}
                                  </span>
                                  <span className="font-semibold text-emerald-800">
                                    {remaining} {req.unit} remaining ({pct}%)
                                  </span>
                                </div>
                                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-emerald-700 rounded-full transition-all"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            </div>

                            {/* Quick Progress Controls */}
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  updateRequirementProgress(
                                    req.id,
                                    Math.min(req.quantityNeeded, req.quantityReceived + 5)
                                  )
                                }
                                disabled={req.status === 'fulfilled'}
                                className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg font-mono"
                              >
                                +5 {req.unit} Received
                              </button>
                              {req.status !== 'fulfilled' ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateRequirementProgress(req.id, req.quantityNeeded, 'fulfilled')
                                  }
                                  className="px-3.5 py-1.5 text-xs font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg"
                                >
                                  Mark Fulfilled
                                </button>
                              ) : (
                                <span className="px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 rounded-lg">
                                  ✓ Completed
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-6 text-center bg-white space-y-2">
                      <p className="text-xs text-slate-600">
                        No requirements published under your selected category <strong>{cat}</strong> yet.
                      </p>
                      {myNgo.verificationStatus === 'verified' && (
                        <button
                          type="button"
                          onClick={() => {
                            setReqCategory(cat);
                            setShowAddReqModal(true);
                          }}
                          className="px-3.5 py-1.5 text-xs font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg"
                        >
                          + List {cat} Requirement
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Incoming Donor Activity & Status Pipeline (#17) */}
        <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="text-lg font-bold text-slate-900">
              Incoming Donor Pledges & Fulfillment Pipeline
            </h2>
            <p className="text-xs text-slate-500">
              Advance donation statuses as items are accepted, scheduled, received, and completed.
            </p>
          </div>

          <div className="divide-y divide-slate-200">
            {myDonations.map((don) => (
              <div
                key={don.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="text-xs text-slate-500 font-mono">
                    <strong>{don.donationCode}</strong> · Donor: <strong>{don.donorName}</strong> ·{' '}
                    {don.logisticsType} ({don.scheduledDate})
                  </div>
                  <p className="text-sm font-bold text-slate-900">
                    {don.quantity} {don.unit} — {don.requirementTitle}
                  </p>
                  <p className="text-xs text-slate-600">{don.message}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={don.status}
                    onChange={(e) =>
                      updateDonationStatus(don.id, e.target.value as DonationStatus)
                    }
                    className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-slate-900"
                  >
                    {DONATION_STATUS_ORDER.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* NGO Impact Analytics & Post Field Update Split (#19 & #20) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* NGO Impact Analytics Chart Card (#19) */}
          <div className="lg:col-span-7 border border-slate-200 rounded-xl bg-white p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  NGO Impact Analytics & Local Donor Distribution
                </h2>
                <p className="text-xs text-slate-500">
                  Monthly donation trends and top contributing Bengaluru localities.
                </p>
              </div>
              <TrendingUp className="w-5 h-5 text-emerald-800" />
            </div>

            {/* Monthly Donation Trend Bar Visualization */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-800">
                Monthly Resource Units Received (Jun – Nov 2026)
              </p>
              <div className="grid grid-cols-6 gap-3 items-end h-32 pt-4 px-2 bg-slate-50 rounded-lg border border-slate-200/80">
                {[
                  { month: 'Jun', units: 65, height: '42%' },
                  { month: 'Jul', units: 88, height: '55%' },
                  { month: 'Aug', units: 110, height: '68%' },
                  { month: 'Sep', units: 95, height: '60%' },
                  { month: 'Oct', units: 140, height: '85%' },
                  { month: 'Nov', units: 168, height: '100%' },
                ].map((bar) => (
                  <div key={bar.month} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="text-[10px] font-mono text-slate-600">{bar.units}</span>
                    <div
                      className="w-full bg-emerald-700 rounded-t-md transition-all"
                      style={{ height: bar.height }}
                    />
                    <span className="text-[11px] font-medium text-slate-600">{bar.month}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Local Donor Distribution & Most Requested Items */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-800">
                  Top Donor Localities
                </p>
                {[
                  { loc: myNgo.locality, pct: '46%' },
                  { loc: 'Koramangala', pct: '24%' },
                  { loc: 'Whitefield', pct: '18%' },
                  { loc: 'Jayanagar & BTM', pct: '12%' },
                ].map((row) => (
                  <div key={row.loc} className="flex items-center justify-between text-xs">
                    <span className="text-slate-600">{row.loc}</span>
                    <span className="font-mono font-semibold text-slate-900">{row.pct}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-800">
                  Most Requested Item Categories
                </p>
                {[
                  { item: 'Textbooks & School Bags', share: '38%' },
                  { item: 'Winter Blankets & Sweaters', share: '31%' },
                  { item: 'Raw Rice & Pulses', share: '21%' },
                  { item: 'First-Aid & Mobility Aids', share: '10%' },
                ].map((row) => (
                  <div key={row.item} className="flex items-center justify-between text-xs">
                    <span className="text-slate-600">{row.item}</span>
                    <span className="font-mono font-semibold text-emerald-800">{row.share}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Post NGO Field Update (#20) */}
          <div className="lg:col-span-5 border border-slate-200 rounded-xl bg-white p-6 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Post Field Impact Update</h2>
              <p className="text-xs text-slate-500">
                Share photos and gratitude updates so donors can see the real-world impact of their contribution.
              </p>
            </div>

            <form onSubmit={handlePostUpdate} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Update Headline *
                </label>
                <input
                  type="text"
                  required
                  value={updTitle}
                  onChange={(e) => setUpdTitle(e.target.value)}
                  placeholder="E.g., Thanks to our donors, we received 100 school books this week"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Impact Story & Beneficiary Outcome *
                </label>
                <textarea
                  rows={3}
                  required
                  value={updDesc}
                  onChange={(e) => setUpdDesc(e.target.value)}
                  placeholder="Describe how the donated items were distributed in your locality..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Select Field Photo
                </label>
                <select
                  value={updImage}
                  onChange={(e) => setUpdImage(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value={BENGALURU_IMAGES.education}>Classroom Book & Bag Distribution Photo</option>
                  <option value={BENGALURU_IMAGES.food}>Community Grain & Nutrition Packing Photo</option>
                  <option value={BENGALURU_IMAGES.healthcare}>Senior Mobility & Blanket Camp Photo</option>
                  <option value={BENGALURU_IMAGES.hero}>Courtyard Volunteer Drive Photo</option>
                </select>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors flex items-center justify-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Publish Impact Update to NGO Profile</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // ROLE 3: ADMIN PANEL (#23 & #24)
  // ============================================================================
  const verifiedNgos = ngos.filter((n) => n.verificationStatus === 'verified');
  const pendingNgos = ngos.filter((n) => n.verificationStatus === 'pending');
  const rejectedNgos = ngos.filter((n) => n.verificationStatus === 'rejected');
  const activeReqsAll = requirements.filter((r) => r.status === 'active');
  const fulfilledReqsAll = requirements.filter((r) => r.status === 'fulfilled');

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Admin Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-semibold text-emerald-800">
            Platform Governance & NGO Verification Authority
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5">
            Seva Connect — Bengaluru Admin Panel
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Review NGO verification documents, approve/reject registrations, monitor donations, and manage Bengaluru localities.
          </p>
        </div>
      </div>

      {/* 7 Admin Dashboard Statistics Cards (#23) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        <div className="p-3.5 rounded-xl border border-slate-200 bg-white">
          <span className="text-[11px] text-slate-500">Total NGOs</span>
          <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
            {ngos.length}
          </p>
        </div>
        <div className="p-3.5 rounded-xl border border-slate-200 bg-white">
          <span className="text-[11px] text-slate-500">Verified NGOs</span>
          <p className="text-xl font-bold text-emerald-800 font-mono tabular-nums mt-0.5">
            {verifiedNgos.length}
          </p>
        </div>
        <div className="p-3.5 rounded-xl border border-slate-200 bg-white">
          <span className="text-[11px] text-slate-500">Pending NGOs</span>
          <p className="text-xl font-bold text-amber-700 font-mono tabular-nums mt-0.5">
            {pendingNgos.length}
          </p>
        </div>
        <div className="p-3.5 rounded-xl border border-slate-200 bg-white">
          <span className="text-[11px] text-slate-500">Total Donors</span>
          <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
            {registeredDonorsCount}
          </p>
        </div>
        <div className="p-3.5 rounded-xl border border-slate-200 bg-white">
          <span className="text-[11px] text-slate-500">Active Needs</span>
          <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
            {activeReqsAll.length}
          </p>
        </div>
        <div className="p-3.5 rounded-xl border border-slate-200 bg-white">
          <span className="text-[11px] text-slate-500">Donations</span>
          <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
            {donations.length}
          </p>
        </div>
        <div className="p-3.5 rounded-xl border border-slate-200 bg-white col-span-2 sm:col-span-1">
          <span className="text-[11px] text-slate-500">Fulfilled</span>
          <p className="text-xl font-bold text-emerald-800 font-mono tabular-nums mt-0.5">
            {fulfilledReqsAll.length}
          </p>
        </div>
      </div>

      {/* Admin Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto">
        {[
          { id: 'verification', label: `NGO Verification Queue (${pendingNgos.length} Pending)` },
          { id: 'requirements', label: `Monitor Requirements (${requirements.length})` },
          { id: 'donations', label: `Monitor Donations (${donations.length})` },
          { id: 'localities', label: `Bengaluru Localities (${BENGALURU_LOCALITIES.length}) & Categories` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setAdminTab(t.id as typeof adminTab)}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              adminTab === t.id
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {adminTab === 'verification' && (
        <div className="space-y-5">
          {!isFirebaseAdmin && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 text-xs text-amber-950">
                <p className="font-bold">Connect Admin Google Account to Sync Registered NGOs</p>
                <p className="text-amber-900">
                  You are signed in locally. Sign in with your verified Admin Google account to view pending NGOs submitted on other devices and save approvals to the live database.
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  setAdminActionError('');
                  try {
                    await loginWithGoogle('admin', selectedLocality);
                  } catch (err) {
                    setAdminActionError(
                      err instanceof Error ? err.message : 'Google Sign-In failed.'
                    );
                  }
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shrink-0"
              >
                Sign in with Google (Admin Sync)
              </button>
            </div>
          )}

          {adminActionError && (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 font-medium">
              {adminActionError}
            </div>
          )}
          {/* Newly Approved NGO Credentials Banner (Shown only right when Admin approves an NGO) */}
          {lastIssuedCredentials && (
            <div className="p-5 rounded-xl bg-emerald-50 border-2 border-emerald-600 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-emerald-900 uppercase tracking-wide">
                  ✓ NGO Approved · Unique NGO Login Credentials Generated
                </p>
                <h3 className="text-base font-bold text-slate-900">
                  {lastIssuedCredentials.ngoName} ({lastIssuedCredentials.locality})
                </h3>
                <p className="text-xs text-slate-700">
                  Share these generated credentials with the NGO so they can log in via the NGO Login portal and list requirements by category:
                </p>
                <div className="flex flex-wrap items-center gap-4 text-xs font-mono pt-1">
                  <span className="px-3 py-1.5 rounded bg-white border border-emerald-300 text-slate-900">
                    Unique Username: <strong className="text-emerald-900">{lastIssuedCredentials.ngoUsername}</strong>
                  </span>
                  <span className="px-3 py-1.5 rounded bg-white border border-emerald-300 text-slate-900">
                    Unique Password: <strong className="text-emerald-900">{lastIssuedCredentials.ngoPassword}</strong>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={clearLastIssuedCredentials}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">
                NGO Registration Verification Queue ({pendingNgos.length} Pending)
              </h2>
              <p className="text-xs text-slate-500">
                Approve pending NGO registrations to grant verification and generate their unique NGO Username and Password.
              </p>
            </div>

            {pendingNgos.length > 0 ? (
              <div className="divide-y divide-slate-200">
                {pendingNgos.map((ngo) => (
                  <div
                    key={ngo.id}
                    className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-amber-50/30"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-amber-800 inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> Pending Admin Approval
                        </span>
                        <span>·</span>
                        <span className="font-semibold text-slate-700">{ngo.locality}</span>
                        <span>·</span>
                        <span className="text-slate-500">{ngo.category}</span>
                        <span>·</span>
                        <span className="font-mono text-slate-500">Reg: {ngo.registrationNumber}</span>
                        {ngo.govRegistrationId && (
                          <>
                            <span>·</span>
                            <span className="font-mono text-slate-500">
                              Darpan/80G: {ngo.govRegistrationId}
                            </span>
                          </>
                        )}
                      </div>

                      <h3 className="text-base font-bold text-slate-900">{ngo.name}</h3>
                      <p className="text-xs text-slate-600">
                        Authorized Rep: <strong>{ngo.authorizedPersonName}</strong> ({ngo.contactPhone} ·{' '}
                        {ngo.contactEmail}) · Address: {ngo.address}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={adminActionBusyId === ngo.id}
                        onClick={async () => {
                          setAdminActionError('');
                          setAdminActionBusyId(ngo.id);
                          try {
                            await verifyNgoAsAdmin(ngo.id, 'verified');
                          } catch (err) {
                            setAdminActionError(
                              err instanceof Error ? err.message : 'Failed to approve NGO.'
                            );
                          } finally {
                            setAdminActionBusyId(null);
                          }
                        }}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {adminActionBusyId === ngo.id
                            ? 'Approving...'
                            : 'Approve & Generate Username/Password'}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={adminActionBusyId === ngo.id}
                        onClick={async () => {
                          setAdminActionError('');
                          setAdminActionBusyId(ngo.id);
                          try {
                            await verifyNgoAsAdmin(ngo.id, 'rejected');
                          } catch (err) {
                            setAdminActionError(
                              err instanceof Error ? err.message : 'Failed to reject NGO.'
                            );
                          } finally {
                            setAdminActionBusyId(null);
                          }
                        }}
                        className="px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 disabled:opacity-60 border border-red-200 rounded-lg inline-flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-10 text-center space-y-2">
                <p className="text-sm font-bold text-slate-900">
                  No Pending NGO Applications in the Verification Queue
                </p>
                <p className="text-xs text-slate-500">
                  When an NGO registers via “Register Your NGO”, their application will appear here for Admin verification and credential generation.
                </p>
              </div>
            )}
          </div>

          {/* Verified NGOs Directory & Issued Credentials */}
          <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">
                Approved & Verified NGOs ({verifiedNgos.length})
              </h2>
              <p className="text-xs text-slate-500">
                Visible to all donors on the public directory, map, and landing page.
              </p>
            </div>
            {verifiedNgos.length > 0 ? (
              <div className="divide-y divide-slate-200">
                {verifiedNgos.map((ngo) => (
                  <div
                    key={ngo.id}
                    className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-emerald-800 inline-flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" /> Verified
                        </span>
                        <span>·</span>
                        <span className="font-semibold text-slate-700">{ngo.locality}</span>
                        <span>·</span>
                        <span className="text-slate-500">
                          {[ngo.category, ...(ngo.secondaryCategories || [])].join(', ')}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900">{ngo.name}</h3>
                      <p className="text-xs text-slate-600">
                        {ngo.contactEmail} · {ngo.contactPhone} · Reg: {ngo.registrationNumber}
                      </p>
                      {(ngo.ngoUsername || ngo.ngoPassword) && (
                        <div className="flex flex-wrap gap-3 text-[11px] font-mono pt-1 text-emerald-900">
                          {ngo.ngoUsername && (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200">
                              Username: <strong>{ngo.ngoUsername}</strong>
                            </span>
                          )}
                          {ngo.ngoPassword && (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200">
                              Password: <strong>{ngo.ngoPassword}</strong>
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectNgo(ngo)}
                      className="px-3.5 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg shrink-0"
                    >
                      View Public Profile
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-slate-500">
                No verified NGOs yet. Approve a pending NGO above to make it visible across the website.
              </div>
            )}
          </div>

          {rejectedNgos.length > 0 && (
            <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
              <div className="p-4 border-b border-slate-200">
                <h2 className="text-sm font-bold text-slate-900">
                  Rejected NGO Applications ({rejectedNgos.length})
                </h2>
              </div>
              <div className="divide-y divide-slate-200">
                {rejectedNgos.map((ngo) => (
                  <div
                    key={ngo.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <strong className="text-slate-900">{ngo.name}</strong>
                      <span className="text-slate-500"> · {ngo.locality} · {ngo.registrationNumber}</span>
                    </div>
                    <button
                      type="button"
                      disabled={adminActionBusyId === ngo.id}
                      onClick={() => void verifyNgoAsAdmin(ngo.id, 'verified')}
                      className="px-3 py-1.5 font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg"
                    >
                      Approve Now
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {adminTab === 'requirements' && (
        <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="text-lg font-bold text-slate-900">
              Platform Requirement Moderation ({requirements.length})
            </h2>
            <p className="text-xs text-slate-500">
              Audit active and fulfilled requirements or remove inappropriate listings.
            </p>
          </div>
          <div className="divide-y divide-slate-200">
            {requirements.map((req) => (
              <div
                key={req.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs text-slate-500">
                    <strong>{req.ngoName}</strong> · {req.locality} ·{' '}
                    <span className="font-semibold text-emerald-800">Category: {req.category}</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 mt-0.5">{req.title}</h3>
                  <p className="text-xs text-slate-500 font-mono">
                    Progress: {req.quantityReceived} / {req.quantityNeeded} {req.unit} ({req.status})
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => deleteRequirementAsAdmin(req.id)}
                  className="px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 border border-red-200 rounded-lg inline-flex items-center gap-1 self-start sm:self-center shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove Content</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {adminTab === 'donations' && (
        <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="text-lg font-bold text-slate-900">
              Live Donation & Fulfillment Ledger
            </h2>
          </div>
          <div className="divide-y divide-slate-200">
            {donations.map((don) => (
              <div
                key={don.id}
                className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-mono text-slate-500">
                    <strong>{don.donationCode}</strong> · {don.scheduledDate} · {don.locality}
                  </div>
                  <div className="text-sm font-bold text-slate-900">
                    {don.donorName} → {don.ngoName}
                  </div>
                  <div className="text-slate-600">
                    {don.quantity} {don.unit} of {don.requirementTitle} ({don.logisticsType})
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-emerald-800">{don.status}</span>
                  <button
                    type="button"
                    onClick={() => onOpenReceipt(don)}
                    className="px-3 py-1.5 font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                  >
                    Receipt
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {adminTab === 'localities' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 border border-slate-200 rounded-xl bg-white p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              Active Bengaluru Localities ({BENGALURU_LOCALITIES.length} Wards Covered)
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              {BENGALURU_LOCALITIES.map((loc) => (
                <div key={loc.name} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50">
                  <div className="font-semibold text-slate-900">{loc.name}</div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    {loc.zone} · PIN {loc.pincode}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 border border-slate-200 rounded-xl bg-white p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              Supported Impact Categories ({NGO_CATEGORIES.length})
            </h2>
            <div className="space-y-2 text-xs">
              {NGO_CATEGORIES.map((cat) => {
                const count = requirements.filter((r) => r.category === cat).length;
                return (
                  <div
                    key={cat}
                    className="p-2.5 rounded-lg border border-slate-200 flex items-center justify-between"
                  >
                    <span className="font-medium text-slate-800">{cat}</span>
                    <span className="font-mono text-slate-500">{count} requirements</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
