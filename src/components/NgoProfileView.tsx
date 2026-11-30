import React, { useState } from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  Clock,
  MapPin,
  Phone,
  Mail,
  Globe,
  Bookmark,
  BookmarkCheck,
  Users,
  Calendar,
  CheckCircle2,
  Send,
} from 'lucide-react';
import { NgoProfile, Requirement } from '../types';
import { usePlatform } from '../context/PlatformContext';
import { RequirementCard } from './RequirementCard';
import { getLocalityDistanceKm, BENGALURU_IMAGES } from '../data/bengaluruData';

interface NgoProfileViewProps {
  ngo: NgoProfile;
  onBack: () => void;
  onDonateToRequirement: (req: Requirement, ngo: NgoProfile) => void;
  onViewOnMap: (ngo: NgoProfile) => void;
}

export const NgoProfileView: React.FC<NgoProfileViewProps> = ({
  ngo,
  onBack,
  onDonateToRequirement,
  onViewOnMap,
}) => {
  const {
    requirements,
    updates,
    donations,
    selectedLocality,
    favoriteNgoIds,
    toggleFavoriteNgo,
  } = usePlatform();

  const [showContactForm, setShowContactForm] = useState(false);
  const [contactMessage, setContactMessage] = useState('');
  const [contactSent, setContactSent] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [selectedCategoryTab, setSelectedCategoryTab] = useState<string>('All');

  const isSaved = favoriteNgoIds.includes(ngo.id);
  const ngoRequirements = requirements.filter((r) => r.ngoId === ngo.id);
  const activeReqs = ngoRequirements.filter((r) => r.status === 'active');
  const completedReqs = ngoRequirements.filter((r) => r.status === 'fulfilled');
  const ngoUpdates = updates.filter((u) => u.ngoId === ngo.id);
  const ngoDonations = donations.filter((d) => d.ngoId === ngo.id);
  const distanceKm = getLocalityDistanceKm(selectedLocality, ngo.locality);

  const ngoSelectedCategories = Array.from(
    new Set([
      ngo.category,
      ...(ngo.secondaryCategories || []),
      ...activeReqs.map((r) => r.category),
    ])
  ).filter(Boolean);

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setContactSent(true);
    setTimeout(() => {
      setShowContactForm(false);
      setContactSent(false);
      setContactMessage('');
    }, 1800);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Top Back Navigation */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Bengaluru NGOs & Requirements</span>
        </button>

        <div className="text-xs text-slate-500 font-mono tabular-nums">
          Reg ID: {ngo.registrationNumber} · Founded {ngo.foundedYear}
        </div>
      </div>

      {/* NGO Hero Header Card */}
      <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Media Column */}
          <div className="lg:col-span-5 relative min-h-[240px] bg-emerald-950">
            {!imgError ? (
              <img
                src={ngo.coverImageUrl || ngo.logoUrl || BENGALURU_IMAGES.hero}
                alt={ngo.name}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-emerald-100 bg-gradient-to-br from-emerald-900 to-slate-900">
                <ShieldCheck className="w-10 h-10 mb-2 opacity-80" />
                <span className="text-sm font-semibold text-center">{ngo.name}</span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent flex flex-col justify-end p-5 text-white">
              <p className="text-xs text-emerald-200 font-medium">
                {ngo.locality} · {ngo.zone} Bengaluru · {distanceKm} km from {selectedLocality}
              </p>
              <p className="text-sm font-semibold mt-0.5">{ngo.address}</p>
            </div>
          </div>

          {/* Details Column */}
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              {/* Verification Level & Category Metadata */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {ngo.verificationStatus === 'verified' ? (
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-800">
                    <ShieldCheck className="w-4 h-4" />
                    ✓ Verified NGO
                  </span>
                ) : ngo.verificationStatus === 'pending' ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                    <Clock className="w-4 h-4" />
                    Verification Pending (Under Admin Review)
                  </span>
                ) : (
                  <span className="font-semibold text-red-700">Verification Rejected</span>
                )}
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="font-medium text-slate-700">{ngo.category}</span>
                {ngo.secondaryCategories && ngo.secondaryCategories.length > 0 && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-slate-500">{ngo.secondaryCategories.join(', ')}</span>
                  </>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{ngo.name}</h1>
              <p className="text-sm text-slate-600 leading-relaxed">{ngo.description}</p>

              {/* Mission & Vision */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
                  <p className="text-xs font-semibold text-slate-900 mb-1">Our Mission</p>
                  <p className="text-xs text-slate-600 leading-relaxed">{ngo.mission}</p>
                </div>
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
                  <p className="text-xs font-semibold text-slate-900 mb-1">Areas Served & Hours</p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    <strong>Localities:</strong> {ngo.areasServed.join(', ')}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    <strong>Hours:</strong> {ngo.workingHours}
                  </p>
                </div>
              </div>
            </div>

            {/* Action Buttons Row */}
            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                {activeReqs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onDonateToRequirement(activeReqs[0], ngo)}
                    className="px-5 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Donate to Requirement
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowContactForm((v) => !v)}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  Contact NGO
                </button>
                <button
                  type="button"
                  onClick={() => toggleFavoriteNgo(ngo.id)}
                  className={`px-3.5 py-2.5 text-xs font-semibold rounded-lg border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                    isSaved
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                      : 'border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {isSaved ? (
                    <>
                      <BookmarkCheck className="w-3.5 h-3.5 text-emerald-800" />
                      <span>Saved NGO</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>Save NGO</span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => onViewOnMap(ngo)}
                className="px-3.5 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>View on Map</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Contact NGO Drawer */}
      {showContactForm && (
        <div className="border border-slate-200 rounded-xl bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Contact {ngo.name} ({ngo.locality})
              </h3>
              <p className="text-xs text-slate-500">
                Coordinator: {ngo.authorizedPersonName} · Direct response within 4 working hours
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 font-mono">
              <span className="inline-flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-emerald-800" />
                {ngo.contactPhone}
              </span>
              <span className="inline-flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-emerald-800" />
                {ngo.contactEmail}
              </span>
              <span className="inline-flex items-center gap-1">
                <Globe className="w-3.5 h-3.5 text-emerald-800" />
                {ngo.pincode}
              </span>
            </div>
          </div>

          {contactSent ? (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              <span>
                Message sent to {ngo.authorizedPersonName} at {ngo.name}. They will reach out to you shortly.
              </span>
            </div>
          ) : (
            <form onSubmit={handleContactSubmit} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                required
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                placeholder={`Write a message to ${ngo.authorizedPersonName} regarding drop-off timings, volunteer visits, or bulk items...`}
                className="flex-1 px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
              />
              <button
                type="submit"
                className="px-5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Message</span>
              </button>
            </form>
          )}
        </div>
      )}

      {/* Impact Statistics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 bg-white">
          <span className="text-xs text-slate-500">Beneficiaries Helped</span>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {ngo.beneficiariesCount.toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-500">Across {ngo.areasServed.length} localities</span>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 bg-white">
          <span className="text-xs text-slate-500">Active Requirements</span>
          <p className="text-2xl font-bold text-emerald-800 font-mono tabular-nums mt-1">
            {activeReqs.length}
          </p>
          <span className="text-[11px] text-slate-500">Open for local contributions</span>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 bg-white">
          <span className="text-xs text-slate-500">Completed Needs</span>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {completedReqs.length}
          </p>
          <span className="text-[11px] text-slate-500">100% transparent fulfillment</span>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 bg-white">
          <span className="text-xs text-slate-500">Recorded Donations</span>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {ngoDonations.length}
          </p>
          <span className="text-[11px] text-slate-500">Verified local contributors</span>
        </div>
      </div>

      {/* Current Requirements Section Grouped by NGO Selected Categories */}
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-emerald-800">
              Categorized by NGO Selected Categories: {ngoSelectedCategories.join(' · ')}
            </p>
            <h2 className="text-xl font-bold text-slate-900 mt-0.5">
              Requirements by Selected Categories ({activeReqs.length})
            </h2>
            <p className="text-xs text-slate-500">
              Requirements published by {ngo.name}, organized under the categories selected by this NGO.
            </p>
          </div>
        </div>

        {/* Category Filter Tabs for this NGO's Selected Categories */}
        <div className="flex flex-wrap items-center gap-1.5">
          {['All', ...ngoSelectedCategories].map((cat) => {
            const count =
              cat === 'All'
                ? activeReqs.length
                : activeReqs.filter((r) => r.category.toLowerCase() === cat.toLowerCase()).length;
            const isActive = selectedCategoryTab === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategoryTab(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  isActive
                    ? 'bg-emerald-800 text-white border-emerald-800 font-semibold'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {cat === 'All'
                  ? `All Selected Categories (${count})`
                  : `${cat}${cat === ngo.category ? ' · Primary' : ''} (${count})`}
              </button>
            );
          })}
        </div>

        {activeReqs.length > 0 ? (
          <div className="space-y-6">
            {(selectedCategoryTab === 'All'
              ? ngoSelectedCategories
              : ngoSelectedCategories.filter(
                  (c) => c.toLowerCase() === selectedCategoryTab.toLowerCase()
                )
            ).map((cat) => {
              const catReqs = activeReqs.filter(
                (r) => r.category.toLowerCase() === cat.toLowerCase()
              );
              return (
                <div
                  key={cat}
                  className="border border-slate-200 rounded-xl bg-white p-5 space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-emerald-800 uppercase tracking-wide">
                        Category: {cat}
                      </span>
                      {cat === ngo.category && (
                        <span className="text-[11px] font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                          Primary NGO Category
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-mono text-slate-500">
                      {catReqs.length} requirement{catReqs.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  {catReqs.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {catReqs.map((req) => (
                        <RequirementCard
                          key={req.id}
                          requirement={req}
                          ngo={ngo}
                          selectedLocality={selectedLocality}
                          onDonate={(r) => onDonateToRequirement(r, ngo)}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      No active requirements listed under {cat} right now.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-8 rounded-xl border border-slate-200 bg-white text-center">
            <p className="text-sm font-semibold text-slate-800">
              No active requirements published under [{ngoSelectedCategories.join(', ')}] right now.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Save this NGO to receive an immediate alert when they publish a new requirement in their selected categories.
            </p>
          </div>
        )}
      </div>

      {/* Completed Requirements & Recent Updates Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Field Updates */}
        <div className="lg:col-span-7 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Recent Field Updates & Impact Photos</h2>
            <p className="text-xs text-slate-500">
              Real-world updates posted by {ngo.name} showing how donations are utilized.
            </p>
          </div>

          {ngoUpdates.length > 0 ? (
            <div className="space-y-4">
              {ngoUpdates.map((upd) => (
                <div
                  key={upd.id}
                  className="border border-slate-200 rounded-xl bg-white p-4 flex flex-col sm:flex-row gap-4"
                >
                  <img
                    src={upd.imageUrl || BENGALURU_IMAGES.education}
                    alt={upd.title}
                    referrerPolicy="no-referrer"
                    className="w-full sm:w-40 h-32 object-cover rounded-lg shrink-0 bg-slate-100"
                  />
                  <div className="space-y-1.5">
                    <div className="text-xs text-slate-500">
                      <span>{upd.dateLabel}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{upd.locality}</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{upd.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{upd.description}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 rounded-xl border border-slate-200 bg-white text-xs text-slate-500">
              No field updates posted yet for this quarter.
            </div>
          )}
        </div>

        {/* Completed Requirements */}
        <div className="lg:col-span-5 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Completed Requirements</h2>
            <p className="text-xs text-slate-500">
              Past needs fulfilled by Bengaluru community donors.
            </p>
          </div>

          {completedReqs.length > 0 ? (
            <div className="space-y-3">
              {completedReqs.map((req) => (
                <div
                  key={req.id}
                  className="p-4 rounded-xl border border-slate-200 bg-white space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-emerald-800">✓ 100% Fulfilled</span>
                    <span className="font-mono text-slate-500">
                      {req.quantityReceived} / {req.quantityNeeded} {req.unit}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{req.title}</h3>
                  <p className="text-xs text-slate-600">{req.description}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 rounded-xl border border-slate-200 bg-white text-xs text-slate-500">
              Completed requirements will appear here once current drives reach 100%.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
