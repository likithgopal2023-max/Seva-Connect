import React, { useState } from 'react';
import { X, CheckCircle2, Calendar, Truck, CreditCard, HandHeart, FileText, AlertCircle } from 'lucide-react';
import { NgoProfile, Requirement, Donation, DonationType, LogisticsType } from '../types';
import { usePlatform } from '../context/PlatformContext';

interface DonationFlowModalProps {
  requirement: Requirement;
  ngo: NgoProfile;
  onClose: () => void;
  onOpenReceipt: (donation: Donation) => void;
}

export const DonationFlowModal: React.FC<DonationFlowModalProps> = ({
  requirement,
  ngo,
  onClose,
  onOpenReceipt,
}) => {
  const { submitDonation } = usePlatform();
  const remaining = Math.max(1, requirement.quantityNeeded - requirement.quantityReceived);

  const initialType: DonationType =
    requirement.preferredDonationType === 'Volunteer'
      ? 'Volunteer'
      : requirement.preferredDonationType === 'Financial'
      ? 'Financial'
      : 'Physical';

  const [donationType, setDonationType] = useState<DonationType>(initialType);
  const [quantity, setQuantity] = useState<number>(Math.min(10, remaining));
  const [logisticsType, setLogisticsType] = useState<LogisticsType>(
    initialType === 'Financial'
      ? 'Online Financial Transfer'
      : initialType === 'Volunteer'
      ? 'On-site Volunteer'
      : 'Drop-off'
  );
  const [scheduledDate, setScheduledDate] = useState<string>('2026-12-02');
  const [message, setMessage] = useState<string>('');
  const [completedDonation, setCompletedDonation] = useState<Donation | null>(null);

  const handleTypeChange = (type: DonationType) => {
    setDonationType(type);
    if (type === 'Financial') {
      setLogisticsType('Online Financial Transfer');
    } else if (type === 'Volunteer') {
      setLogisticsType('On-site Volunteer');
    } else {
      setLogisticsType('Drop-off');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const created = submitDonation({
      requirement,
      ngo,
      quantity: Math.max(1, quantity),
      donationType,
      logisticsType,
      scheduledDate,
      message,
    });
    setCompletedDonation(created);
  };

  const percentFulfilled = Math.min(
    100,
    Math.round((requirement.quantityReceived / requirement.quantityNeeded) * 100)
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 shadow-xl relative my-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 rounded-lg"
        >
          <X className="w-5 h-5" />
        </button>

        {!completedDonation ? (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <p className="text-xs text-slate-500">
                Donation Contribution · {ngo.locality}, Bengaluru
              </p>
              <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                Support Requirement: {requirement.title}
              </h2>
            </div>

            {/* Requirement Summary Box */}
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>
                  NGO: <strong className="text-slate-900">{ngo.name}</strong>
                </span>
                <span>·</span>
                <span>
                  Location: <strong className="text-slate-900">{ngo.locality}</strong>
                </span>
                <span>·</span>
                <span>
                  Category: <strong className="text-emerald-800">{requirement.category}</strong>
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1 text-xs font-mono tabular-nums">
                <div>
                  <span className="text-slate-500 block">Required</span>
                  <strong className="text-slate-900 text-sm">
                    {requirement.quantityNeeded} {requirement.unit}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Received</span>
                  <strong className="text-emerald-800 text-sm">
                    {requirement.quantityReceived} {requirement.unit}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Remaining</span>
                  <strong className="text-amber-700 text-sm">
                    {remaining} {requirement.unit}
                  </strong>
                </div>
              </div>

              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-700 rounded-full"
                  style={{ width: `${percentFulfilled}%` }}
                />
              </div>
            </div>

            {/* Contribution Mode Selection */}
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-2">
                Select Contribution Mode
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleTypeChange('Physical')}
                  className={`p-3 rounded-lg border text-left transition-colors ${
                    donationType === 'Physical'
                      ? 'border-emerald-800 bg-emerald-50/70 text-slate-900'
                      : 'border-slate-200 hover:border-slate-300 text-slate-600'
                  }`}
                >
                  <Truck className="w-4 h-4 text-emerald-800 mb-1" />
                  <div className="text-xs font-semibold">Physical Items</div>
                  <div className="text-[11px] text-slate-500">Books, food, clothes</div>
                </button>

                <button
                  type="button"
                  onClick={() => handleTypeChange('Financial')}
                  className={`p-3 rounded-lg border text-left transition-colors ${
                    donationType === 'Financial'
                      ? 'border-emerald-800 bg-emerald-50/70 text-slate-900'
                      : 'border-slate-200 hover:border-slate-300 text-slate-600'
                  }`}
                >
                  <CreditCard className="w-4 h-4 text-emerald-800 mb-1" />
                  <div className="text-xs font-semibold">Financial Support</div>
                  <div className="text-[11px] text-slate-500">Sponsor units online</div>
                </button>

                <button
                  type="button"
                  onClick={() => handleTypeChange('Volunteer')}
                  className={`p-3 rounded-lg border text-left transition-colors ${
                    donationType === 'Volunteer'
                      ? 'border-emerald-800 bg-emerald-50/70 text-slate-900'
                      : 'border-slate-200 hover:border-slate-300 text-slate-600'
                  }`}
                >
                  <HandHeart className="w-4 h-4 text-emerald-800 mb-1" />
                  <div className="text-xs font-semibold">I Want to Volunteer</div>
                  <div className="text-[11px] text-slate-500">On-site local help</div>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  {donationType === 'Volunteer'
                    ? 'Number of Volunteer Hours / Slots'
                    : `Quantity to Contribute (${requirement.unit})`}
                </label>
                <input
                  type="number"
                  min={1}
                  max={Math.max(100, remaining)}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700 font-mono tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  {donationType === 'Physical' ? 'Handover Preference' : 'Fulfillment Method'}
                </label>
                {donationType === 'Physical' ? (
                  <select
                    value={logisticsType}
                    onChange={(e) => setLogisticsType(e.target.value as LogisticsType)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700 bg-white"
                  >
                    <option value="Drop-off">Drop-off at NGO ({ngo.locality})</option>
                    <option value="Pickup">Request Doorstep Pickup</option>
                  </select>
                ) : (
                  <input
                    type="text"
                    readOnly
                    value={logisticsType}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-100 text-slate-700"
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Preferred Date
                </label>
                <div className="relative">
                  <input
                    type="date"
                    required
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  NGO Drop-off Landmark
                </label>
                <div className="px-3 py-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg truncate">
                  {ngo.landmark || ngo.address}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                Note or Pickup Address Details for NGO Coordinator
              </label>
              <textarea
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={`E.g., Dropping off ${quantity} ${requirement.unit} at ${ngo.locality} center around 11 AM...`}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap"
              >
                {donationType === 'Financial'
                  ? 'Complete Financial Contribution'
                  : donationType === 'Volunteer'
                  ? 'Confirm Volunteer Commitment'
                  : 'Confirm Donation Pledge'}
              </button>
            </div>
          </form>
        ) : (
          <div className="py-4 space-y-5 text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>

            <div className="space-y-1">
              <p className="text-xs font-semibold text-emerald-800">Donation Confirmation</p>
              <h2 className="text-xl font-bold text-slate-900">
                Thank you! Your contribution will help fulfill this requirement.
              </h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Your pledge to <strong>{ngo.name}</strong> in <strong>{ngo.locality}</strong> has been registered and the progress bar has been updated.
              </p>
            </div>

            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-left space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Donation Tracking ID</span>
                <span className="font-mono font-bold text-slate-900 text-sm">
                  {completedDonation.donationCode}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Requirement Supported</span>
                <span className="font-semibold text-slate-900">{completedDonation.requirementTitle}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Contribution Quantity</span>
                <span className="font-mono font-semibold text-emerald-800">
                  {completedDonation.quantity} {completedDonation.unit} ({completedDonation.logisticsType})
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Scheduled Date</span>
                <span className="font-mono text-slate-800">{completedDonation.scheduledDate}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Current Status</span>
                <span className="font-semibold text-emerald-800">{completedDonation.status}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenReceipt(completedDonation);
                }}
                className="px-4 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors flex items-center gap-1.5"
              >
                <FileText className="w-4 h-4" />
                <span>View & Download Impact Receipt</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
