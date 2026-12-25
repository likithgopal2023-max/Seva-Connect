import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  limit,
  serverTimestamp,
  getDoc,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  UserProfile,
  NgoProfile,
  Requirement,
  Donation,
  NgoUpdate,
  CommunityCampaign,
  NotificationItem,
  UserRole,
  DonationStatus,
  VerificationStatus,
  LogisticsType,
} from '../types';
import { ADMIN_USER_PROFILE, BENGALURU_IMAGES } from '../data/bengaluruData';

const ADMIN_EMAIL = 'likith.gopal2023@gmail.com';

export interface IssuedNgoCredentials {
  ngoId: string;
  ngoName: string;
  locality: string;
  ngoUsername: string;
  ngoPassword: string;
  approvedAt: string;
}

interface RemoteNgoCredential {
  id: string;
  ngoId: string;
  ownerId: string;
  ngoUsername: string;
  ngoPassword: string;
  approvedAt: string;
}

function toIsoString(val: unknown): string {
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function normalizeNgoDoc(raw: Record<string, unknown>): NgoProfile {
  return {
    ...(raw as unknown as NgoProfile),
    createdAt: toIsoString(raw.createdAt),
    secondaryCategories: Array.isArray(raw.secondaryCategories)
      ? (raw.secondaryCategories as string[])
      : [],
    areasServed: Array.isArray(raw.areasServed)
      ? (raw.areasServed as string[])
      : [String(raw.locality || 'HSR Layout')],
  };
}

function normalizeRequirementDoc(raw: Record<string, unknown>): Requirement {
  return {
    ...(raw as unknown as Requirement),
    createdAt: toIsoString(raw.createdAt),
  };
}

function normalizeUpdateDoc(raw: Record<string, unknown>): NgoUpdate {
  return {
    ...(raw as unknown as NgoUpdate),
    createdAt: toIsoString(raw.createdAt),
  };
}

interface PlatformContextType {
  currentUser: UserProfile | null;
  firebaseUser: FirebaseUser | null;
  isFirebaseAdmin: boolean;
  authReady: boolean;
  selectedLocality: string;
  setSelectedLocality: (loc: string) => void;
  ngos: NgoProfile[];
  verifiedNgos: NgoProfile[];
  requirements: Requirement[];
  verifiedRequirements: Requirement[];
  donations: Donation[];
  updates: NgoUpdate[];
  campaigns: CommunityCampaign[];
  notifications: NotificationItem[];
  favoriteNgoIds: string[];
  registeredDonorsCount: number;
  lastIssuedCredentials: IssuedNgoCredentials | null;
  clearLastIssuedCredentials: () => void;
  loginDonorWithCredentials: (email: string, password: string) => { success: boolean; error?: string };
  loginNgoWithCredentials: (
    username: string,
    password: string
  ) => { success: boolean; error?: string; ngo?: NgoProfile };
  loginAdminWithCredentials: (
    usernameOrEmail: string,
    password: string
  ) => { success: boolean; error?: string };
  loginWithGoogle: (
    intendedRole?: 'donor' | 'ngo' | 'admin',
    locality?: string,
    categories?: string[]
  ) => Promise<UserProfile>;
  registerDonorAccount: (data: {
    name: string;
    email: string;
    phone: string;
    password?: string;
    locality: string;
    preferredCategories: string[];
  }) => void;
  logout: () => Promise<void>;
  toggleFavoriteNgo: (ngoId: string) => void;
  submitDonation: (payload: {
    requirement: Requirement;
    ngo: NgoProfile;
    quantity: number;
    donationType: 'Physical' | 'Financial' | 'Volunteer';
    logisticsType: LogisticsType;
    scheduledDate: string;
    message: string;
  }) => Donation;
  updateDonationStatus: (donationId: string, newStatus: DonationStatus) => void;
  registerNewNgo: (
    ngoData: Omit<NgoProfile, 'id' | 'ownerId' | 'verificationStatus' | 'createdAt'>
  ) => Promise<NgoProfile>;
  updateNgoCategories: (ngoId: string, secondaryCategories: string[]) => Promise<void>;
  addRequirement: (reqData: Omit<Requirement, 'id' | 'ownerId' | 'status' | 'createdAt'>) => Requirement;
  updateRequirementProgress: (reqId: string, quantityReceived: number, status?: 'active' | 'fulfilled') => void;
  postNgoUpdate: (updData: {
    ngoId: string;
    ngoName: string;
    locality: string;
    title: string;
    description: string;
    imageUrl?: string;
  }) => void;
  verifyNgoAsAdmin: (ngoId: string, status: VerificationStatus) => Promise<IssuedNgoCredentials | null>;
  deleteRequirementAsAdmin: (reqId: string) => void;
  contributeToCampaign: (campaignId: string, amount: number) => void;
  createCommunityCampaign: (data: {
    title: string;
    locality: string;
    category: string;
    targetQuantity: number;
    unit: string;
    ngoName: string;
    deadline: string;
  }) => void;
  markAllNotificationsRead: () => void;
  activeNgoForCurrentUser: NgoProfile | null;
}

const STORAGE_KEYS = {
  NGOS: 'seva_clean_ngos_v1',
  REQS: 'seva_clean_reqs_v1',
  DONATIONS: 'seva_clean_donations_v1',
  UPDATES: 'seva_clean_updates_v1',
  CAMPAIGNS: 'seva_clean_campaigns_v1',
  NOTIFS: 'seva_clean_notifs_v1',
  DONORS: 'seva_clean_donors_v1',
  FAVORITES: 'seva_clean_favorites_v1',
};

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const PlatformContext = createContext<PlatformContextType | undefined>(undefined);

export const PlatformProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [selectedLocality, setSelectedLocality] = useState<string>('HSR Layout');

  // Local fallback/optimistic state
  const [localNgos, setLocalNgos] = useState<NgoProfile[]>(() => loadStored<NgoProfile[]>(STORAGE_KEYS.NGOS, []));
  const [localRequirements, setLocalRequirements] = useState<Requirement[]>(() =>
    loadStored<Requirement[]>(STORAGE_KEYS.REQS, [])
  );
  const [donations, setDonations] = useState<Donation[]>(() =>
    loadStored<Donation[]>(STORAGE_KEYS.DONATIONS, [])
  );
  const [localUpdates, setLocalUpdates] = useState<NgoUpdate[]>(() =>
    loadStored<NgoUpdate[]>(STORAGE_KEYS.UPDATES, [])
  );
  const [campaigns, setCampaigns] = useState<CommunityCampaign[]>(() =>
    loadStored<CommunityCampaign[]>(STORAGE_KEYS.CAMPAIGNS, [])
  );
  const [notifications, setNotifications] = useState<NotificationItem[]>(() =>
    loadStored<NotificationItem[]>(STORAGE_KEYS.NOTIFS, [])
  );
  const [favoriteNgoIds, setFavoriteNgoIds] = useState<string[]>(() =>
    loadStored<string[]>(STORAGE_KEYS.FAVORITES, [])
  );
  const [registeredDonors, setRegisteredDonors] = useState<UserProfile[]>(() =>
    loadStored<UserProfile[]>(STORAGE_KEYS.DONORS, [])
  );
  const [lastIssuedCredentials, setLastIssuedCredentials] = useState<IssuedNgoCredentials | null>(null);

  // Live Firestore snapshots separated by scope to prevent stale cross-role overwrites
  const [remoteVerifiedNgos, setRemoteVerifiedNgos] = useState<NgoProfile[]>([]);
  const [remoteOwnedNgos, setRemoteOwnedNgos] = useState<NgoProfile[]>([]);
  const [remoteAdminNgos, setRemoteAdminNgos] = useState<NgoProfile[]>([]);
  const [remoteCredentials, setRemoteCredentials] = useState<Record<string, RemoteNgoCredential>>({});
  const [remoteRequirements, setRemoteRequirements] = useState<Requirement[]>([]);
  const [remoteUpdates, setRemoteUpdates] = useState<NgoUpdate[]>([]);

  const isFirebaseAdmin = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      firebaseUser.email?.toLowerCase() === ADMIN_EMAIL
  );

  // Persist local state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.NGOS, JSON.stringify(localNgos));
    } catch {}
  }, [localNgos]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.REQS, JSON.stringify(localRequirements));
    } catch {}
  }, [localRequirements]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.DONATIONS, JSON.stringify(donations));
    } catch {}
  }, [donations]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.UPDATES, JSON.stringify(localUpdates));
    } catch {}
  }, [localUpdates]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CAMPAIGNS, JSON.stringify(campaigns));
    } catch {}
  }, [campaigns]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.NOTIFS, JSON.stringify(notifications));
    } catch {}
  }, [notifications]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.FAVORITES, JSON.stringify(favoriteNgoIds));
    } catch {}
  }, [favoriteNgoIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.DONORS, JSON.stringify(registeredDonors));
    } catch {}
  }, [registeredDonors]);

  // Unified NGOs list merging local, public verified, owner-scoped, and admin-scoped Firestore docs
  const ngos = useMemo(() => {
    const map = new Map<string, NgoProfile>();
    localNgos.forEach((n) => map.set(n.id, n));
    remoteVerifiedNgos.forEach((n) => map.set(n.id, { ...map.get(n.id), ...n }));
    remoteOwnedNgos.forEach((n) => map.set(n.id, { ...map.get(n.id), ...n }));
    remoteAdminNgos.forEach((n) => map.set(n.id, { ...map.get(n.id), ...n }));

    return Array.from(map.values()).map((ngo) => {
      const cred = remoteCredentials[ngo.id];
      if (!cred) return ngo;
      return {
        ...ngo,
        ngoUsername: cred.ngoUsername || ngo.ngoUsername,
        ngoPassword: cred.ngoPassword || ngo.ngoPassword,
        approvedAt: cred.approvedAt || ngo.approvedAt,
      };
    });
  }, [localNgos, remoteVerifiedNgos, remoteOwnedNgos, remoteAdminNgos, remoteCredentials]);

  const requirements = useMemo(() => {
    const map = new Map<string, Requirement>();
    localRequirements.forEach((r) => map.set(r.id, r));
    remoteRequirements.forEach((r) => map.set(r.id, { ...map.get(r.id), ...r }));
    return Array.from(map.values());
  }, [localRequirements, remoteRequirements]);

  const updates = useMemo(() => {
    const map = new Map<string, NgoUpdate>();
    localUpdates.forEach((u) => map.set(u.id, u));
    remoteUpdates.forEach((u) => map.set(u.id, { ...map.get(u.id), ...u }));
    return Array.from(map.values());
  }, [localUpdates, remoteUpdates]);

  // Strict public visibility: Only Admin-verified NGOs and their requirements are visible to donors/public
  const verifiedNgos = useMemo(
    () => ngos.filter((n) => n.verificationStatus === 'verified'),
    [ngos]
  );

  const verifiedNgoIdSet = useMemo(
    () => new Set(verifiedNgos.map((n) => n.id)),
    [verifiedNgos]
  );

  const verifiedRequirements = useMemo(
    () => requirements.filter((r) => verifiedNgoIdSet.has(r.ngoId)),
    [requirements, verifiedNgoIdSet]
  );

  // Track Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        const isAdminEmail =
          fbUser.emailVerified && fbUser.email?.toLowerCase() === ADMIN_EMAIL;
        try {
          const userDocRef = doc(db, 'users', fbUser.uid);
          const snap = await getDoc(userDocRef);
          if (snap.exists()) {
            const data = snap.data();
            const profile: UserProfile = {
              uid: fbUser.uid,
              name: data.name || fbUser.displayName || 'Bengaluru Citizen',
              email: data.email || fbUser.email || '',
              phone: data.phone || fbUser.phoneNumber || '+91 98450 00000',
              role: isAdminEmail ? 'admin' : ((data.role as UserRole) || 'donor'),
              locality: data.locality || 'HSR Layout',
              preferredCategories: Array.isArray(data.preferredCategories)
                ? data.preferredCategories
                : ['Education', 'Food'],
              createdAt: toIsoString(data.createdAt),
            };
            setCurrentUser(profile);
            setSelectedLocality(profile.locality);
          } else {
            const fallbackProfile: UserProfile = {
              uid: fbUser.uid,
              name: fbUser.displayName || (isAdminEmail ? 'Seva Connect Verification Admin' : 'Bengaluru Citizen'),
              email: fbUser.email || '',
              phone: fbUser.phoneNumber || '+91 98450 00000',
              role: isAdminEmail ? 'admin' : 'donor',
              locality: 'HSR Layout',
              preferredCategories: ['Education', 'Food'],
              createdAt: new Date().toISOString(),
            };
            setCurrentUser(fallbackProfile);
          }
        } catch (err) {
          console.warn('Could not load user doc from Firestore:', err);
          setCurrentUser({
            uid: fbUser.uid,
            name: fbUser.displayName || (isAdminEmail ? 'Seva Connect Verification Admin' : 'Bengaluru Citizen'),
            email: fbUser.email || '',
            phone: fbUser.phoneNumber || '+91 98450 00000',
            role: isAdminEmail ? 'admin' : 'donor',
            locality: 'HSR Layout',
            preferredCategories: ['Education', 'Food'],
            createdAt: new Date().toISOString(),
          });
        }
      } else {
        setRemoteOwnedNgos([]);
        setRemoteAdminNgos([]);
        setRemoteCredentials({});
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Public real-time listeners: verified NGOs, active/fulfilled requirements, and field updates
  useEffect(() => {
    if (!authReady) return;

    const ngosQuery = query(
      collection(db, 'ngos'),
      where('verificationStatus', '==', 'verified'),
      limit(100)
    );
    const unsubNgos = onSnapshot(
      ngosQuery,
      (snap) => {
        const list: NgoProfile[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          if (d && d.id) list.push(normalizeNgoDoc(d));
        });
        setRemoteVerifiedNgos(list);
      },
      (err) => {
        console.warn('Firestore verified ngos listener warning:', err);
      }
    );

    const reqQuery = query(
      collection(db, 'requirements'),
      where('status', 'in', ['active', 'fulfilled']),
      limit(200)
    );
    const unsubReqs = onSnapshot(
      reqQuery,
      (snap) => {
        const list: Requirement[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          if (d && d.id) list.push(normalizeRequirementDoc(d));
        });
        setRemoteRequirements(list);
      },
      (err) => {
        console.warn('Firestore requirements listener warning:', err);
      }
    );

    const updQuery = query(collection(db, 'updates'), limit(50));
    const unsubUpdates = onSnapshot(
      updQuery,
      (snap) => {
        const list: NgoUpdate[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          if (d && d.id) list.push(normalizeUpdateDoc(d));
        });
        setRemoteUpdates(list);
      },
      (err) => {
        console.warn('Firestore updates listener warning:', err);
      }
    );

    return () => {
      unsubNgos();
      unsubReqs();
      unsubUpdates();
    };
  }, [authReady]);

  // Authenticated role-scoped listeners: Admin sees ALL NGOs + credentials; owners see THEIR NGOs + credentials
  const fbUid = firebaseUser?.uid || '';
  const fbEmailVerified = Boolean(firebaseUser?.emailVerified);
  useEffect(() => {
    if (!authReady || !fbUid || !fbEmailVerified) {
      setRemoteOwnedNgos([]);
      setRemoteAdminNgos([]);
      setRemoteCredentials({});
      return;
    }

    if (isFirebaseAdmin) {
      const allNgosQuery = query(collection(db, 'ngos'), limit(200));
      const unsubAllNgos = onSnapshot(
        allNgosQuery,
        (snap) => {
          const list: NgoProfile[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            if (d && d.id) list.push(normalizeNgoDoc(d));
          });
          setRemoteAdminNgos(list);
        },
        (err) => {
          console.warn('Firestore admin ngos listener warning:', err);
        }
      );

      const allCredsQuery = query(collection(db, 'ngoCredentials'), limit(200));
      const unsubAllCreds = onSnapshot(
        allCredsQuery,
        (snap) => {
          const creds: Record<string, RemoteNgoCredential> = {};
          snap.forEach((docSnap) => {
            const d = docSnap.data() as RemoteNgoCredential;
            if (d && d.ngoId) creds[d.ngoId] = d;
          });
          setRemoteCredentials(creds);
        },
        (err) => {
          console.warn('Firestore admin ngoCredentials listener warning:', err);
        }
      );

      return () => {
        unsubAllNgos();
        unsubAllCreds();
      };
    }

    const ownedNgosQuery = query(
      collection(db, 'ngos'),
      where('ownerId', '==', fbUid),
      limit(50)
    );
    const unsubOwned = onSnapshot(
      ownedNgosQuery,
      (snap) => {
        const list: NgoProfile[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          if (d && d.id) list.push(normalizeNgoDoc(d));
        });
        setRemoteOwnedNgos(list);
      },
      (err) => {
        console.warn('Firestore owned ngos listener warning:', err);
      }
    );

    const ownedCredsQuery = query(
      collection(db, 'ngoCredentials'),
      where('ownerId', '==', fbUid),
      limit(50)
    );
    const unsubOwnedCreds = onSnapshot(
      ownedCredsQuery,
      (snap) => {
        const creds: Record<string, RemoteNgoCredential> = {};
        snap.forEach((docSnap) => {
          const d = docSnap.data() as RemoteNgoCredential;
          if (d && d.ngoId) creds[d.ngoId] = d;
        });
        setRemoteCredentials(creds);
      },
      (err) => {
        console.warn('Firestore owned ngoCredentials listener warning:', err);
      }
    );

    return () => {
      unsubOwned();
      unsubOwnedCreds();
    };
  }, [authReady, fbUid, fbEmailVerified, isFirebaseAdmin]);

  const clearLastIssuedCredentials = () => {
    setLastIssuedCredentials(null);
  };

  // Role 1 Login: Donor Login
  const loginDonorWithCredentials = (
    email: string,
    password: string
  ): { success: boolean; error?: string } => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password.trim();
    if (!cleanEmail || !cleanPass) {
      return { success: false, error: 'Please enter both your donor email and password.' };
    }
    const existing = registeredDonors.find((d) => d.email.toLowerCase() === cleanEmail);
    if (!existing) {
      return {
        success: false,
        error: 'No donor account found with this email. Please register a Donor account first or continue with Google Sign-In.',
      };
    }
    if (existing.password && existing.password !== cleanPass) {
      return {
        success: false,
        error: 'Incorrect password for this donor account.',
      };
    }
    setCurrentUser(existing);
    setSelectedLocality(existing.locality);
    return { success: true };
  };

  // Role 2 Login: NGO Login using Admin-issued Unique Username & Password
  const loginNgoWithCredentials = (
    username: string,
    password: string
  ): { success: boolean; error?: string; ngo?: NgoProfile } => {
    const cleanUser = username.trim().toLowerCase();
    const cleanPass = password.trim();
    if (!cleanUser || !cleanPass) {
      return {
        success: false,
        error: 'Please enter the unique NGO Username and Password issued upon Admin approval.',
      };
    }

    const matchedNgo = ngos.find(
      (n) =>
        n.ngoUsername &&
        n.ngoUsername.toLowerCase() === cleanUser &&
        n.ngoPassword === cleanPass
    );

    if (!matchedNgo) {
      const pendingMatch = ngos.find(
        (n) =>
          n.verificationStatus !== 'verified' &&
          (n.contactEmail.toLowerCase() === cleanUser || n.name.toLowerCase().includes(cleanUser))
      );
      if (pendingMatch) {
        return {
          success: false,
          error: `"${pendingMatch.name}" is still pending Admin verification. Unique login credentials are issued only after Admin approval.`,
        };
      }
      return {
        success: false,
        error:
          'Invalid NGO Username or Password. If you registered your NGO with Google, please click "Continue with Google Sign-In" below to access your NGO.',
      };
    }

    if (matchedNgo.verificationStatus !== 'verified') {
      return {
        success: false,
        error: `This NGO (${matchedNgo.name}) is currently "${matchedNgo.verificationStatus}". Admin approval is required before logging in.`,
      };
    }

    const ngoUserProfile: UserProfile = {
      uid: matchedNgo.ownerId,
      name: matchedNgo.authorizedPersonName || matchedNgo.name,
      email: matchedNgo.contactEmail,
      phone: matchedNgo.contactPhone,
      role: 'ngo',
      locality: matchedNgo.locality,
      preferredCategories: [matchedNgo.category],
      ngoId: matchedNgo.id,
      createdAt: matchedNgo.createdAt,
    };

    setCurrentUser(ngoUserProfile);
    setSelectedLocality(matchedNgo.locality);
    return { success: true, ngo: matchedNgo };
  };

  // Role 3 Login: Admin Login
  const loginAdminWithCredentials = (
    usernameOrEmail: string,
    password: string
  ): { success: boolean; error?: string } => {
    const cleanId = usernameOrEmail.trim().toLowerCase();
    const cleanPass = password.trim();
    if (!cleanId || !cleanPass) {
      return {
        success: false,
        error: 'Please enter Admin username/email and password.',
      };
    }
    const validAdminIds = [
      'admin',
      'admin@sevaconnect.org',
      ADMIN_EMAIL,
    ];
    if (!validAdminIds.includes(cleanId) || cleanPass !== 'Admin@123') {
      return {
        success: false,
        error: 'Invalid Admin credentials.',
      };
    }
    setCurrentUser(ADMIN_USER_PROFILE);
    setSelectedLocality(ADMIN_USER_PROFILE.locality);
    return { success: true };
  };

  const loginWithGoogle = async (
    intendedRole: 'donor' | 'ngo' | 'admin' = 'donor',
    locality: string = selectedLocality,
    categories: string[] = ['Education', 'Food', 'Healthcare']
  ): Promise<UserProfile> => {
    let result;
    try {
      result = await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      if (code === 'auth/unauthorized-domain') {
        throw new Error(
          `This published domain (${host}) is not authorized for Google Sign-In yet. Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains, then try again.`
        );
      }
      if (code === 'auth/popup-blocked') {
        throw new Error(
          'Your browser blocked the Google Sign-In popup. Please allow popups for this website in your browser address bar and try again.'
        );
      }
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        throw new Error('Google Sign-In popup was closed before finishing. Please try again.');
      }
      if (code === 'auth/operation-not-allowed') {
        throw new Error(
          'Google Sign-In is not enabled for this Firebase project. Enable Google under Firebase Console → Authentication → Sign-in method.'
        );
      }
      if (code === 'auth/network-request-failed') {
        throw new Error('Network error during Google Sign-In. Please check your connection and try again.');
      }
      throw err instanceof Error ? err : new Error('Google Sign-In failed. Please try again.');
    }

    const fbUser = result.user;
    const isAdminEmail =
      fbUser.emailVerified && fbUser.email?.toLowerCase() === ADMIN_EMAIL;
    const storedRole: 'donor' | 'ngo' = intendedRole === 'ngo' ? 'ngo' : 'donor';

    const userDocRef = doc(db, 'users', fbUser.uid);
    let existingRole: UserRole = storedRole;
    try {
      const snap = await getDoc(userDocRef);
      if (!snap.exists()) {
        const cleanLocality = (locality || 'HSR Layout').trim().slice(0, 80) || 'HSR Layout';
        const cleanEmail = (fbUser.email || 'user@sevaconnect.org').trim().slice(0, 150);
        const cleanPhone = (fbUser.phoneNumber || '+91 98450 12345').trim().slice(0, 20);
        const sanitizedPayload = {
          uid: fbUser.uid,
          name: ((fbUser.displayName || 'Bengaluru Citizen').trim() || 'Bengaluru Citizen').slice(0, 100),
          email: cleanEmail.length >= 3 ? cleanEmail : 'user@sevaconnect.org',
          phone: cleanPhone.length >= 5 ? cleanPhone : '+91 98450 12345',
          role: storedRole,
          locality: cleanLocality,
          preferredCategories: (categories.length > 0 ? categories : ['Education', 'Food'])
            .slice(0, 10)
            .map((c) => c.slice(0, 40)),
          createdAt: serverTimestamp(),
        };
        await setDoc(userDocRef, sanitizedPayload);
      } else {
        const existingData = snap.data();
        existingRole = (existingData.role as UserRole) || storedRole;
        if (intendedRole === 'ngo' && existingRole !== 'ngo' && !isAdminEmail) {
          existingRole = 'ngo';
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${fbUser.uid}`);
    }

    const finalRole: UserRole = isAdminEmail
      ? 'admin'
      : intendedRole === 'ngo'
      ? 'ngo'
      : existingRole;

    const newProfile: UserProfile = {
      uid: fbUser.uid,
      name: fbUser.displayName || 'Bengaluru Citizen',
      email: fbUser.email || '',
      phone: fbUser.phoneNumber || '+91 98450 12345',
      role: finalRole,
      locality,
      preferredCategories: categories.slice(0, 10),
      createdAt: new Date().toISOString(),
    };
    setCurrentUser(newProfile);
    setSelectedLocality(locality);
    return newProfile;
  };

  const registerDonorAccount = (data: {
    name: string;
    email: string;
    phone: string;
    password?: string;
    locality: string;
    preferredCategories: string[];
  }) => {
    const newDonor: UserProfile = {
      uid: `donor_${Date.now()}`,
      name: data.name.trim().slice(0, 100),
      email: data.email.trim().slice(0, 150),
      phone: data.phone.trim().slice(0, 20),
      password: data.password,
      role: 'donor',
      locality: data.locality,
      preferredCategories:
        data.preferredCategories.length > 0
          ? data.preferredCategories.slice(0, 10)
          : ['Food', 'Education'],
      createdAt: new Date().toISOString(),
    };
    setRegisteredDonors((prev) => [newDonor, ...prev]);
    setCurrentUser(newDonor);
    setSelectedLocality(data.locality);
  };

  const logout = async () => {
    if (firebaseUser) {
      await firebaseSignOut(auth);
    }
    setCurrentUser(null);
    setRemoteOwnedNgos([]);
    setRemoteAdminNgos([]);
    setRemoteCredentials({});
  };

  const toggleFavoriteNgo = (ngoId: string) => {
    setFavoriteNgoIds((prev) =>
      prev.includes(ngoId) ? prev.filter((id) => id !== ngoId) : [...prev, ngoId]
    );
  };

  const submitDonation = (payload: {
    requirement: Requirement;
    ngo: NgoProfile;
    quantity: number;
    donationType: 'Physical' | 'Financial' | 'Volunteer';
    logisticsType: LogisticsType;
    scheduledDate: string;
    message: string;
  }): Donation => {
    const codeNumber = Math.floor(100000 + Math.random() * 900000);
    const donationId = `don_${Date.now()}`;
    const donorUid = firebaseUser?.uid || currentUser?.uid || `donor_${Date.now()}`;
    const donorName = currentUser?.name || firebaseUser?.displayName || 'Bengaluru Citizen Donor';

    const newDonation: Donation = {
      id: donationId,
      donationCode: `DON-${codeNumber}`,
      donorId: donorUid,
      donorName: donorName.slice(0, 100),
      ngoId: payload.ngo.id,
      ngoOwnerId: payload.ngo.ownerId,
      ngoName: payload.ngo.name.slice(0, 140),
      locality: payload.ngo.locality.slice(0, 80),
      requirementId: payload.requirement.id,
      requirementTitle: payload.requirement.title.slice(0, 140),
      category: payload.requirement.category.slice(0, 60),
      quantity: Math.max(1, Math.round(payload.quantity)),
      unit: payload.requirement.unit.slice(0, 30),
      donationType: payload.donationType,
      logisticsType: payload.logisticsType,
      scheduledDate: payload.scheduledDate.slice(0, 40),
      message: (payload.message || 'Supporting local community need via Seva Connect.').slice(0, 400),
      status: payload.donationType === 'Financial' ? 'Completed' : 'Request Submitted',
      impactSummary: `Contributed ${payload.quantity} ${payload.requirement.unit} toward "${payload.requirement.title}" in ${payload.ngo.locality}.`,
      createdAt: new Date().toISOString(),
    };

    setDonations((prev) => [newDonation, ...prev]);

    if (firebaseUser && firebaseUser.emailVerified) {
      setDoc(doc(db, 'donations', donationId), {
        id: donationId,
        donationCode: newDonation.donationCode,
        donorId: firebaseUser.uid,
        donorName: newDonation.donorName,
        ngoId: newDonation.ngoId,
        ngoOwnerId: newDonation.ngoOwnerId,
        ngoName: newDonation.ngoName,
        locality: newDonation.locality,
        requirementId: newDonation.requirementId,
        requirementTitle: newDonation.requirementTitle,
        category: newDonation.category,
        quantity: newDonation.quantity,
        unit: newDonation.unit,
        donationType: newDonation.donationType,
        logisticsType: newDonation.logisticsType,
        scheduledDate: newDonation.scheduledDate,
        message: newDonation.message,
        status: 'Request Submitted',
        createdAt: serverTimestamp(),
      }).catch((err) => console.warn('Could not sync donation to Firestore:', err));
    }

    setLocalRequirements((prev) => {
      const exists = prev.some((r) => r.id === payload.requirement.id);
      const base = exists ? prev : [payload.requirement, ...prev];
      return base.map((req) => {
        if (req.id !== payload.requirement.id) return req;
        const updatedReceived = Math.min(req.quantityNeeded, req.quantityReceived + payload.quantity);
        const isNowFulfilled = updatedReceived >= req.quantityNeeded;
        return {
          ...req,
          quantityReceived: updatedReceived,
          status: isNowFulfilled ? 'fulfilled' : req.status,
        };
      });
    });

    const donorNotif: NotificationItem = {
      id: `notif_${Date.now()}_d`,
      userId: donorUid,
      title: `Donation Registered (${newDonation.donationCode})`,
      message: `Your contribution of ${payload.quantity} ${payload.requirement.unit} for ${payload.ngo.name} (${payload.ngo.locality}) has been logged.`,
      type: 'donation',
      read: false,
      createdAt: new Date().toISOString(),
    };
    const ngoNotif: NotificationItem = {
      id: `notif_${Date.now()}_n`,
      userId: payload.ngo.ownerId,
      title: `New ${payload.donationType} Support from ${donorName}`,
      message: `${donorName} pledged ${payload.quantity} ${payload.requirement.unit} for "${payload.requirement.title}" (${newDonation.donationCode}).`,
      type: payload.donationType === 'Volunteer' ? 'volunteer' : 'donation',
      read: false,
      createdAt: new Date().toISOString(),
    };
    setNotifications((prev) => [donorNotif, ngoNotif, ...prev]);

    return newDonation;
  };

  const updateDonationStatus = (donationId: string, newStatus: DonationStatus) => {
    setDonations((prev) =>
      prev.map((don) => (don.id === donationId ? { ...don, status: newStatus } : don))
    );
    const target = donations.find((d) => d.id === donationId);
    if (target) {
      const statusNotif: NotificationItem = {
        id: `notif_${Date.now()}`,
        userId: target.donorId,
        title: `Donation ${target.donationCode}: ${newStatus}`,
        message: `${target.ngoName} updated your donation for "${target.requirementTitle}" to "${newStatus}".`,
        type: newStatus === 'Completed' ? 'fulfilled' : 'donation',
        read: false,
        createdAt: new Date().toISOString(),
      };
      setNotifications((prev) => [statusNotif, ...prev]);
    }
  };

  const registerNewNgo = async (
    ngoData: Omit<NgoProfile, 'id' | 'ownerId' | 'verificationStatus' | 'createdAt'>
  ): Promise<NgoProfile> => {
    const newId = `ngo_${Date.now()}`;
    const ownerUid = firebaseUser?.uid || `ngo_owner_${Date.now()}`;
    const secondaryCategories = Array.from(
      new Set((ngoData.secondaryCategories || []).filter((c) => c && c !== ngoData.category))
    )
      .slice(0, 12)
      .map((c) => c.slice(0, 60));

    const createdNgo: NgoProfile = {
      ...ngoData,
      secondaryCategories,
      id: newId,
      ownerId: ownerUid,
      verificationStatus: 'pending',
      createdAt: new Date().toISOString(),
    };

    // Always persist to shared Firestore database when authenticated via Google
    if (firebaseUser && firebaseUser.emailVerified) {
      const docRef = doc(db, 'ngos', newId);
      const areasServed = (
        createdNgo.areasServed && createdNgo.areasServed.length > 0
          ? createdNgo.areasServed
          : [createdNgo.locality || 'HSR Layout']
      )
        .slice(0, 10)
        .map((a) => a.slice(0, 80));

      const firestorePayload = {
        id: newId,
        ownerId: firebaseUser.uid,
        name: (createdNgo.name.trim() || 'Bengaluru NGO').slice(0, 140),
        description: (
          createdNgo.description.trim() ||
          createdNgo.mission.trim() ||
          'Registered NGO serving Bengaluru communities.'
        ).slice(0, 1000),
        mission: (
          createdNgo.mission.trim() ||
          createdNgo.description.trim() ||
          'Local community impact'
        ).slice(0, 600),
        vision: (createdNgo.vision.trim() || 'Local community impact').slice(0, 600),
        category: (createdNgo.category.trim() || 'Education').slice(0, 60),
        secondaryCategories,
        foundedYear: Math.min(2030, Math.max(1900, Math.round(Number(createdNgo.foundedYear) || 2020))),
        registrationNumber: (createdNgo.registrationNumber.trim() || 'REG-BLR').slice(0, 80),
        govRegistrationId: (createdNgo.govRegistrationId || '').slice(0, 80),
        panNumber: (createdNgo.panNumber || '').slice(0, 30),
        verificationStatus: 'pending',
        zone: (createdNgo.zone || 'South').slice(0, 60),
        locality: (createdNgo.locality.trim() || 'HSR Layout').slice(0, 80),
        address: (createdNgo.address.trim() || createdNgo.locality.trim() || 'Bengaluru').slice(0, 300),
        pincode: (createdNgo.pincode.trim() || '560001').slice(0, 12),
        landmark: (createdNgo.landmark || '').slice(0, 120),
        latitude: Number.isFinite(Number(createdNgo.latitude)) ? Number(createdNgo.latitude) : 12.9352,
        longitude: Number.isFinite(Number(createdNgo.longitude)) ? Number(createdNgo.longitude) : 77.6245,
        contactEmail: (createdNgo.contactEmail.trim() || 'contact@sevaconnect.org').slice(0, 150),
        contactPhone: (createdNgo.contactPhone.trim() || '+91 98450 00000').slice(0, 25),
        website: (createdNgo.website || '').slice(0, 200),
        areasServed,
        beneficiariesCount: Math.max(0, Math.min(10000000, Math.round(Number(createdNgo.beneficiariesCount) || 100))),
        currentActivities: (createdNgo.currentActivities || '').slice(0, 600),
        workingHours: (createdNgo.workingHours || 'Mon-Sat 9AM-6PM').slice(0, 100),
        authorizedPersonName: (createdNgo.authorizedPersonName || 'Coordinator').slice(0, 100),
        authorizedPersonContact: (createdNgo.authorizedPersonContact || '').slice(0, 25),
        logoUrl: (createdNgo.logoUrl || BENGALURU_IMAGES.hero).slice(0, 300),
        coverImageUrl: (createdNgo.coverImageUrl || createdNgo.logoUrl || BENGALURU_IMAGES.hero).slice(0, 300),
        createdAt: serverTimestamp(),
      };

      try {
        await setDoc(docRef, firestorePayload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `ngos/${newId}`);
      }
    }

    setLocalNgos((prev) => [createdNgo, ...prev]);

    const adminNotif: NotificationItem = {
      id: `notif_${Date.now()}_adm`,
      userId: ADMIN_USER_PROFILE.uid,
      title: `New NGO Pending Verification: ${createdNgo.name}`,
      message: `${createdNgo.name} (${createdNgo.locality}) submitted registration documents. Approve in Admin Panel to generate unique NGO login credentials.`,
      type: 'requirement',
      read: false,
      createdAt: new Date().toISOString(),
    };
    setNotifications((prev) => [adminNotif, ...prev]);

    return createdNgo;
  };

  const updateNgoCategories = async (ngoId: string, secondaryCategories: string[]) => {
    const targetNgo = ngos.find((n) => n.id === ngoId);
    if (!targetNgo) return;
    const cleanSecondary = Array.from(
      new Set(secondaryCategories.filter((c) => c && c !== targetNgo.category))
    )
      .slice(0, 12)
      .map((c) => c.slice(0, 60));

    setLocalNgos((prev) => {
      const exists = prev.some((n) => n.id === ngoId);
      const base = exists ? prev : [targetNgo, ...prev];
      return base.map((ngo) =>
        ngo.id === ngoId ? { ...ngo, secondaryCategories: cleanSecondary } : ngo
      );
    });

    if (
      firebaseUser &&
      firebaseUser.emailVerified &&
      (isFirebaseAdmin || targetNgo.ownerId === firebaseUser.uid)
    ) {
      try {
        await updateDoc(doc(db, 'ngos', ngoId), {
          secondaryCategories: cleanSecondary,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `ngos/${ngoId}`);
      }
    }
  };

  const addRequirement = (
    reqData: Omit<Requirement, 'id' | 'ownerId' | 'status' | 'createdAt'>
  ): Requirement => {
    const newId = `req_${Date.now()}`;
    const parentNgo = ngos.find((n) => n.id === reqData.ngoId);
    const ownerUid = firebaseUser?.uid || parentNgo?.ownerId || currentUser?.uid || `ngo_owner_${Date.now()}`;
    const resolvedCategory = reqData.category || parentNgo?.category || 'Education';
    const nextStatus: 'active' | 'fulfilled' =
      reqData.quantityReceived >= reqData.quantityNeeded ? 'fulfilled' : 'active';

    const createdReq: Requirement = {
      ...reqData,
      category: resolvedCategory,
      id: newId,
      ownerId: ownerUid,
      status: nextStatus,
      createdAt: new Date().toISOString(),
    };

    setLocalRequirements((prev) => [createdReq, ...prev]);

    // Persist requirement to Firestore when signed in via Google as the NGO owner
    if (
      firebaseUser &&
      firebaseUser.emailVerified &&
      parentNgo &&
      parentNgo.ownerId === firebaseUser.uid
    ) {
      setDoc(doc(db, 'requirements', newId), {
        id: newId,
        ngoId: createdReq.ngoId,
        ownerId: firebaseUser.uid,
        ngoName: (createdReq.ngoName || parentNgo.name).slice(0, 140),
        locality: (createdReq.locality || parentNgo.locality).slice(0, 80),
        title: (createdReq.title.trim() || 'Community Requirement').slice(0, 140),
        category: resolvedCategory.slice(0, 60),
        description: (createdReq.description.trim() || createdReq.title.trim() || 'Support needed').slice(0, 800),
        quantityNeeded: Math.max(1, Math.round(Number(createdReq.quantityNeeded) || 1)),
        quantityReceived: Math.max(0, Math.round(Number(createdReq.quantityReceived) || 0)),
        unit: (createdReq.unit.trim() || 'units').slice(0, 30),
        deadline: (createdReq.deadline.trim() || '20 Dec 2026').slice(0, 40),
        estimatedValue: Math.max(0, Math.round(Number(createdReq.estimatedValue) || 0)),
        preferredDonationType: createdReq.preferredDonationType || 'Physical',
        status: nextStatus,
        photoUrl: (createdReq.photoUrl || BENGALURU_IMAGES.education).slice(0, 300),
        instructions: (createdReq.instructions || '').slice(0, 400),
        createdAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `requirements/${newId}`));
    }

    // Ensure the requirement's category is also recorded in the NGO's selected categories if not already present
    if (parentNgo) {
      const existingCats = [parentNgo.category, ...(parentNgo.secondaryCategories || [])];
      if (!existingCats.some((c) => c.toLowerCase() === resolvedCategory.toLowerCase())) {
        void updateNgoCategories(parentNgo.id, [...(parentNgo.secondaryCategories || []), resolvedCategory]);
      }
    }

    if (favoriteNgoIds.includes(reqData.ngoId)) {
      const notif: NotificationItem = {
        id: `notif_${Date.now()}`,
        userId: currentUser?.uid || 'all',
        title: `New Need from Saved NGO: ${reqData.ngoName}`,
        message: `${reqData.ngoName} (${reqData.locality}) published "${reqData.title}" (${reqData.quantityNeeded} ${reqData.unit}) under ${resolvedCategory}.`,
        type: 'requirement',
        read: false,
        createdAt: new Date().toISOString(),
      };
      setNotifications((prev) => [notif, ...prev]);
    }

    return createdReq;
  };

  const updateRequirementProgress = (
    reqId: string,
    quantityReceived: number,
    status?: 'active' | 'fulfilled'
  ) => {
    const target = requirements.find((r) => r.id === reqId);
    if (!target) return;
    const clampedReceived = Math.max(0, Math.min(target.quantityNeeded, Math.round(quantityReceived)));
    const nextStatus = status || (clampedReceived >= target.quantityNeeded ? 'fulfilled' : 'active');

    setLocalRequirements((prev) => {
      const exists = prev.some((r) => r.id === reqId);
      const base = exists ? prev : [target, ...prev];
      return base.map((r) =>
        r.id === reqId
          ? { ...r, quantityReceived: clampedReceived, status: nextStatus }
          : r
      );
    });

    if (
      firebaseUser &&
      firebaseUser.emailVerified &&
      (isFirebaseAdmin || target.ownerId === firebaseUser.uid)
    ) {
      updateDoc(doc(db, 'requirements', reqId), {
        quantityReceived: clampedReceived,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      }).catch((err) => console.warn('Could not update requirement progress in Firestore:', err));
    }
  };

  const postNgoUpdate = (updData: {
    ngoId: string;
    ngoName: string;
    locality: string;
    title: string;
    description: string;
    imageUrl?: string;
  }) => {
    const newId = `upd_${Date.now()}`;
    const parentNgo = ngos.find((n) => n.id === updData.ngoId);
    const ownerUid = firebaseUser?.uid || parentNgo?.ownerId || currentUser?.uid || `ngo_owner_${Date.now()}`;
    const newUpdate: NgoUpdate = {
      id: newId,
      ngoId: updData.ngoId,
      ownerId: ownerUid,
      ngoName: updData.ngoName.slice(0, 140),
      locality: updData.locality.slice(0, 80),
      title: updData.title.slice(0, 140),
      description: updData.description.slice(0, 800),
      imageUrl: (updData.imageUrl || BENGALURU_IMAGES.education).slice(0, 300),
      dateLabel: new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      createdAt: new Date().toISOString(),
    };
    setLocalUpdates((prev) => [newUpdate, ...prev]);

    if (
      firebaseUser &&
      firebaseUser.emailVerified &&
      parentNgo &&
      parentNgo.ownerId === firebaseUser.uid
    ) {
      setDoc(doc(db, 'updates', newId), {
        id: newId,
        ngoId: newUpdate.ngoId,
        ownerId: firebaseUser.uid,
        ngoName: newUpdate.ngoName,
        locality: newUpdate.locality,
        title: newUpdate.title,
        description: newUpdate.description,
        imageUrl: newUpdate.imageUrl,
        dateLabel: newUpdate.dateLabel,
        createdAt: serverTimestamp(),
      }).catch((err) => console.warn('Could not save NGO update to Firestore:', err));
    }
  };

  // Admin Approval updates Firestore & generates isolated unique username & password for the NGO
  const verifyNgoAsAdmin = async (
    ngoId: string,
    status: VerificationStatus
  ): Promise<IssuedNgoCredentials | null> => {
    const targetNgo = ngos.find((n) => n.id === ngoId);
    if (!targetNgo) return null;

    if (status === 'verified') {
      const locSlug = targetNgo.locality
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 8);
      const nameSlug = targetNgo.name
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 6);
      const randDigits = Math.floor(100 + Math.random() * 900);
      const passDigits = Math.floor(1000 + Math.random() * 9000);

      const ngoUsername =
        targetNgo.ngoUsername || `ngo_${nameSlug}_${locSlug}_${randDigits}`;
      const ngoPassword = targetNgo.ngoPassword || `Seva#${passDigits}`;
      const approvedAt = new Date().toISOString();

      const issued: IssuedNgoCredentials = {
        ngoId: targetNgo.id,
        ngoName: targetNgo.name,
        locality: targetNgo.locality,
        ngoUsername,
        ngoPassword,
        approvedAt,
      };

      if (isFirebaseAdmin) {
        try {
          await updateDoc(doc(db, 'ngos', ngoId), {
            verificationStatus: 'verified',
            ngoUsername,
            approvedAt,
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(db, 'ngoCredentials', ngoId), {
            id: ngoId,
            ngoId,
            ownerId: targetNgo.ownerId,
            ngoUsername,
            ngoPassword,
            approvedAt,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `ngos/${ngoId}`);
        }
      }

      setLocalNgos((prev) => {
        const exists = prev.some((n) => n.id === ngoId);
        const base = exists ? prev : [targetNgo, ...prev];
        return base.map((ngo) =>
          ngo.id === ngoId
            ? {
                ...ngo,
                verificationStatus: 'verified',
                ngoUsername,
                ngoPassword,
                approvedAt,
              }
            : ngo
        );
      });

      setLastIssuedCredentials(issued);

      const credNotif: NotificationItem = {
        id: `notif_${Date.now()}_cred`,
        userId: targetNgo.ownerId,
        title: `NGO Approved & Credentials Issued: ${targetNgo.name}`,
        message: `Admin approved ${targetNgo.name} (${targetNgo.locality}). Unique Username: ${ngoUsername} | Password: ${ngoPassword}.`,
        type: 'fulfilled',
        read: false,
        createdAt: approvedAt,
      };
      setNotifications((prev) => [credNotif, ...prev]);

      return issued;
    } else {
      if (isFirebaseAdmin) {
        try {
          await updateDoc(doc(db, 'ngos', ngoId), {
            verificationStatus: status,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `ngos/${ngoId}`);
        }
      }

      setLocalNgos((prev) => {
        const exists = prev.some((n) => n.id === ngoId);
        const base = exists ? prev : [targetNgo, ...prev];
        return base.map((ngo) =>
          ngo.id === ngoId ? { ...ngo, verificationStatus: status } : ngo
        );
      });
      return null;
    }
  };

  const deleteRequirementAsAdmin = (reqId: string) => {
    setLocalRequirements((prev) => prev.filter((r) => r.id !== reqId));
    if (isFirebaseAdmin) {
      deleteDoc(doc(db, 'requirements', reqId)).catch((err) =>
        console.warn('Could not delete requirement from Firestore:', err)
      );
    }
  };

  const contributeToCampaign = (campaignId: string, amount: number) => {
    setCampaigns((prev) =>
      prev.map((c) => {
        if (c.id !== campaignId) return c;
        const nextCollected = Math.min(c.targetQuantity, c.collectedQuantity + amount);
        return {
          ...c,
          collectedQuantity: nextCollected,
          participantsCount: c.participantsCount + 1,
          status: nextCollected >= c.targetQuantity ? 'completed' : c.status,
        };
      })
    );
  };

  const createCommunityCampaign = (data: {
    title: string;
    locality: string;
    category: string;
    targetQuantity: number;
    unit: string;
    ngoName: string;
    deadline: string;
  }) => {
    const newCamp: CommunityCampaign = {
      id: `camp_${Date.now()}`,
      creatorId: currentUser?.uid || `donor_${Date.now()}`,
      creatorName: currentUser?.name || 'Bengaluru Citizen Collective',
      title: data.title.slice(0, 140),
      locality: data.locality,
      category: data.category,
      targetQuantity: Math.max(1, data.targetQuantity),
      collectedQuantity: 0,
      unit: data.unit.slice(0, 30),
      ngoName: data.ngoName,
      deadline: data.deadline,
      status: 'active',
      participantsCount: 1,
      createdAt: new Date().toISOString(),
    };
    setCampaigns((prev) => [newCamp, ...prev]);
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const activeNgoForCurrentUser = useMemo(() => {
    if (!currentUser) return null;
    if (currentUser.ngoId) {
      const found = ngos.find((n) => n.id === currentUser.ngoId);
      if (found) return found;
    }
    const owned = ngos.find((n) => n.ownerId === currentUser.uid);
    if (owned) return owned;
    if (firebaseUser) {
      const fbOwned = ngos.find((n) => n.ownerId === firebaseUser.uid);
      if (fbOwned) return fbOwned;
    }
    return null;
  }, [currentUser, firebaseUser, ngos]);

  return (
    <PlatformContext.Provider
      value={{
        currentUser,
        firebaseUser,
        isFirebaseAdmin,
        authReady,
        selectedLocality,
        setSelectedLocality,
        ngos,
        verifiedNgos,
        requirements,
        verifiedRequirements,
        donations,
        updates,
        campaigns,
        notifications,
        favoriteNgoIds,
        registeredDonorsCount: registeredDonors.length,
        lastIssuedCredentials,
        clearLastIssuedCredentials,
        loginDonorWithCredentials,
        loginNgoWithCredentials,
        loginAdminWithCredentials,
        loginWithGoogle,
        registerDonorAccount,
        logout,
        toggleFavoriteNgo,
        submitDonation,
        updateDonationStatus,
        registerNewNgo,
        updateNgoCategories,
        addRequirement,
        updateRequirementProgress,
        postNgoUpdate,
        verifyNgoAsAdmin,
        deleteRequirementAsAdmin,
        contributeToCampaign,
        createCommunityCampaign,
        markAllNotificationsRead,
        activeNgoForCurrentUser,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
};

export const usePlatform = (): PlatformContextType => {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error('usePlatform must be used within a PlatformProvider');
  return ctx;
};
