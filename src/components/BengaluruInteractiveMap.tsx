import React, { useState, useMemo } from 'react';
import { MapPin, Navigation, ZoomIn, ZoomOut, RotateCcw, ArrowUpRight, ShieldCheck, Clock } from 'lucide-react';
import { NgoProfile, Requirement } from '../types';
import {
  BENGALURU_LOCALITIES,
  NGO_CATEGORIES,
  getLocalityDistanceKm,
  getLocalityInfo,
} from '../data/bengaluruData';

interface BengaluruInteractiveMapProps {
  ngos: NgoProfile[];
  requirements: Requirement[];
  selectedLocality: string;
  onSelectLocality: (loc: string) => void;
  onSelectNgo: (ngo: NgoProfile) => void;
  onDonateToRequirement?: (req: Requirement, ngo: NgoProfile) => void;
  compactHeroMode?: boolean;
  pickerMode?: boolean;
  pickedCoords?: { latitude: number; longitude: number };
  onPickCoords?: (coords: { latitude: number; longitude: number }) => void;
}

// Bounding box for Bengaluru urban map canvas (excluding outlier Devanahalli which is clamped to top edge)
const MIN_LAT = 12.815;
const MAX_LAT = 13.065;
const MIN_LNG = 77.475;
const MAX_LNG = 77.795;

export function projectToCanvas(lat: number, lng: number): { x: number; y: number } {
  const clampedLat = Math.max(MIN_LAT, Math.min(MAX_LAT, lat));
  const clampedLng = Math.max(MIN_LNG, Math.min(MAX_LNG, lng));
  const x = ((clampedLng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * 84 + 8; // 8% to 92%
  const y = (1 - (clampedLat - MIN_LAT) / (MAX_LAT - MIN_LAT)) * 82 + 9; // 9% to 91%
  return { x, y };
}

export function unprojectFromCanvas(xPercent: number, yPercent: number): { latitude: number; longitude: number } {
  const normX = Math.max(0, Math.min(1, (xPercent - 8) / 84));
  const normY = Math.max(0, Math.min(1, 1 - (yPercent - 9) / 82));
  const longitude = Number((MIN_LNG + normX * (MAX_LNG - MIN_LNG)).toFixed(4));
  const latitude = Number((MIN_LAT + normY * (MAX_LAT - MIN_LAT)).toFixed(4));
  return { latitude, longitude };
}

export const BengaluruInteractiveMap: React.FC<BengaluruInteractiveMapProps> = ({
  ngos,
  requirements,
  selectedLocality,
  onSelectLocality,
  onSelectNgo,
  onDonateToRequirement,
  compactHeroMode = false,
  pickerMode = false,
  pickedCoords,
  onPickCoords,
}) => {
  const [activeFilter, setActiveFilter] = useState<string>('All');
  const [activeNgoId, setActiveNgoId] = useState<string | null>(ngos[0]?.id || null);
  const [zoom, setZoom] = useState<number>(1);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);

  const filterTabs = useMemo(() => {
    if (compactHeroMode) return ['All', 'Nearby', 'Food', 'Education', 'Healthcare'];
    return ['All', 'Nearby', ...NGO_CATEGORIES];
  }, [compactHeroMode]);

  const ngoPrimaryRequirementMap = useMemo(() => {
    const map = new Map<string, Requirement>();
    requirements
      .filter((r) => r.status === 'active')
      .forEach((req) => {
        if (!map.has(req.ngoId)) {
          map.set(req.ngoId, req);
        }
      });
    return map;
  }, [requirements]);

  const filteredNgos = useMemo(() => {
    return ngos.filter((ngo) => {
      if (activeFilter === 'All') return true;
      if (activeFilter === 'Nearby') {
        const dist = getLocalityDistanceKm(selectedLocality, ngo.locality);
        return dist <= 7.5;
      }
      const hasCategoryReq = requirements.some(
        (r) => r.ngoId === ngo.id && r.status === 'active' && r.category.toLowerCase() === activeFilter.toLowerCase()
      );
      return (
        ngo.category.toLowerCase() === activeFilter.toLowerCase() ||
        ngo.secondaryCategories?.some((c) => c.toLowerCase() === activeFilter.toLowerCase()) ||
        hasCategoryReq
      );
    });
  }, [ngos, activeFilter, selectedLocality, requirements]);

  const selectedNgo = useMemo(() => {
    return filteredNgos.find((n) => n.id === activeNgoId) || filteredNgos[0] || null;
  }, [filteredNgos, activeNgoId]);

  const selectedNgoRequirement = selectedNgo ? ngoPrimaryRequirementMap.get(selectedNgo.id) : undefined;

  // Locality activity counts for heatmap rings
  const localityStats = useMemo(() => {
    const map = new Map<string, { ngoCount: number; totalNeeds: number }>();
    BENGALURU_LOCALITIES.forEach((loc) => {
      const locNgos = ngos.filter((n) => n.locality === loc.name);
      const locReqs = requirements.filter((r) => r.locality === loc.name && r.status === 'active');
      if (locNgos.length > 0 || locReqs.length > 0) {
        map.set(loc.name, {
          ngoCount: locNgos.length,
          totalNeeds: locReqs.length,
        });
      }
    });
    return map;
  }, [ngos, requirements]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!pickerMode || !onPickCoords) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPercent = ((e.clientX - rect.left) / rect.width) * 100;
    const yPercent = ((e.clientY - rect.top) / rect.height) * 100;
    onPickCoords(unprojectFromCanvas(xPercent, yPercent));
  };

  const currentLocCoords = useMemo(() => {
    const info = getLocalityInfo(selectedLocality);
    return projectToCanvas(info.latitude, info.longitude);
  }, [selectedLocality]);

  return (
    <div className="flex flex-col border border-slate-200 rounded-xl bg-white overflow-hidden">
      {/* Top Map Toolbar */}
      {!pickerMode && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {filterTabs.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  activeFilter === tab
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowHeatmap((v) => !v)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                showHeatmap
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
              }`}
            >
              {showHeatmap ? 'Need Density: On' : 'Need Density: Off'}
            </button>
            <div className="flex items-center border border-slate-200 rounded-lg bg-white overflow-hidden">
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.15).toFixed(2))))}
                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-50"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-50 border-l border-slate-200"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Reset map view"
                onClick={() => {
                  setZoom(1);
                  setActiveFilter('All');
                }}
                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-50 border-l border-slate-200"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Split or Full Map Viewport */}
      <div className={`grid grid-cols-1 ${compactHeroMode || pickerMode ? '' : 'lg:grid-cols-12'}`}>
        {/* Interactive Spatial Map Canvas */}
        <div
          onClick={handleCanvasClick}
          className={`relative select-none overflow-hidden bg-[#EEF3EF] ${
            pickerMode
              ? 'h-72 cursor-crosshair'
              : compactHeroMode
              ? 'h-[370px] sm:h-[420px]'
              : 'h-[440px] sm:h-[520px] lg:col-span-8'
          }`}
        >
          {/* Scaled Vector Map Surface */}
          <div
            className="w-full h-full relative transition-transform duration-200"
            style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
          >
            {/* Architectural Cartographic SVG Backdrop of Bengaluru Outer Ring Road, Lakes & Corridors */}
            <svg
              viewBox="0 0 1000 750"
              className="w-full h-full object-cover opacity-90 pointer-events-none"
              aria-label="Bengaluru Interactive Locality Map"
            >
              <defs>
                <pattern id="blrGrid" width="50" height="50" patternUnits="userSpaceOnUse">
                  <path d="M 50 0 L 0 0 0 50" fill="none" stroke="#DCE5DE" strokeWidth="0.9" />
                </pattern>
              </defs>
              <rect width="1000" height="750" fill="url(#blrGrid)" />

              {/* Major Bengaluru Green Parks & Lakes (Cubbon Park, Lalbagh, Ulsoor, Bellandur, Hebbal) */}
              <ellipse cx="430" cy="310" rx="45" ry="26" fill="#D1E7D8" />
              <ellipse cx="410" cy="435" rx="42" ry="28" fill="#D1E7D8" />
              <ellipse cx="415" cy="95" rx="38" ry="18" fill="#C7E2EE" />
              <ellipse cx="645" cy="445" rx="52" ry="22" fill="#C7E2EE" />
              <ellipse cx="565" cy="515" rx="28" ry="15" fill="#C7E2EE" />

              {/* Bengaluru Outer Ring Road (ORR) Loop & Arterial Corridors */}
              <path
                d="M 270 140 Q 430 80 610 155 T 730 390 Q 670 545 535 565 T 285 480 Q 210 315 270 140 Z"
                fill="none"
                stroke="#CBD5E1"
                strokeWidth="7"
                strokeLinecap="round"
              />
              {/* Hosur Road / Electronic City Corridor */}
              <path d="M 455 430 L 620 695" fill="none" stroke="#CBD5E1" strokeWidth="4.5" strokeDasharray="8 4" />
              {/* Old Madras Road / Whitefield Corridor */}
              <path d="M 480 300 L 895 275" fill="none" stroke="#CBD5E1" strokeWidth="4.5" />
              {/* Bellary Road / Hebbal North Corridor */}
              <path d="M 435 280 L 440 25" fill="none" stroke="#CBD5E1" strokeWidth="4.5" />
              {/* Mysuru Road / Kengeri West Corridor */}
              <path d="M 380 375 L 95 555" fill="none" stroke="#CBD5E1" strokeWidth="4.5" />

              {/* Zone Watermark Labels (Subtle Cartographic Orientation) */}
              <text x="805" y="210" fill="#64748B" fontSize="13" fontWeight="600" letterSpacing="1">
                EAST ZONE · ITPL / WHITEFIELD
              </text>
              <text x="460" y="655" fill="#64748B" fontSize="13" fontWeight="600" letterSpacing="1">
                SOUTH ZONE · HSR / ELECTRONIC CITY
              </text>
              <text x="330" y="65" fill="#64748B" fontSize="13" fontWeight="600" letterSpacing="1">
                NORTH ZONE · HEBBAL / MALLESHWARAM
              </text>
              <text x="85" y="340" fill="#64748B" fontSize="13" fontWeight="600" letterSpacing="1">
                WEST ZONE · RAJAJINAGAR
              </text>
            </svg>

            {/* Selected Donor Locality Radar Ring */}
            <div
              style={{ left: `${currentLocCoords.x}%`, top: `${currentLocCoords.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            >
              <div className="w-24 h-24 rounded-full border border-dashed border-emerald-700/40 bg-emerald-600/5 flex items-center justify-center">
                <div className="w-3 h-3 rounded-full bg-emerald-700 ring-4 ring-emerald-700/20" />
              </div>
            </div>

            {/* Heatmap Need Density Highlight Rings */}
            {showHeatmap &&
              !pickerMode &&
              Array.from(localityStats.entries()).map(([locName, stat]) => {
                const locInfo = getLocalityInfo(locName);
                const pos = projectToCanvas(locInfo.latitude, locInfo.longitude);
                const sizePx = Math.min(110, 48 + stat.totalNeeds * 14);
                return (
                  <div
                    key={`heat_${locName}`}
                    style={{
                      left: `${pos.x}%`,
                      top: `${pos.y}%`,
                      width: `${sizePx}px`,
                      height: `${sizePx}px`,
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none transition-opacity bg-emerald-600/12 border border-emerald-600/25"
                  />
                );
              })}

            {/* Locality Quick Labels on Canvas */}
            {BENGALURU_LOCALITIES.slice(0, 18).map((loc) => {
              const pos = projectToCanvas(loc.latitude, loc.longitude);
              const isSelectedLoc = loc.name.toLowerCase() === selectedLocality.toLowerCase();
              return (
                <button
                  key={`loc_label_${loc.name}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectLocality(loc.name);
                  }}
                  style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                  className={`absolute -translate-x-1/2 translate-y-3 px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors whitespace-nowrap ${
                    isSelectedLoc
                      ? 'bg-slate-900 text-white font-semibold z-20 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 bg-white/75 backdrop-blur-xs'
                  }`}
                >
                  {loc.name}
                </button>
              );
            })}

            {/* Interactive NGO Markers */}
            {!pickerMode &&
              filteredNgos.map((ngo) => {
                const pos = projectToCanvas(ngo.latitude, ngo.longitude);
                const isActive = selectedNgo?.id === ngo.id;

                return (
                  <button
                    key={ngo.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveNgoId(ngo.id);
                    }}
                    style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                    aria-label={`Select ${ngo.name} in ${ngo.locality}`}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 group transition-transform duration-150 ${
                      isActive ? 'z-30 scale-115' : 'z-20 hover:scale-110'
                    }`}
                  >
                    <div
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border shadow-sm transition-colors ${
                        isActive
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-emerald-800 text-white border-emerald-900'
                      }`}
                    >
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="text-[11px] font-semibold whitespace-nowrap max-w-[125px] truncate">
                        {ngo.name}
                      </span>
                    </div>
                  </button>
                );
              })}

            {/* Picker Mode Pin */}
            {pickerMode && pickedCoords && (
              <div
                style={{
                  left: `${projectToCanvas(pickedCoords.latitude, pickedCoords.longitude).x}%`,
                  top: `${projectToCanvas(pickedCoords.latitude, pickedCoords.longitude).y}%`,
                }}
                className="absolute -translate-x-1/2 -translate-y-full z-30 pointer-events-none"
              >
                <div className="px-2.5 py-1 rounded-lg bg-emerald-800 text-white text-xs font-semibold shadow-md flex items-center gap-1 whitespace-nowrap">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>
                    {pickedCoords.latitude.toFixed(4)}°N, {pickedCoords.longitude.toFixed(4)}°E
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Floating Map Legend Overlay */}
          <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
            <div className="bg-white/95 backdrop-blur-xs border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-700 flex items-center gap-4 shadow-xs pointer-events-auto">
              <span className="flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-800 inline-block" />
                Verified NGO
              </span>
              <span className="hidden sm:flex items-center gap-1.5 text-slate-500">
                <Navigation className="w-3 h-3 text-emerald-700" />
                Your Locality: <strong className="text-slate-900">{selectedLocality}</strong>
              </span>
            </div>

            {compactHeroMode && selectedNgo && (
              <div className="bg-white/95 backdrop-blur-xs border border-slate-200 rounded-lg p-3 shadow-sm max-w-xs w-full pointer-events-auto">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-900 truncate">{selectedNgo.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {selectedNgo.locality} · {selectedNgo.category} ·{' '}
                      <span className="font-mono tabular-nums">
                        {getLocalityDistanceKm(selectedLocality, selectedNgo.locality)} km
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectNgo(selectedNgo)}
                    className="px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    View NGO
                  </button>
                </div>
                {selectedNgoRequirement && (
                  <p className="mt-1.5 text-[11px] text-slate-700 truncate">
                    Need: <strong>{selectedNgoRequirement.title}</strong> ({selectedNgoRequirement.category})
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Side Inspector Panel (Full Map Mode) */}
        {!compactHeroMode && !pickerMode && (
          <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-200 bg-white p-5 flex flex-col justify-between">
            {selectedNgo ? (
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
                    <span>
                      {selectedNgo.locality} · {selectedNgo.zone} Bengaluru
                    </span>
                    <span className="font-mono tabular-nums text-emerald-800 font-medium">
                      {getLocalityDistanceKm(selectedLocality, selectedNgo.locality)} km from {selectedLocality}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 leading-snug">{selectedNgo.name}</h3>

                  <div className="mt-1.5 flex items-center gap-2 text-xs">
                    {selectedNgo.verificationStatus === 'verified' ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        ✓ Verified NGO
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                        <Clock className="w-3.5 h-3.5" />
                        Verification Pending
                      </span>
                    )}
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-slate-600">{selectedNgo.category}</span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-slate-600 font-mono tabular-nums">
                      {selectedNgo.beneficiariesCount.toLocaleString()} helped
                    </span>
                  </div>
                </div>

                <p className="text-sm text-slate-600 leading-relaxed">{selectedNgo.description}</p>

                <div className="border-t border-b border-slate-200 py-3.5 space-y-2">
                  <p className="text-xs font-semibold text-slate-900">
                    Current Requirement in {selectedNgo.locality}
                  </p>
                  {selectedNgoRequirement ? (
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">
                          {selectedNgoRequirement.title}
                        </p>
                        <span className="text-xs font-semibold shrink-0 text-emerald-800">
                          {selectedNgoRequirement.category}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-600 font-mono tabular-nums">
                        <span>
                          Needed: {selectedNgoRequirement.quantityNeeded} {selectedNgoRequirement.unit}
                        </span>
                        <span>
                          Remaining:{' '}
                          {Math.max(
                            0,
                            selectedNgoRequirement.quantityNeeded - selectedNgoRequirement.quantityReceived
                          )}{' '}
                          {selectedNgoRequirement.unit}
                        </span>
                      </div>

                      <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-700 rounded-full transition-all"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round(
                                (selectedNgoRequirement.quantityReceived /
                                  selectedNgoRequirement.quantityNeeded) *
                                  100
                              )
                            )}%`,
                          }}
                        />
                      </div>

                      {onDonateToRequirement && (
                        <button
                          type="button"
                          onClick={() => onDonateToRequirement(selectedNgoRequirement, selectedNgo)}
                          className="w-full mt-1 py-2 px-3 bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold rounded-lg transition-colors"
                        >
                          Support This Requirement
                        </button>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">All current published requirements are fulfilled.</p>
                  )}
                </div>

                {/* Locality Density Summary */}
                <div>
                  <p className="text-xs font-semibold text-slate-800 mb-2">
                    Bengaluru Locality Activity Snapshot
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {['Whitefield', 'Koramangala', 'HSR Layout', 'Jayanagar', 'Electronic City', 'Malleshwaram'].map(
                      (loc) => {
                        const count = ngos.filter((n) => n.locality === loc).length;
                        const reqCount = requirements.filter(
                          (r) => r.locality === loc && r.status === 'active'
                        ).length;
                        return (
                          <button
                            key={loc}
                            type="button"
                            onClick={() => {
                              onSelectLocality(loc);
                              const firstInLoc = ngos.find((n) => n.locality === loc);
                              if (firstInLoc) setActiveNgoId(firstInLoc.id);
                            }}
                            className={`text-left p-2 rounded-lg border text-xs transition-colors ${
                              selectedLocality === loc
                                ? 'border-emerald-700 bg-emerald-50/50 text-slate-900'
                                : 'border-slate-200 hover:border-slate-300 text-slate-600'
                            }`}
                          >
                            <div className="font-semibold text-slate-900 truncate">{loc}</div>
                            <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                              {Array.from({ length: Math.max(1, count) })
                                .map(() => '●')
                                .join(' ')}{' '}
                              · {reqCount} needs
                            </div>
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center">
                <p className="text-sm font-semibold text-slate-800">No NGOs match this map filter.</p>
                <p className="text-xs text-slate-500 mt-1">
                  Try switching to All Categories or choosing another Bengaluru locality.
                </p>
              </div>
            )}

            {selectedNgo && (
              <div className="pt-4 mt-4 border-t border-slate-200 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSelectNgo(selectedNgo)}
                  className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <span>View Full NGO Profile</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
