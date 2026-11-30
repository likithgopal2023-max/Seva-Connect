import React from 'react';
import { ShieldCheck, Clock, MapPin, ArrowUpRight } from 'lucide-react';
import { NgoProfile, Requirement } from '../types';
import { getLocalityDistanceKm } from '../data/bengaluruData';

interface RequirementCardProps {
  requirement: Requirement;
  ngo?: NgoProfile;
  selectedLocality: string;
  onDonate: (req: Requirement, ngo?: NgoProfile) => void;
  onViewNgo?: (ngo: NgoProfile) => void;
}

export const RequirementCard: React.FC<RequirementCardProps> = ({
  requirement,
  ngo,
  selectedLocality,
  onDonate,
  onViewNgo,
}) => {
  const remaining = Math.max(0, requirement.quantityNeeded - requirement.quantityReceived);
  const percent = Math.min(
    100,
    Math.round((requirement.quantityReceived / requirement.quantityNeeded) * 100)
  );
  const distanceKm = getLocalityDistanceKm(selectedLocality, requirement.locality);
  const isSameLocality =
    selectedLocality.toLowerCase() === requirement.locality.toLowerCase();

  return (
    <div className="border border-slate-200 rounded-xl bg-white p-5 flex flex-col justify-between transition-colors hover:border-slate-300">
      <div className="space-y-3">
        {/* Clean Unboxed Metadata Kicker (Zero-Pill Discipline) */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <span className="text-emerald-800 font-semibold">
              Category: {requirement.category}
            </span>
            <span aria-hidden="true">·</span>
            <span>Due {requirement.deadline}</span>
          </div>

          <span className="font-mono tabular-nums text-slate-600 font-medium">
            {isSameLocality ? `In ${requirement.locality}` : `${distanceKm} km away`}
          </span>
        </div>

        {/* Title */}
        <div>
          <h3 className="text-base font-bold text-slate-900 leading-snug">
            {requirement.title}
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
            <span className="font-medium text-slate-800">{requirement.ngoName}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-0.5 text-slate-600">
              <MapPin className="w-3 h-3 text-emerald-700" />
              {requirement.locality}
            </span>
            {ngo && (
              <>
                <span aria-hidden="true">·</span>
                {ngo.verificationStatus === 'verified' ? (
                  <span className="inline-flex items-center gap-0.5 text-emerald-800 font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    ✓ Verified NGO
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-0.5 text-amber-700">
                    <Clock className="w-3.5 h-3.5" />
                    Verification Pending
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
          {requirement.description}
        </p>

        {/* Visual Progress Bar Section */}
        <div className="pt-2 border-t border-slate-100 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono tabular-nums">
            <span className="font-semibold text-slate-900">
              {remaining > 0
                ? `${remaining} ${requirement.unit} remaining`
                : '100% Requirement Fulfilled'}
            </span>
            <span className="text-emerald-800 font-semibold">{percent}% fulfilled</span>
          </div>

          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300 bg-emerald-700"
              style={{ width: `${percent}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
            <span>
              Needed: {requirement.quantityNeeded} {requirement.unit}
            </span>
            <span>
              Received: {requirement.quantityReceived} {requirement.unit}
            </span>
            <span>
              Remaining: {remaining} {requirement.unit}
            </span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between gap-2">
        {ngo && onViewNgo ? (
          <button
            type="button"
            onClick={() => onViewNgo(ngo)}
            className="px-3 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap"
          >
            <span>View NGO</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <span className="text-[11px] text-slate-400">Mode: {requirement.preferredDonationType}</span>
        )}

        {requirement.status === 'fulfilled' || remaining === 0 ? (
          <span className="px-3.5 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 rounded-lg whitespace-nowrap">
            ✓ Fulfilled
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onDonate(requirement, ngo)}
            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap"
          >
            Help Now
          </button>
        )}
      </div>
    </div>
  );
};
