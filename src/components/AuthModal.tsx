import React, { useState } from 'react';
import {
  X,
  UserCheck,
  Building2,
  ShieldCheck,
  Check,
  KeyRound,
  Lock,
  ArrowRight,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import {
  BENGALURU_LOCALITIES,
  DONOR_PREFERENCE_CATEGORIES,
} from '../data/bengaluruData';

interface AuthModalProps {
  onClose: () => void;
  onSuccessNavigate: (destination: 'dashboard' | 'register-ngo') => void;
  initialRoleTab?: 'donor' | 'ngo' | 'admin';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  onClose,
  onSuccessNavigate,
  initialRoleTab = 'donor',
}) => {
  const {
    loginDonorWithCredentials,
    loginNgoWithCredentials,
    loginAdminWithCredentials,
    loginWithGoogle,
    registerDonorAccount,
    selectedLocality,
    ngos,
  } = usePlatform();

  // 3 Distinct Login Portals: Donor | NGO | Admin
  const [roleTab, setRoleTab] = useState<'donor' | 'ngo' | 'admin'>(initialRoleTab);
  const [donorMode, setDonorMode] = useState<'login' | 'register'>('login');

  // Donor Login State
  const [donorLoginEmail, setDonorLoginEmail] = useState('');
  const [donorLoginPassword, setDonorLoginPassword] = useState('');

  // Donor Registration State
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [locality, setLocality] = useState(selectedLocality || 'HSR Layout');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([
    'Food',
    'Education',
    'Books',
  ]);

  // NGO Login State (Admin-issued Unique Username & Password)
  const [ngoUsername, setNgoUsername] = useState('');
  const [ngoPassword, setNgoPassword] = useState('');

  // Admin Login State
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  const [authError, setAuthError] = useState('');

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleDonorLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const res = loginDonorWithCredentials(donorLoginEmail, donorLoginPassword);
    if (!res.success) {
      setAuthError(res.error || 'Could not sign in as Donor.');
      return;
    }
    onClose();
    onSuccessNavigate('dashboard');
  };

  const handleDonorRegistration = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!fullName.trim() || !email.trim() || !phone.trim() || !password.trim()) {
      setAuthError('Please fill in your name, email, phone number, and password.');
      return;
    }
    registerDonorAccount({
      name: fullName,
      email,
      phone,
      password,
      locality,
      preferredCategories: selectedCategories,
    });
    onClose();
    onSuccessNavigate('dashboard');
  };

  const handleNgoLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const res = loginNgoWithCredentials(ngoUsername, ngoPassword);
    if (!res.success) {
      setAuthError(
        res.error ||
          'Invalid NGO credentials. Ensure the NGO has been approved by Admin first.'
      );
      return;
    }
    onClose();
    onSuccessNavigate('dashboard');
  };

  const handleAdminLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const res = loginAdminWithCredentials(adminUsername, adminPassword);
    if (!res.success) {
      setAuthError(res.error || 'Invalid Admin credentials.');
      return;
    }
    onClose();
    onSuccessNavigate('dashboard');
  };

  const handleGoogleSignIn = async (role: 'donor' | 'ngo' | 'admin') => {
    setAuthError('');
    try {
      const profile = await loginWithGoogle(role, locality, selectedCategories);
      onClose();
      if (role === 'ngo') {
        const hasOwnedNgo = ngos.some((n) => n.ownerId === profile.uid);
        onSuccessNavigate(hasOwnedNgo ? 'dashboard' : 'register-ngo');
      } else {
        onSuccessNavigate('dashboard');
      }
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Google Sign-In popup was closed.'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 shadow-xl relative my-8 space-y-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close login modal"
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 rounded-lg"
        >
          <X className="w-5 h-5" />
        </button>

        <div>
          <p className="text-xs font-semibold text-emerald-800">
            Seva Connect · Role Authentication
          </p>
          <h2 className="text-xl font-bold text-slate-900 mt-0.5">
            Select Your Login Portal
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Separate authentication portals for Donors, Admin-Approved NGOs, and Platform Admins.
          </p>
        </div>

        {/* 3 Distinct Role Login Tabs: 1. Donor | 2. NGO | 3. Admin */}
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setRoleTab('donor');
              setAuthError('');
            }}
            className={`py-2.5 px-2 text-xs font-semibold rounded-md transition-colors flex items-center justify-center gap-1.5 ${
              roleTab === 'donor'
                ? 'bg-white text-emerald-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Donor Login</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setRoleTab('ngo');
              setAuthError('');
            }}
            className={`py-2.5 px-2 text-xs font-semibold rounded-md transition-colors flex items-center justify-center gap-1.5 ${
              roleTab === 'ngo'
                ? 'bg-white text-sky-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 shrink-0" />
            <span>NGO Login</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setRoleTab('admin');
              setAuthError('');
            }}
            className={`py-2.5 px-2 text-xs font-semibold rounded-md transition-colors flex items-center justify-center gap-1.5 ${
              roleTab === 'admin'
                ? 'bg-white text-amber-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Admin Login</span>
          </button>
        </div>

        {authError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 font-medium">
            {authError}
          </div>
        )}

        {/* =================================================================
            PORTAL 1: DONOR LOGIN & REGISTRATION
        ================================================================= */}
        {roleTab === 'donor' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <span className="text-xs font-bold text-slate-900">
                {donorMode === 'login' ? 'Donor Sign In' : 'Create New Donor Account'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setDonorMode((m) => (m === 'login' ? 'register' : 'login'));
                  setAuthError('');
                }}
                className="text-xs font-semibold text-emerald-800 hover:underline"
              >
                {donorMode === 'login'
                  ? 'New Donor? Register Account →'
                  : 'Already have an account? Sign In →'}
              </button>
            </div>

            {donorMode === 'login' ? (
              <form onSubmit={handleDonorLoginSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Donor Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={donorLoginEmail}
                    onChange={(e) => setDonorLoginEmail(e.target.value)}
                    placeholder="Enter your registered email"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1">
                    Password *
                  </label>
                  <input
                    type="password"
                    required
                    value={donorLoginPassword}
                    onChange={(e) => setDonorLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors"
                >
                  Sign In as Donor
                </button>

                <div className="pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleGoogleSignIn('donor')}
                    className="w-full py-2 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
                  >
                    Continue with Google Sign-In
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleDonorRegistration} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter your full name"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Phone Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98450 00000"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Password *
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a password"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Bengaluru Locality *
                    </label>
                    <select
                      value={locality}
                      onChange={(e) => setLocality(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {BENGALURU_LOCALITIES.map((loc) => (
                        <option key={loc.name} value={loc.name}>
                          {loc.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Preferred Donation Categories
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {DONOR_PREFERENCE_CATEGORIES.map((cat) => {
                      const active = selectedCategories.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => toggleCategory(cat)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors inline-flex items-center gap-1 ${
                            active
                              ? 'bg-emerald-800 text-white border-emerald-800'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          {active && <Check className="w-3 h-3" />}
                          <span>{cat}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors"
                >
                  Create Donor Profile
                </button>
              </form>
            )}
          </div>
        )}

        {/* =================================================================
            PORTAL 2: NGO LOGIN (Unique Username & Password Issued by Admin)
        ================================================================= */}
        {roleTab === 'ngo' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-lg bg-sky-50 border border-sky-200 text-xs text-sky-950 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-sky-800" />
                <span>NGO Credential Login</span>
              </div>
              <p className="text-sky-900 leading-relaxed">
                Enter the <strong>unique NGO Username and Password</strong> generated when the Admin approved your NGO registration.
              </p>
            </div>

            <form onSubmit={handleNgoLoginSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Unique NGO Username *
                </label>
                <input
                  type="text"
                  required
                  value={ngoUsername}
                  onChange={(e) => setNgoUsername(e.target.value)}
                  placeholder="Enter your Admin-issued NGO username"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Unique NGO Password *
                </label>
                <input
                  type="password"
                  required
                  value={ngoPassword}
                  onChange={(e) => setNgoPassword(e.target.value)}
                  placeholder="Enter your Admin-issued NGO password"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:border-emerald-700"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors"
              >
                Sign In to NGO Dashboard
              </button>
            </form>

            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <button
                type="button"
                onClick={() => handleGoogleSignIn('ngo')}
                className="w-full py-2 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
              >
                Continue with Google Sign-In (View / Register NGO)
              </button>
              <p className="text-[11px] text-slate-500 text-center">
                Use Google Sign-In to submit your NGO to the live directory or check your pending/approved NGO status.
              </p>
            </div>

            <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-600">Haven’t registered your NGO yet?</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSuccessNavigate('register-ngo');
                }}
                className="font-semibold text-emerald-800 hover:underline inline-flex items-center gap-1"
              >
                <span>Register Your NGO</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* =================================================================
            PORTAL 3: ADMIN LOGIN (Verify NGOs & Generate NGO Credentials)
        ================================================================= */}
        {roleTab === 'admin' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-amber-800" />
                <span>Platform Admin Portal</span>
              </div>
              <p className="text-amber-900 leading-relaxed">
                Sign in as Admin to verify registered NGO applications and generate their unique NGO Username and Password.
              </p>
            </div>

            <form onSubmit={handleAdminLoginSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Admin Username or Email *
                </label>
                <input
                  type="text"
                  required
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                  placeholder="Enter Admin username or email"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Admin Password *
                </label>
                <input
                  type="password"
                  required
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Enter Admin password"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:border-emerald-700"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
              >
                Sign In to Admin Panel
              </button>
            </form>

            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <button
                type="button"
                onClick={() => handleGoogleSignIn('admin')}
                className="w-full py-2 px-3 text-xs font-semibold text-slate-800 bg-amber-50 border border-amber-300 hover:bg-amber-100 rounded-lg"
              >
                Continue with Google Sign-In (Admin Live Sync)
              </button>
              <p className="text-[11px] text-slate-500 text-center">
                Sign in with your verified Admin Google account to view and approve pending NGOs across all devices.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
