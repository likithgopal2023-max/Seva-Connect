import React, { useState, useMemo } from 'react';
import {
  Search,
  MapPin,
  ShieldCheck,
  Clock,
  ArrowUpRight,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { NgoProfile, Requirement } from '../types';
import {
  BENGALURU_LOCALITIES,
  NGO_CATEGORIES,
  getLocalityDistanceKm,
} from '../data/bengaluruData';
import { RequirementCard } from './RequirementCard';

interface ExploreViewProps {
  initialQuery?: string;
  onSelectNgo: (ngo: NgoProfile) => void;
  onDonateToRequirement: (req: Requirement, ngo: NgoProfile) => void;
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  initialQuery = '',
  onSelectNgo,
  onDonateToRequirement,
}) => {
  const {
    verifiedNgos: ngos,
    verifiedRequirements: requirements,
    selectedLocality,
    setSelectedLocality,
  } = usePlatform();

  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [viewMode, setViewMode] = useState<'requirements' | 'ngos'>('requirements');
  const [filterLocality, setFilterLocality] = useState<string>('All');
  const [filterCategory, setFilterCategory] = useState<string>('All');
  const [onlyVerified, setOnlyVerified] = useState<boolean>(true);
  const [maxDistanceKm, setMaxDistanceKm] = useState<number>(50);
  const [sortBy, setSortBy] = useState<'distance' | 'recent'>('distance');

  const ngoMap = useMemo(() => new Map(ngos.map((n) => [n.id, n])), [ngos]);

  // All categories selected by verified NGOs (plus categories of active requirements)
  const ngoSelectedCategories = useMemo(() => {
    const activeReqs = requirements.filter((r) => r.status === 'active');
    return Array.from(
      new Set([
        ...ngos.flatMap((n) => [n.category, ...(n.secondaryCategories || [])]),
        ...activeReqs.map((r) => r.category),
      ])
    ).filter(Boolean);
  }, [ngos, requirements]);

  // Need-First Requirement Matching (#40): e.g. "I want to donate books"
  const needMatchKeyword = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return null;
    const matchMap: { keyword: string; label: string; term: string }[] = [
      { keyword: 'book', label: 'Books', term: 'book' },
      { keyword: 'rice', label: 'Rice & Food Grains', term: 'rice' },
      { keyword: 'food', label: 'Food & Rations', term: 'food' },
      { keyword: 'blanket', label: 'Winter Blankets', term: 'blanket' },
      { keyword: 'cloth', label: 'Clothing & Sweaters', term: 'cloth' },
      { keyword: 'bag', label: 'School Bags', term: 'bag' },
      { keyword: 'wheelchair', label: 'Wheelchairs & Mobility Aids', term: 'wheelchair' },
      { keyword: 'laptop', label: 'Laptops & Computers', term: 'laptop' },
      { keyword: 'volunteer', label: 'Volunteer Opportunities', term: 'volunteer' },
    ];
    return matchMap.find((m) => q.includes(m.keyword)) || null;
  }, [searchQuery]);

  const needFirstMatches = useMemo(() => {
    if (!needMatchKeyword) return [];
    return requirements
      .filter((r) => {
        if (r.status !== 'active') return false;
        const text = `${r.title} ${r.category} ${r.description} ${r.unit}`.toLowerCase();
        return text.includes(needMatchKeyword.term);
      })
      .map((req) => ({
        req,
        ngo: ngoMap.get(req.ngoId),
        dist: getLocalityDistanceKm(selectedLocality, req.locality),
      }))
      .sort((a, b) => a.dist - b.dist);
  }, [needMatchKeyword, requirements, ngoMap, selectedLocality]);

  const filteredRequirements = useMemo(() => {
    return requirements
      .filter((req) => {
        if (req.status !== 'active') return false;
        const ngo = ngoMap.get(req.ngoId);
        if (onlyVerified && ngo?.verificationStatus !== 'verified') return false;
        if (filterLocality !== 'All' && req.locality !== filterLocality) return false;
        if (
          filterCategory !== 'All' &&
          req.category.toLowerCase() !== filterCategory.toLowerCase()
        ) {
          return false;
        }

        const dist = getLocalityDistanceKm(selectedLocality, req.locality);
        if (dist > maxDistanceKm) return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const haystack = `${req.title} ${req.ngoName} ${req.locality} ${req.category} ${req.description} ${req.unit}`.toLowerCase();
          // Also handle natural phrases like "I want to donate books"
          if (needMatchKeyword) {
            return haystack.includes(needMatchKeyword.term);
          }
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'distance') {
          return (
            getLocalityDistanceKm(selectedLocality, a.locality) -
            getLocalityDistanceKm(selectedLocality, b.locality)
          );
        }
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [
    requirements,
    ngoMap,
    onlyVerified,
    filterLocality,
    filterCategory,
    selectedLocality,
    maxDistanceKm,
    searchQuery,
    needMatchKeyword,
    sortBy,
  ]);

  const filteredNgos = useMemo(() => {
    return ngos
      .filter((ngo) => {
        if (onlyVerified && ngo.verificationStatus !== 'verified') return false;
        if (filterLocality !== 'All' && ngo.locality !== filterLocality) return false;
        if (
          filterCategory !== 'All' &&
          ngo.category.toLowerCase() !== filterCategory.toLowerCase() &&
          !ngo.secondaryCategories?.some((c) => c.toLowerCase() === filterCategory.toLowerCase())
        ) {
          return false;
        }
        const dist = getLocalityDistanceKm(selectedLocality, ngo.locality);
        if (dist > maxDistanceKm) return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const ngoReqsText = requirements
            .filter((r) => r.ngoId === ngo.id)
            .map((r) => `${r.title} ${r.category}`)
            .join(' ');
          const haystack = `${ngo.name} ${ngo.locality} ${ngo.category} ${ngo.description} ${ngoReqsText}`.toLowerCase();
          if (needMatchKeyword) {
            return haystack.includes(needMatchKeyword.term);
          }
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          getLocalityDistanceKm(selectedLocality, a.locality) -
          getLocalityDistanceKm(selectedLocality, b.locality)
      );
  }, [
    ngos,
    onlyVerified,
    filterLocality,
    filterCategory,
    selectedLocality,
    maxDistanceKm,
    searchQuery,
    requirements,
    needMatchKeyword,
  ]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-emerald-800">
            Bengaluru Hyperlocal Discovery · Centered on {selectedLocality}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5">
            Explore Verified NGOs & Local Resource Needs
          </h1>
        </div>

        {/* Segmented Switcher */}
        <div className="flex items-center gap-1 p-1 bg-slate-200/80 rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('requirements')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'requirements'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Resource Requirements ({filteredRequirements.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('ngos')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'ngos'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            NGO Directory ({filteredNgos.length})
          </button>
        </div>
      </div>

      {/* Search & Need-First Matching Input (#21 & #40) */}
      <div className="border border-slate-200 rounded-xl bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder='Try "I want to donate books", "Rice in Koramangala", "Wheelchairs", or an NGO name...'
              className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">
              Near Me:
            </span>
            <select
              value={selectedLocality}
              onChange={(e) => setSelectedLocality(e.target.value)}
              className="px-3 py-2.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-slate-900"
            >
              {BENGALURU_LOCALITIES.map((loc) => (
                <option key={loc.name} value={loc.name}>
                  {loc.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Quick Need-First Prompts */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 font-medium">Quick Need Prompts:</span>
          {[
            'I want to donate books',
            'I want to donate rice',
            'I want to donate blankets',
            'I want to donate wheelchairs',
            'I want to volunteer',
          ].map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => setSearchQuery(prompt)}
              className={`px-2.5 py-1 rounded-md border transition-colors ${
                searchQuery.toLowerCase() === prompt.toLowerCase()
                  ? 'border-emerald-800 bg-emerald-50 text-emerald-950 font-semibold'
                  : 'border-slate-200 text-slate-600 hover:border-slate-300'
              }`}
            >
              “{prompt}”
            </button>
          ))}
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-slate-500 hover:text-slate-900 underline ml-1"
            >
              Clear
            </button>
          )}
        </div>

        {/* Need-First Match Result Box (#40) */}
        {needMatchKeyword && needFirstMatches.length > 0 && (
          <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-emerald-950">
                {needMatchKeyword.label} needed near you ({selectedLocality})
              </p>
              <span className="text-[11px] text-emerald-800 font-mono">
                {needFirstMatches.length} direct requirement matches
              </span>
            </div>
            <div className="space-y-1.5">
              {needFirstMatches.map((item, index) => (
                <div
                  key={item.req.id}
                  className="p-2.5 rounded-lg bg-white border border-emerald-200/80 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <strong className="font-mono text-emerald-900 mr-1.5">{index + 1}.</strong>
                    <strong className="text-slate-900">{item.req.ngoName}</strong>
                    <span className="text-slate-500"> — {item.req.locality} — </span>
                    <strong className="font-mono text-emerald-800">
                      {item.req.quantityNeeded} {item.req.unit}
                    </strong>{' '}
                    <span className="text-slate-500">
                      ({Math.max(0, item.req.quantityNeeded - item.req.quantityReceived)}{' '}
                      {item.req.unit} remaining · {item.dist} km)
                    </span>
                  </div>
                  {item.ngo && (
                    <button
                      type="button"
                      onClick={() => onDonateToRequirement(item.req, item.ngo!)}
                      className="px-3 py-1 bg-emerald-800 hover:bg-emerald-900 text-white font-semibold rounded-md"
                    >
                      Donate {item.req.unit}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Filter Bar (#21) */}
        <div className="pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Filter Locality
            </label>
            <select
              value={filterLocality}
              onChange={(e) => setFilterLocality(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="All">All Bengaluru (30)</option>
              {BENGALURU_LOCALITIES.map((l) => (
                <option key={l.name} value={l.name}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Category
            </label>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="All">All Categories</option>
              {[...NGO_CATEGORIES, 'Books', 'Electronics', 'Furniture', 'Volunteer'].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Max Distance
            </label>
            <select
              value={maxDistanceKm}
              onChange={(e) => setMaxDistanceKm(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value={50}>Across Bengaluru</option>
              <option value={3}>Within 3 km</option>
              <option value={6}>Within 6 km</option>
              <option value={12}>Within 12 km</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Sort Order
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'distance' | 'recent')}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="distance">Nearest to {selectedLocality}</option>
              <option value="recent">Recently Added</option>
            </select>
          </div>

          <div className="flex items-end">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer py-1.5">
              <input
                type="checkbox"
                checked={onlyVerified}
                onChange={(e) => setOnlyVerified(e.target.checked)}
                className="rounded border-slate-300 text-emerald-800 focus:ring-emerald-700"
              />
              <span>✓ Verified NGOs Only</span>
            </label>
          </div>
        </div>
      </div>

      {/* NGO Selected Categories Filter Bar */}
      {ngoSelectedCategories.length > 0 && (
        <div className="border border-slate-200 rounded-xl bg-white p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-900">
              Browse by Categories Selected by Verified NGOs
            </span>
            <span className="text-slate-500 font-mono">
              {ngoSelectedCategories.length} active NGO categories
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {['All', ...ngoSelectedCategories].map((cat) => {
              const count =
                cat === 'All'
                  ? requirements.filter((r) => r.status === 'active').length
                  : requirements.filter(
                      (r) =>
                        r.status === 'active' &&
                        r.category.toLowerCase() === cat.toLowerCase()
                    ).length;
              const isSelected = filterCategory.toLowerCase() === cat.toLowerCase();
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilterCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    isSelected
                      ? 'bg-emerald-800 text-white border-emerald-800 font-semibold'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {cat === 'All' ? `All NGO Selected Categories (${count})` : `${cat} (${count})`}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Results Grid Grouped by NGO Selected Categories */}
      {viewMode === 'requirements' ? (
        filteredRequirements.length > 0 ? (
          <div className="space-y-6">
            {Array.from(new Set(filteredRequirements.map((r) => r.category))).map((cat) => {
              const catReqs = filteredRequirements.filter(
                (r) => r.category.toLowerCase() === cat.toLowerCase()
              );
              const catNgos = ngos.filter(
                (n) =>
                  n.category.toLowerCase() === cat.toLowerCase() ||
                  n.secondaryCategories?.some((sc) => sc.toLowerCase() === cat.toLowerCase())
              );
              return (
                <div
                  key={cat}
                  className="border border-slate-200 rounded-xl bg-white p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <div>
                      <span className="text-xs font-bold text-emerald-800 uppercase tracking-wide">
                        NGO Selected Category: {cat}
                      </span>
                      <p className="text-xs text-slate-500 mt-0.5">
                        NGOs working in {cat}:{' '}
                        {catNgos.length > 0
                          ? catNgos.map((n) => `${n.name} (${n.locality})`).join(' · ')
                          : 'Verified Bengaluru NGOs'}
                      </p>
                    </div>
                    <span className="text-xs font-mono font-semibold text-slate-700">
                      {catReqs.length} requirement{catReqs.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {catReqs.map((req) => {
                      const ngo = ngoMap.get(req.ngoId);
                      return (
                        <RequirementCard
                          key={req.id}
                          requirement={req}
                          ngo={ngo}
                          selectedLocality={selectedLocality}
                          onDonate={(r) => {
                            if (ngo) onDonateToRequirement(r, ngo);
                          }}
                          onViewNgo={(n) => onSelectNgo(n)}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="border border-slate-200 rounded-xl bg-white p-12 text-center space-y-3">
            <p className="text-base font-bold text-slate-900">
              No active requirements found matching these filters.
            </p>
            <p className="text-xs text-slate-500">
              Try expanding your distance radius or selecting “All NGO Selected Categories”.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilterLocality('All');
                setFilterCategory('All');
                setMaxDistanceKm(50);
                setSearchQuery('');
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-800 rounded-lg"
            >
              Reset All Filters
            </button>
          </div>
        )
      ) : filteredNgos.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredNgos.map((ngo) => {
            const dist = getLocalityDistanceKm(selectedLocality, ngo.locality);
            const ngoActiveReqs = requirements.filter(
              (r) => r.ngoId === ngo.id && r.status === 'active'
            );
            const thisNgoCategories = Array.from(
              new Set([
                ngo.category,
                ...(ngo.secondaryCategories || []),
                ...ngoActiveReqs.map((r) => r.category),
              ])
            ).filter(Boolean);
            return (
              <div
                key={ngo.id}
                className="border border-slate-200 rounded-xl bg-white p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>
                      {ngo.locality} · {ngo.zone} Zone
                    </span>
                    <span className="font-mono text-emerald-800 font-semibold">{dist} km away</span>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-slate-900">{ngo.name}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-800">
                        <ShieldCheck className="w-3.5 h-3.5" /> ✓ Verified NGO
                      </span>
                      <span>·</span>
                      <span className="text-slate-700 font-medium">
                        Categories: {thisNgoCategories.join(', ')}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {ngo.description}
                  </p>

                  {/* Categorized Requirements Preview inside NGO Card */}
                  <div className="space-y-2 pt-1">
                    {thisNgoCategories.map((cat) => {
                      const catReqs = ngoActiveReqs.filter(
                        (r) => r.category.toLowerCase() === cat.toLowerCase()
                      );
                      return (
                        <div
                          key={cat}
                          className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-emerald-900">
                              Category: {cat}
                            </span>
                            <span className="font-mono text-slate-500">
                              {catReqs.length} need{catReqs.length === 1 ? '' : 's'}
                            </span>
                          </div>
                          {catReqs.length > 0 ? (
                            <div className="space-y-1">
                              {catReqs.map((r) => (
                                <div
                                  key={r.id}
                                  className="flex items-center justify-between gap-2 text-xs bg-white px-2.5 py-1.5 rounded border border-slate-200/70"
                                >
                                  <span className="truncate font-medium text-slate-800">
                                    {r.title} ({Math.max(0, r.quantityNeeded - r.quantityReceived)}{' '}
                                    {r.unit})
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onDonateToRequirement(r, ngo)}
                                    className="px-2 py-0.5 text-[11px] font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded shrink-0"
                                  >
                                    Donate
                                  </button>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-[11px] text-slate-400">
                              No active requirement in {cat}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="font-mono text-slate-600">
                    <strong>{ngoActiveReqs.length}</strong> active requirements
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectNgo(ngo)}
                    className="px-3.5 py-2 font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg inline-flex items-center gap-1"
                  >
                    <span>View NGO</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="border border-slate-200 rounded-xl bg-white p-12 text-center space-y-3">
          <p className="text-base font-bold text-slate-900">
            No NGOs found in this locality.
          </p>
          <p className="text-xs text-slate-500">
            Reset locality filters to browse all verified organizations across Bengaluru.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilterLocality('All');
              setFilterCategory('All');
              setMaxDistanceKm(50);
              setSearchQuery('');
            }}
            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-800 rounded-lg"
          >
            Show All Bengaluru NGOs
          </button>
        </div>
      )}
    </div>
  );
};
