export type UserRole = 'donor' | 'ngo' | 'admin';

export type VerificationStatus = 'pending' | 'verified' | 'rejected';

export type UrgencyLevel = 'Critical' | 'Urgent' | 'High' | 'Medium' | 'Low';

export type DonationType = 'Physical' | 'Financial' | 'Volunteer';

export type LogisticsType = 'Pickup' | 'Drop-off' | 'Online Financial Transfer' | 'On-site Volunteer';

export type DonationStatus =
  | 'Request Submitted'
  | 'NGO Accepted'
  | 'Scheduled'
  | 'Donated'
  | 'Received'
  | 'Completed';

export interface BengaluruLocalityInfo {
  name: string;
  zone: 'East' | 'South' | 'Central' | 'North' | 'West';
  pincode: string;
  latitude: number;
  longitude: number;
  neighbors: string[];
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone: string;
  password?: string;
  role: UserRole;
  locality: string;
  preferredCategories: string[];
  ngoId?: string;
  createdAt: string;
}

export interface NgoProfile {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  mission: string;
  vision: string;
  category: string;
  secondaryCategories?: string[];
  foundedYear: number;
  registrationNumber: string;
  govRegistrationId?: string;
  panNumber?: string;
  verificationStatus: VerificationStatus;
  zone: string;
  locality: string;
  address: string;
  pincode: string;
  landmark: string;
  latitude: number;
  longitude: number;
  contactEmail: string;
  contactPhone: string;
  website: string;
  areasServed: string[];
  beneficiariesCount: number;
  currentActivities?: string;
  workingHours: string;
  authorizedPersonName: string;
  authorizedPersonContact?: string;
  ngoUsername?: string;
  ngoPassword?: string;
  approvedAt?: string;
  logoUrl: string;
  coverImageUrl?: string;
  createdAt: string;
}

export interface Requirement {
  id: string;
  ngoId: string;
  ownerId: string;
  ngoName: string;
  locality: string;
  title: string;
  category: string;
  description: string;
  quantityNeeded: number;
  quantityReceived: number;
  unit: string;
  priority?: UrgencyLevel;
  deadline: string;
  estimatedValue: number;
  preferredDonationType: 'Physical' | 'Financial' | 'Volunteer' | 'Any';
  status: 'active' | 'fulfilled';
  photoUrl: string;
  instructions: string;
  createdAt: string;
}

export interface Donation {
  id: string;
  donationCode: string;
  donorId: string;
  donorName: string;
  ngoId: string;
  ngoOwnerId: string;
  ngoName: string;
  locality: string;
  requirementId: string;
  requirementTitle: string;
  category: string;
  quantity: number;
  unit: string;
  donationType: DonationType;
  logisticsType: LogisticsType;
  scheduledDate: string;
  message: string;
  status: DonationStatus;
  impactSummary?: string;
  createdAt: string;
}

export interface NgoUpdate {
  id: string;
  ngoId: string;
  ownerId: string;
  ngoName: string;
  locality: string;
  title: string;
  description: string;
  imageUrl: string;
  dateLabel: string;
  createdAt: string;
}

export interface CommunityCampaign {
  id: string;
  creatorId: string;
  creatorName: string;
  title: string;
  locality: string;
  category: string;
  targetQuantity: number;
  collectedQuantity: number;
  unit: string;
  ngoName: string;
  deadline: string;
  status: 'active' | 'completed';
  participantsCount: number;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'requirement' | 'donation' | 'fulfilled' | 'volunteer';
  read: boolean;
  createdAt: string;
}
