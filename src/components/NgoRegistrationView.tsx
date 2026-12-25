import React, { useState } from 'react';
import { ShieldAlert, CheckCircle2, ArrowRight, ArrowLeft, Building2, MapPin, FileCheck2 } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import {
  BENGALURU_LOCALITIES,
  NGO_CATEGORIES,
  getLocalityInfo,
  BENGALURU_IMAGES,
} from '../data/bengaluruData';
import { BengaluruInteractiveMap } from './BengaluruInteractiveMap';
import { NgoProfile } from '../types';

interface NgoRegistrationViewProps {
  onComplete: (createdNgo: NgoProfile) => void;
  onCancel: () => void;
}

export const NgoRegistrationView: React.FC<NgoRegistrationViewProps> = ({
  onComplete,
  onCancel,
}) => {
  const {
    registerNewNgo,
    verifiedNgos,
    verifiedRequirements,
    firebaseUser,
    loginWithGoogle,
  } = usePlatform();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [submittedNgo, setSubmittedNgo] = useState<NgoProfile | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);

  // Step 1 – Basic Information
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [logoUrl, setLogoUrl] = useState(BENGALURU_IMAGES.education);
  const [foundedYear, setFoundedYear] = useState<number>(2019);
  const [category, setCategory] = useState<string>('Education');
  const [secondaryCategories, setSecondaryCategories] = useState<string[]>([]);
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [website, setWebsite] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');

  const toggleSecondaryCategory = (cat: string) => {
    if (cat === category) return;
    setSecondaryCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  // Step 2 – Location
  const [locality, setLocality] = useState<string>('HSR Layout');
  const [zone, setZone] = useState<string>('South');
  const [address, setAddress] = useState('');
  const [pincode, setPincode] = useState('560102');
  const [landmark, setLandmark] = useState('');
  const [coords, setCoords] = useState<{ latitude: number; longitude: number }>({
    latitude: 12.9121,
    longitude: 77.6446,
  });

  // Step 3 – Organization Details
  const [mission, setMission] = useState('');
  const [vision, setVision] = useState('');
  const [areasServedInput, setAreasServedInput] = useState('HSR Layout, Koramangala, BTM Layout');
  const [beneficiariesCount, setBeneficiariesCount] = useState<number>(450);
  const [currentActivities, setCurrentActivities] = useState('');
  const [workingHours, setWorkingHours] = useState('Mon–Sat, 9:00 AM – 6:00 PM');

  // Step 4 – Verification
  const [certFileName, setCertFileName] = useState('Trust_Registration_Deed_2026.pdf');
  const [govRegistrationId, setGovRegistrationId] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [authorizedPersonName, setAuthorizedPersonName] = useState('');
  const [authorizedPersonContact, setAuthorizedPersonContact] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleLocalityChange = (newLoc: string) => {
    setLocality(newLoc);
    const info = getLocalityInfo(newLoc);
    setZone(info.zone);
    setPincode(info.pincode);
    setCoords({ latitude: info.latitude, longitude: info.longitude });
  };

  const validateAndNext = () => {
    setErrorMsg('');
    if (step === 1) {
      if (!name.trim() || !description.trim() || !registrationNumber.trim() || !contactEmail.trim() || !contactPhone.trim()) {
        setErrorMsg('Please fill in NGO Name, Description, Registration Number, Email, and Phone.');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (!address.trim() || !pincode.trim()) {
        setErrorMsg('Please provide the complete Bengaluru street address and pincode.');
        return;
      }
      setStep(3);
    } else if (step === 3) {
      if (!mission.trim() || !vision.trim()) {
        setErrorMsg('Please describe your NGO Mission and Vision.');
        return;
      }
      setStep(4);
    }
  };

  const handleGoogleSignInForNgo = async () => {
    setErrorMsg('');
    setIsSigningIn(true);
    try {
      await loginWithGoogle('ngo', locality, [category, ...secondaryCategories]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Google Sign-In popup was closed before completing.'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!govRegistrationId.trim() || !authorizedPersonName.trim() || !authorizedPersonContact.trim()) {
      setErrorMsg('Please complete all mandatory verification fields.');
      return;
    }

    if (!firebaseUser || !firebaseUser.emailVerified) {
      setErrorMsg(
        'Please sign in with Google above before submitting so your NGO is saved to the live directory and visible to the Admin.'
      );
      return;
    }

    const areasServed = areasServedInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setIsSubmitting(true);
    try {
      const created = await registerNewNgo({
        name: name.trim(),
        description: description.trim(),
        logoUrl,
        coverImageUrl: logoUrl,
        foundedYear: Number(foundedYear) || 2020,
        category,
        secondaryCategories: secondaryCategories.filter((c) => c !== category),
        registrationNumber: registrationNumber.trim(),
        website: website.trim() || 'https://sevaconnect.example.org',
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim(),
        zone,
        locality,
        address: address.trim(),
        pincode: pincode.trim(),
        landmark: landmark.trim() || `Near ${locality} Main Road`,
        latitude: coords.latitude,
        longitude: coords.longitude,
        mission: mission.trim(),
        vision: vision.trim(),
        areasServed: areasServed.length > 0 ? areasServed : [locality],
        beneficiariesCount: Number(beneficiariesCount) || 100,
        currentActivities: currentActivities.trim(),
        workingHours: workingHours.trim(),
        govRegistrationId: govRegistrationId.trim(),
        panNumber: panNumber.trim(),
        authorizedPersonName: authorizedPersonName.trim(),
        authorizedPersonContact: authorizedPersonContact.trim(),
      });

      setSubmittedNgo(created);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Could not save NGO registration: ${err.message}`
          : 'Could not save NGO registration to the database. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submittedNgo) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="border border-slate-200 rounded-xl bg-white p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-bold text-amber-800">
              STATUS: VERIFICATION PENDING · HIDDEN FROM PUBLIC DIRECTORY UNTIL ADMIN APPROVAL
            </p>
            <h1 className="text-2xl font-bold text-slate-900">
              {submittedNgo.name} Submitted for Admin Verification
            </h1>
            <p className="text-sm text-slate-600 max-w-lg mx-auto">
              Your NGO in <strong>{submittedNgo.locality}</strong> is now in the Admin Verification Queue. Only Admin-verified NGOs are visible to donors. When the Admin approves your application, you will receive a{' '}
              <strong>unique NGO Username and Password</strong> to log in and list your requirements by category.
            </p>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-left text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500">Registration Number</span>
              <span className="font-mono font-semibold text-slate-900">{submittedNgo.registrationNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Bengaluru Locality & Selected Categories</span>
              <span className="font-semibold text-slate-900">
                {submittedNgo.locality} ({submittedNgo.zone} Zone) ·{' '}
                {[submittedNgo.category, ...(submittedNgo.secondaryCategories || [])].join(', ')}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Authorized Representative</span>
              <span className="font-semibold text-slate-900">{submittedNgo.authorizedPersonName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Public Visibility & Login Credentials</span>
              <span className="font-semibold text-amber-700">
                Hidden until Admin Approval & Credential Generation
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onComplete(submittedNgo)}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors"
            >
              Proceed to Admin Login for Verification
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <p className="text-xs font-semibold text-emerald-800">
          NGO Onboarding · Bengaluru Social Impact Directory
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
          Register Your NGO on Seva Connect
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Complete the 4-step verification workflow to connect with local donors in your Bengaluru locality.
        </p>
      </div>

      {/* Step Progress Bar */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { num: 1, label: '01. Basic Info' },
          { num: 2, label: '02. Location & Map' },
          { num: 3, label: '03. Organization' },
          { num: 4, label: '04. Verification' },
        ].map((item) => (
          <div
            key={item.num}
            className={`p-3 rounded-lg border text-xs font-semibold transition-colors ${
              step === item.num
                ? 'border-emerald-800 bg-emerald-50/70 text-emerald-950'
                : step > item.num
                ? 'border-emerald-200 bg-white text-emerald-800'
                : 'border-slate-200 bg-white text-slate-400'
            }`}
          >
            {item.label}
          </div>
        ))}
      </div>

      {!firebaseUser || !firebaseUser.emailVerified ? (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 text-xs text-amber-950">
            <p className="font-bold">Sign in with Google to save your NGO to the live website</p>
            <p className="text-amber-900">
              Signing in connects your registration to the shared database so the Admin can see and approve your NGO on any device.
            </p>
          </div>
          <button
            type="button"
            disabled={isSigningIn}
            onClick={handleGoogleSignInForNgo}
            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0"
          >
            {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
          </button>
        </div>
      ) : (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-2">
          <span>
            Signed in as <strong>{firebaseUser.email}</strong> — your NGO will be submitted directly to the Admin verification queue.
          </span>
          <span className="font-semibold text-emerald-800 shrink-0">Connected</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 font-medium">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleFinalSubmit} className="border border-slate-200 rounded-xl bg-white p-6 space-y-5">
        {step === 1 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <Building2 className="w-4 h-4 text-emerald-800" />
              <h2 className="text-base font-bold text-slate-900">Step 1 – Basic Information</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  NGO Official Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="E.g., Sahaya Bengaluru Community Trust"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  NGO Description *
                </label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your core community programs and who you serve in Bengaluru..."
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Primary Category *
                </label>
                <select
                  value={category}
                  onChange={(e) => {
                    const nextCat = e.target.value;
                    setCategory(nextCat);
                    setSecondaryCategories((prev) => prev.filter((c) => c !== nextCat));
                  }}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-emerald-700"
                >
                  {NGO_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Founded Year *
                </label>
                <input
                  type="number"
                  min={1950}
                  max={2026}
                  value={foundedYear}
                  onChange={(e) => setFoundedYear(Number(e.target.value))}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Additional Categories Your NGO Works In (Select all that apply — your requirements will be categorized under your selected categories)
                </label>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {NGO_CATEGORIES.map((cat) => {
                    const isPrimary = cat === category;
                    const isSelected = isPrimary || secondaryCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleSecondaryCategory(cat)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                          isPrimary
                            ? 'bg-emerald-900 text-white border-emerald-900 font-semibold'
                            : isSelected
                            ? 'bg-emerald-50 text-emerald-900 border-emerald-700 font-semibold'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {isPrimary ? `✓ ${cat} (Primary)` : isSelected ? `✓ ${cat}` : `+ ${cat}`}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Selected NGO Categories:{' '}
                  <strong className="text-emerald-800">
                    {[category, ...secondaryCategories].join(' · ')}
                  </strong>
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Trust / Society Registration Number *
                </label>
                <input
                  type="text"
                  required
                  value={registrationNumber}
                  onChange={(e) => setRegistrationNumber(e.target.value)}
                  placeholder="E.g., BLR-TR-2021-4402"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Website URL
                </label>
                <input
                  type="text"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://your-ngo-bengaluru.org"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Official Email *
                </label>
                <input
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="contact@ngo-blr.org"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+91 98450 12345"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  NGO Cover / Logo Preset
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: 'Education & Schools', url: BENGALURU_IMAGES.education },
                    { label: 'Food & Community Kitchen', url: BENGALURU_IMAGES.food },
                    { label: 'Healthcare & Elder Care', url: BENGALURU_IMAGES.healthcare },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setLogoUrl(preset.url)}
                      className={`p-2 rounded-lg border text-left text-xs transition-colors ${
                        logoUrl === preset.url
                          ? 'border-emerald-800 bg-emerald-50 font-semibold text-emerald-950'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <MapPin className="w-4 h-4 text-emerald-800" />
              <h2 className="text-base font-bold text-slate-900">Step 2 – Bengaluru Location & Map Pin</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Bengaluru Locality *
                </label>
                <select
                  value={locality}
                  onChange={(e) => handleLocalityChange(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-emerald-700"
                >
                  {BENGALURU_LOCALITIES.map((loc) => (
                    <option key={loc.name} value={loc.name}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Bengaluru Zone
                </label>
                <select
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-emerald-700"
                >
                  {['South', 'East', 'North', 'West', 'Central'].map((z) => (
                    <option key={z} value={z}>
                      {z} Bengaluru
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Pincode *
                </label>
                <input
                  type="text"
                  required
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Full Street Address *
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={`E.g., No. 24, 12th Main Road, ${locality}, Bengaluru`}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Nearby Landmark
                </label>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="E.g., Near BDA Complex / Metro"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">
                  Click on the Interactive Bengaluru Map to Place Exact NGO Location Pin
                </span>
                <span className="font-mono text-emerald-800">
                  {coords.latitude.toFixed(4)}°N, {coords.longitude.toFixed(4)}°E
                </span>
              </div>
              <BengaluruInteractiveMap
                ngos={verifiedNgos}
                requirements={verifiedRequirements}
                selectedLocality={locality}
                onSelectLocality={handleLocalityChange}
                onSelectNgo={() => {}}
                pickerMode={true}
                pickedCoords={coords}
                onPickCoords={(newCoords) => setCoords(newCoords)}
              />
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <CheckCircle2 className="w-4 h-4 text-emerald-800" />
              <h2 className="text-base font-bold text-slate-900">Step 3 – Organization Details</h2>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Mission Statement *
                </label>
                <textarea
                  rows={2}
                  required
                  value={mission}
                  onChange={(e) => setMission(e.target.value)}
                  placeholder="What immediate social problem does your NGO solve in Bengaluru?"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Vision Statement *
                </label>
                <textarea
                  rows={2}
                  required
                  value={vision}
                  onChange={(e) => setVision(e.target.value)}
                  placeholder="Your long-term community outcome..."
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Bengaluru Areas Served (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={areasServedInput}
                    onChange={(e) => setAreasServedInput(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Estimated Number of Beneficiaries
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={beneficiariesCount}
                    onChange={(e) => setBeneficiariesCount(Number(e.target.value))}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Current Activities
                  </label>
                  <input
                    type="text"
                    value={currentActivities}
                    onChange={(e) => setCurrentActivities(e.target.value)}
                    placeholder="Daily meals, weekend tuition, medical camps..."
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Donation Acceptance Working Hours
                  </label>
                  <input
                    type="text"
                    value={workingHours}
                    onChange={(e) => setWorkingHours(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <FileCheck2 className="w-4 h-4 text-emerald-800" />
              <h2 className="text-base font-bold text-slate-900">Step 4 – Document & Identity Verification</h2>
            </div>

            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <strong>Verification Policy:</strong> Submitting this form marks your organization as{' '}
              <strong>Verification Pending</strong>. Only after an administrator reviews your registration documents will the{' '}
              <strong>✓ Verified NGO</strong> badge appear on your profile.
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Upload Registration Certificate (PDF/JPG Validation)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) setCertFileName(file.name);
                    }}
                    className="text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-800 hover:file:bg-emerald-100"
                  />
                  <span className="text-xs font-mono text-slate-500 truncate">{certFileName}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Government Registration / Darpan / 12A ID *
                </label>
                <input
                  type="text"
                  required
                  value={govRegistrationId}
                  onChange={(e) => setGovRegistrationId(e.target.value)}
                  placeholder="E.g., KA/2021/0284910"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Organization PAN / 80G Tax Number
                </label>
                <input
                  type="text"
                  value={panNumber}
                  onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                  placeholder="AAATS1234F"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Authorized Person Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={authorizedPersonName}
                  onChange={(e) => setAuthorizedPersonName(e.target.value)}
                  placeholder="E.g., Dr. Ramesh Babu"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Authorized Person Direct Phone *
                </label>
                <input
                  type="tel"
                  required
                  value={authorizedPersonContact}
                  onChange={(e) => setAuthorizedPersonContact(e.target.value)}
                  placeholder="+91 98450 98765"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:border-emerald-700"
                />
              </div>
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Previous Step</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Cancel
            </button>
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={validateAndNext}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg inline-flex items-center gap-1.5"
            >
              <span>Continue to Step {step + 1}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 rounded-lg"
            >
              {isSubmitting ? 'Submitting to Database...' : 'Submit NGO Registration for Verification'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
};
