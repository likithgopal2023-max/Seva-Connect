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
  onSnapshot,
  query,
  where,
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

export interface IssuedNgoCredentials {
  ngoId: string;
  ngoName: string;
  locality: string;
  ngoUsername: string;
  ngoPassword: string;
  approvedAt: string;
}

interface PlatformContextType {
  currentUser: UserProfile | null;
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
  loginWithGoogle: (intendedRole?: 'donor' | 'ngo', locality?: string, categories?: string[]) => Promise<void>;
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
  ) => NgoProfile;
  updateNgoCategories: (ngoId: string, secondaryCategories: string[]) => void;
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
  verifyNgoAsAdmin: (ngoId: string, status: VerificationStatus) => IssuedNgoCredentials | null;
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

  // Clean state with zero pre-populated demo NGOs or verified NGOs
  const [ngos, setNgos] = useState<NgoProfile[]>(() => loadStored<NgoProfile[]>(STORAGE_KEYS.NGOS, []));
  const [requirements, setRequirements] = useState<Requirement[]>(() =>
    loadStored<Requirement[]>(STORAGE_KEYS.REQS, [])
  );
  const [donations, setDonations] = useState<Donation[]>(() =>
    loadStored<Donation[]>(STORAGE_KEYS.DONATIONS, [])
  );
  const [updates, setUpdates] = useState<NgoUpdate[]>(() =>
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

  // Persist user-created state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.NGOS, JSON.stringify(ngos));
    } catch {}
  }, [ngos]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.REQS, JSON.stringify(requirements));
    } catch {}
  }, [requirements]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.DONATIONS, JSON.stringify(donations));
    } catch {}
  }, [donations]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.UPDATES, JSON.stringify(updates));
    } catch {}
  }, [updates]);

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
        try {
          const userDocRef = doc(db, 'users', fbUser.uid);
          const snap = await getDoc(userDocRef);
          if (snap.exists()) {
            const data = snap.data();
            const profile: UserProfile = {
              uid: fbUser.uid,
              name: data.name || fbUser.displayName || 'Bengaluru Citizen',
              email: data.email || fbUser.email || '',
              phone: data.phone || '+91 98450 00000',
              role: fbUser.email === 'likith.gopal2023@gmail.com' ? 'admin' : (data.role as UserRole) || 'donor',
              locality: data.locality || 'HSR Layout',
              preferredCategories: Array.isArray(data.preferredCategories)
                ? data.preferredCategories
                : ['Education', 'Food'],
              createdAt: new Date().toISOString(),
            };
            setCurrentUser(profile);
            setSelectedLocality(profile.locality);
          }
        } catch (err) {
          console.warn('Could not load user doc from Firestore:', err);
        }
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Listen to verified NGOs and active requirements from Firestore
  useEffect(() => {
    if (!authReady) return;

    const ngosQuery = query(collection(db, 'ngos'), where('verificationStatus', '==', 'verified'));
    const unsubNgos = onSnapshot(
      ngosQuery,
      (snap) => {
        const remoteNgos: NgoProfile[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data() as NgoProfile;
          if (d && d.id) remoteNgos.push(d);
        });
        if (remoteNgos.length > 0) {
          setNgos((prev) => {
            const map = new Map(prev.map((item) => [item.id, item]));
            remoteNgos.forEach((item) => map.set(item.id, item));
            return Array.from(map.values());
          });
        }
      },
      (err) => {
        console.warn('Firestore ngos listener warning:', err);
      }
    );

    const reqQuery = query(collection(db, 'requirements'), where('status', 'in', ['active', 'fulfilled']));
    const unsubReqs = onSnapshot(
      reqQuery,
      (snap) => {
        const remoteReqs: Requirement[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data() as Requirement;
          if (d && d.id) remoteReqs.push(d);
        });
        if (remoteReqs.length > 0) {
          setRequirements((prev) => {
            const map = new Map(prev.map((item) => [item.id, item]));
            remoteReqs.forEach((item) => map.set(item.id, item));
            return Array.from(map.values());
          });
        }
      },
      (err) => {
        console.warn('Firestore requirements listener warning:', err);
      }
    );

    return () => {
      unsubNgos();
      unsubReqs();
    };
  }, [authReady]);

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
        error: 'No donor account found with this email. Please register a Donor account first.',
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
          'Invalid NGO Username or Password. Please ensure your NGO has been registered and approved by the Admin.',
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
      'likith.gopal2023@gmail.com',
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
    intendedRole: 'donor' | 'ngo' = 'donor',
    locality: string = selectedLocality,
    categories: string[] = ['Education', 'Food', 'Healthcare']
  ) => {
    const result = await signInWithPopup(auth, googleProvider);
    const fbUser = result.user;
    const userDocRef = doc(db, 'users', fbUser.uid);
    let existingRole: UserRole = intendedRole;
    try {
      const snap = await getDoc(userDocRef);
      if (!snap.exists()) {
        const sanitizedPayload = {
          uid: fbUser.uid,
          name: (fbUser.displayName || 'Bengaluru Donor').slice(0, 100),
          email: (fbUser.email || 'user@sevaconnect.org').slice(0, 150),
          phone: (fbUser.phoneNumber || '+91 98450 12345').slice(0, 20),
          role: intendedRole,
          locality: locality.slice(0, 80),
          preferredCategories: categories.slice(0, 10).map((c) => c.slice(0, 40)),
          createdAt: serverTimestamp(),
        };
        await setDoc(userDocRef, sanitizedPayload);
      } else {
        existingRole = (snap.data().role as UserRole) || intendedRole;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${fbUser.uid}`);
    }

    const finalRole: UserRole =
      fbUser.email === 'likith.gopal2023@gmail.com' ? 'admin' : existingRole;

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
    const donorUid = currentUser?.uid || `donor_${Date.now()}`;
    const donorName = currentUser?.name || 'Bengaluru Citizen Donor';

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

    setRequirements((prev) =>
      prev.map((req) => {
        if (req.id !== payload.requirement.id) return req;
        const updatedReceived = Math.min(req.quantityNeeded, req.quantityReceived + payload.quantity);
        const isNowFulfilled = updatedReceived >= req.quantityNeeded;
        return {
          ...req,
          quantityReceived: updatedReceived,
          status: isNowFulfilled ? 'fulfilled' : req.status,
        };
      })
    );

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

  const registerNewNgo = (
    ngoData: Omit<NgoProfile, 'id' | 'ownerId' | 'verificationStatus' | 'createdAt'>
  ): NgoProfile => {
    const newId = `ngo_${Date.now()}`;
    const ownerUid = firebaseUser?.uid || `ngo_owner_${Date.now()}`;
    const createdNgo: NgoProfile = {
      ...ngoData,
      id: newId,
      ownerId: ownerUid,
      verificationStatus: 'pending',
      createdAt: new Date().toISOString(),
    };

    setNgos((prev) => [createdNgo, ...prev]);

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

    if (firebaseUser && firebaseUser.emailVerified) {
      const docRef = doc(db, 'ngos', newId);
      setDoc(docRef, {
        id: newId,
        ownerId: firebaseUser.uid,
        name: (createdNgo.name.trim() || 'Bengaluru NGO').slice(0, 140),
        description: (createdNgo.description.trim() || createdNgo.mission.trim() || 'Registered NGO serving Bengaluru communities.').slice(0, 1000),
        mission: (createdNgo.mission.trim() || createdNgo.description.trim() || 'Local community impact').slice(0, 600),
        vision: (createdNgo.vision.trim() || 'Local community impact').slice(0, 600),
        category: (createdNgo.category.trim() || 'Education').slice(0, 60),
        foundedYear: Math.min(2030, Math.max(1900, Math.round(createdNgo.foundedYear || 2020))),
        registrationNumber: (createdNgo.registrationNumber.trim() || 'REG-BLR').slice(0, 80),
        verificationStatus: 'pending',
        zone: (createdNgo.zone || 'South').slice(0, 60),
        locality: (createdNgo.locality.trim() || 'HSR Layout').slice(0, 80),
        address: (createdNgo.address.trim() || createdNgo.locality.trim() || 'Bengaluru').slice(0, 300),
        pincode: (createdNgo.pincode.trim() || '560001').slice(0, 12),
        landmark: (createdNgo.landmark || '').slice(0, 120),
        latitude: Number(createdNgo.latitude) || 12.9352,
        longitude: Number(createdNgo.longitude) || 77.6245,
        contactEmail: (createdNgo.contactEmail.trim() || 'contact@sevaconnect.org').slice(0, 150),
        contactPhone: (createdNgo.contactPhone.trim() || '+91 98450 00000').slice(0, 25),
        website: (createdNgo.website || '').slice(0, 200),
        areasServed: (createdNgo.areasServed && createdNgo.areasServed.length > 0 ? createdNgo.areasServed : [createdNgo.locality || 'HSR Layout']).slice(0, 10),
        beneficiariesCount: Math.max(0, Math.round(createdNgo.beneficiariesCount || 100)),
        workingHours: (createdNgo.workingHours || 'Mon-Sat 9AM-6PM').slice(0, 100),
        authorizedPersonName: (createdNgo.authorizedPersonName || 'Coordinator').slice(0, 100),
        logoUrl: (createdNgo.logoUrl || BENGALURU_IMAGES.hero).slice(0, 300),
        createdAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `ngos/${newId}`));
    }

    return createdNgo;
  };

  const updateNgoCategories = (ngoId: string, secondaryCategories: string[]) => {
    setNgos((prev) =>
      prev.map((ngo) => {
        if (ngo.id !== ngoId) return ngo;
        const cleanSecondary = Array.from(
          new Set(secondaryCategories.filter((c) => c && c !== ngo.category))
        );
        return {
          ...ngo,
          secondaryCategories: cleanSecondary,
        };
      })
    );
  };

  const addRequirement = (
    reqData: Omit<Requirement, 'id' | 'ownerId' | 'status' | 'createdAt'>
  ): Requirement => {
    const newId = `req_${Date.now()}`;
    const ownerUid = currentUser?.uid || `ngo_owner_${Date.now()}`;
    const parentNgo = ngos.find((n) => n.id === reqData.ngoId);
    const resolvedCategory = reqData.category || parentNgo?.category || 'Education';
    const createdReq: Requirement = {
      ...reqData,
      category: resolvedCategory,
      id: newId,
      ownerId: ownerUid,
      status: reqData.quantityReceived >= reqData.quantityNeeded ? 'fulfilled' : 'active',
      createdAt: new Date().toISOString(),
    };

    setRequirements((prev) => [createdReq, ...prev]);

    // Ensure the requirement's category is also recorded in the NGO's selected categories if not already present
    if (parentNgo) {
      const existingCats = [parentNgo.category, ...(parentNgo.secondaryCategories || [])];
      if (!existingCats.some((c) => c.toLowerCase() === resolvedCategory.toLowerCase())) {
        updateNgoCategories(parentNgo.id, [...(parentNgo.secondaryCategories || []), resolvedCategory]);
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
    setRequirements((prev) =>
      prev.map((r) => {
        if (r.id !== reqId) return r;
        const clampedReceived = Math.max(0, Math.min(r.quantityNeeded, quantityReceived));
        const nextStatus = status || (clampedReceived >= r.quantityNeeded ? 'fulfilled' : 'active');
        return {
          ...r,
          quantityReceived: clampedReceived,
          status: nextStatus,
        };
      })
    );
  };

  const postNgoUpdate = (updData: {
    ngoId: string;
    ngoName: string;
    locality: string;
    title: string;
    description: string;
    imageUrl?: string;
  }) => {
    const newUpdate: NgoUpdate = {
      id: `upd_${Date.now()}`,
      ngoId: updData.ngoId,
      ownerId: currentUser?.uid || `ngo_owner_${Date.now()}`,
      ngoName: updData.ngoName,
      locality: updData.locality,
      title: updData.title.slice(0, 140),
      description: updData.description.slice(0, 800),
      imageUrl: updData.imageUrl || BENGALURU_IMAGES.education,
      dateLabel: new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      createdAt: new Date().toISOString(),
    };
    setUpdates((prev) => [newUpdate, ...prev]);
  };

  // Admin Approval generates unique username & password for the NGO
  const verifyNgoAsAdmin = (
    ngoId: string,
    status: VerificationStatus
  ): IssuedNgoCredentials | null => {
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

      setNgos((prev) =>
        prev.map((ngo) =>
          ngo.id === ngoId
            ? {
                ...ngo,
                verificationStatus: 'verified',
                ngoUsername,
                ngoPassword,
                approvedAt,
              }
            : ngo
        )
      );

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
      setNgos((prev) =>
        prev.map((ngo) =>
          ngo.id === ngoId ? { ...ngo, verificationStatus: status } : ngo
        )
      );
      return null;
    }
  };

  const deleteRequirementAsAdmin = (reqId: string) => {
    setRequirements((prev) => prev.filter((r) => r.id !== reqId));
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
    return owned || null;
  }, [currentUser, ngos]);

  return (
    <PlatformContext.Provider
      value={{
        currentUser,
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
