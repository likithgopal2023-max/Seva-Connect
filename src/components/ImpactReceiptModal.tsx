import React from 'react';
import { X, Download, Printer, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Donation, DonationStatus } from '../types';

interface ImpactReceiptModalProps {
  donation: Donation;
  onClose: () => void;
}

const TIMELINE_STEPS: DonationStatus[] = [
  'Request Submitted',
  'NGO Accepted',
  'Scheduled',
  'Donated',
  'Received',
  'Completed',
];

export const ImpactReceiptModal: React.FC<ImpactReceiptModalProps> = ({ donation, onClose }) => {
  const currentStepIndex = TIMELINE_STEPS.indexOf(donation.status);
  const formattedDate = new Date(donation.createdAt).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const handleDownloadReceipt = () => {
    const receiptText = [
      '============================================================',
      '       SEVA CONNECT – BENGALURU COMMUNITY IMPACT RECEIPT    ',
      '============================================================',
      '',
      `STATUS:         ${donation.status.toUpperCase()}`,
      `DONATION ID:    ${donation.donationCode}`,
      `DATE:           ${formattedDate}`,
      '',
      `DONOR:          ${donation.donorName}`,
      `SUPPORTED NGO:  ${donation.ngoName}`,
      `LOCALITY:       ${donation.locality}, Bengaluru`,
      `CONTRIBUTION:   ${donation.quantity} ${donation.unit} (${donation.donationType} - ${donation.logisticsType})`,
      `REQUIREMENT:    ${donation.requirementTitle}`,
      '',
      'IMPACT SUMMARY:',
      donation.impactSummary ||
        `Helped contribute toward ${donation.category.toLowerCase()} resources for community beneficiaries in ${donation.locality}.`,
      '',
      'NOTE: Generated via Seva Connect – NGO & Donor Community Platform.',
      '============================================================',
    ].join('\n');

    const blob = new Blob([receiptText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SevaConnect-Impact-Receipt-${donation.donationCode}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 shadow-xl relative my-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close impact receipt"
          className="no-print absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 rounded-lg"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Official Impact Receipt Header */}
        <div className="border-b border-slate-200 pb-4 flex items-start justify-between gap-4 pr-8">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
              <ShieldCheck className="w-4 h-4" />
              <span>SEVA CONNECT · DIGITAL IMPACT RECEIPT</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 mt-1">
              {donation.status === 'Completed' ? 'DONATION COMPLETED' : `STATUS: ${donation.status.toUpperCase()}`}
            </h2>
          </div>
          <div className="text-right font-mono tabular-nums">
            <span className="text-[11px] text-slate-500 block">Donation ID</span>
            <strong className="text-sm text-slate-900">{donation.donationCode}</strong>
          </div>
        </div>

        {/* Receipt Key-Value Grid */}
        <div className="py-4 space-y-3 text-sm border-b border-slate-200">
          <div className="grid grid-cols-3 gap-2">
            <span className="text-slate-500 text-xs">Donor</span>
            <span className="col-span-2 font-semibold text-slate-900">{donation.donorName}</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <span className="text-slate-500 text-xs">Supported NGO</span>
            <span className="col-span-2 font-semibold text-slate-900">{donation.ngoName}</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <span className="text-slate-500 text-xs">Bengaluru Locality</span>
            <span className="col-span-2 font-medium text-slate-800">{donation.locality}</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <span className="text-slate-500 text-xs">Contribution</span>
            <span className="col-span-2 font-mono font-semibold text-emerald-800">
              {donation.quantity} {donation.unit} · {donation.requirementTitle}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <span className="text-slate-500 text-xs">Mode & Logistics</span>
            <span className="col-span-2 text-slate-700 text-xs">
              {donation.donationType} ({donation.logisticsType})
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <span className="text-slate-500 text-xs">Impact</span>
            <span className="col-span-2 text-slate-700 text-xs leading-relaxed">
              {donation.impactSummary ||
                `Helped contribute toward ${donation.category.toLowerCase()} resources for local beneficiaries in ${donation.locality}.`}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <span className="text-slate-500 text-xs">Date</span>
            <span className="col-span-2 font-mono text-xs text-slate-800">{formattedDate}</span>
          </div>
        </div>

        {/* 6-Stage Donation Tracking Timeline */}
        <div className="py-4">
          <p className="text-xs font-semibold text-slate-900 mb-3">
            Transparent Fulfillment Timeline
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {TIMELINE_STEPS.map((step, idx) => {
              const isDone = idx < currentStepIndex || donation.status === 'Completed';
              const isCurrent = idx === currentStepIndex && donation.status !== 'Completed';
              return (
                <div
                  key={step}
                  className={`p-2 rounded-lg border text-xs flex items-center gap-1.5 ${
                    isDone
                      ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900 font-medium'
                      : isCurrent
                      ? 'border-amber-300 bg-amber-50 text-amber-900 font-semibold'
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

        {/* Actions */}
        <div className="no-print pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Receipt</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadReceipt}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Impact Receipt</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
