import { BengaluruLocalityInfo, UserProfile } from '../types';

export const BENGALURU_IMAGES = {
  hero: '/src/assets/images/hero_bengaluru_community_1795845272513.jpg',
  education: '/src/assets/images/ngo_education_drive_1795845271892.jpg',
  food: '/src/assets/images/ngo_food_relief_1795845273430.jpg',
  healthcare: '/src/assets/images/ngo_healthcare_camp_1795845276770.jpg',
};

export const NGO_CATEGORIES = [
  'Food',
  'Education',
  'Healthcare',
  'Clothing',
  'Shelter',
  'Child Welfare',
  'Elderly Care',
  'Animal Welfare',
  'Environment',
  'Women Empowerment',
  'Disability Support',
  'Other',
] as const;

export const DONOR_PREFERENCE_CATEGORIES = [
  'Food',
  'Clothing',
  'Education',
  'Healthcare',
  'Financial',
  'Electronics',
  'Books',
  'Furniture',
  'Volunteer',
  'Other',
] as const;

export const BENGALURU_LOCALITIES: BengaluruLocalityInfo[] = [
  { name: 'Whitefield', zone: 'East', pincode: '560066', latitude: 12.9698, longitude: 77.7500, neighbors: ['Mahadevapura', 'Marathahalli', 'KR Puram', 'Bellandur'] },
  { name: 'Electronic City', zone: 'South', pincode: '560100', latitude: 12.8452, longitude: 77.6602, neighbors: ['Bommasandra', 'Bommanahalli', 'HSR Layout', 'Sarjapur'] },
  { name: 'Koramangala', zone: 'South', pincode: '560034', latitude: 12.9352, longitude: 77.6245, neighbors: ['HSR Layout', 'BTM Layout', 'Indiranagar', 'Jayanagar', 'Bellandur'] },
  { name: 'Indiranagar', zone: 'East', pincode: '560038', latitude: 12.9784, longitude: 77.6408, neighbors: ['CV Raman Nagar', 'Koramangala', 'Shivajinagar', 'Frazer Town', 'Mahadevapura'] },
  { name: 'Jayanagar', zone: 'South', pincode: '560041', latitude: 12.9308, longitude: 77.5838, neighbors: ['JP Nagar', 'Banashankari', 'Basavanagudi', 'BTM Layout', 'Koramangala'] },
  { name: 'JP Nagar', zone: 'South', pincode: '560078', latitude: 12.9063, longitude: 77.5857, neighbors: ['Jayanagar', 'Banashankari', 'BTM Layout', 'Bommanahalli'] },
  { name: 'Banashankari', zone: 'South', pincode: '560070', latitude: 12.9255, longitude: 77.5468, neighbors: ['Jayanagar', 'JP Nagar', 'Basavanagudi', 'Kengeri', 'Vijayanagar'] },
  { name: 'Rajajinagar', zone: 'West', pincode: '560010', latitude: 12.9982, longitude: 77.5530, neighbors: ['Malleshwaram', 'Yeshwanthpur', 'Vijayanagar', 'Peenya'] },
  { name: 'Malleshwaram', zone: 'North', pincode: '560003', latitude: 13.0031, longitude: 77.5643, neighbors: ['Rajajinagar', 'Yeshwanthpur', 'Hebbal', 'Shivajinagar', 'RT Nagar'] },
  { name: 'Yeshwanthpur', zone: 'North', pincode: '560022', latitude: 13.0285, longitude: 77.5409, neighbors: ['Malleshwaram', 'Rajajinagar', 'Peenya', 'Hebbal'] },
  { name: 'Hebbal', zone: 'North', pincode: '560024', latitude: 13.0354, longitude: 77.5988, neighbors: ['RT Nagar', 'Malleshwaram', 'Yeshwanthpur', 'Devanahalli'] },
  { name: 'HSR Layout', zone: 'South', pincode: '560102', latitude: 12.9121, longitude: 77.6446, neighbors: ['Koramangala', 'BTM Layout', 'Bommanahalli', 'Bellandur', 'Sarjapur'] },
  { name: 'Marathahalli', zone: 'East', pincode: '560037', latitude: 12.9569, longitude: 77.7011, neighbors: ['Whitefield', 'Bellandur', 'Mahadevapura', 'CV Raman Nagar'] },
  { name: 'Bellandur', zone: 'East', pincode: '560103', latitude: 12.9304, longitude: 77.6784, neighbors: ['HSR Layout', 'Sarjapur', 'Marathahalli', 'Koramangala'] },
  { name: 'Sarjapur', zone: 'East', pincode: '562125', latitude: 12.8615, longitude: 77.7870, neighbors: ['Bellandur', 'HSR Layout', 'Electronic City', 'Whitefield'] },
  { name: 'Vijayanagar', zone: 'West', pincode: '560040', latitude: 12.9719, longitude: 77.5327, neighbors: ['Rajajinagar', 'Nagarbhavi', 'Banashankari', 'Kengeri'] },
  { name: 'Kengeri', zone: 'West', pincode: '560060', latitude: 12.9077, longitude: 77.4854, neighbors: ['Nagarbhavi', 'Banashankari', 'Vijayanagar'] },
  { name: 'Shivajinagar', zone: 'Central', pincode: '560051', latitude: 12.9857, longitude: 77.6057, neighbors: ['Frazer Town', 'Indiranagar', 'Malleshwaram', 'RT Nagar'] },
  { name: 'Frazer Town', zone: 'Central', pincode: '560005', latitude: 12.9970, longitude: 77.6144, neighbors: ['Shivajinagar', 'Indiranagar', 'RT Nagar', 'CV Raman Nagar'] },
  { name: 'BTM Layout', zone: 'South', pincode: '560076', latitude: 12.9166, longitude: 77.6101, neighbors: ['HSR Layout', 'Koramangala', 'Jayanagar', 'JP Nagar', 'Bommanahalli'] },
  { name: 'Mahadevapura', zone: 'East', pincode: '560048', latitude: 12.9918, longitude: 77.6959, neighbors: ['Whitefield', 'KR Puram', 'Marathahalli', 'CV Raman Nagar'] },
  { name: 'KR Puram', zone: 'East', pincode: '560036', latitude: 13.0040, longitude: 77.6946, neighbors: ['Mahadevapura', 'Whitefield', 'CV Raman Nagar'] },
  { name: 'Bommanahalli', zone: 'South', pincode: '560068', latitude: 12.9029, longitude: 77.6242, neighbors: ['HSR Layout', 'BTM Layout', 'Electronic City', 'JP Nagar'] },
  { name: 'RT Nagar', zone: 'North', pincode: '560032', latitude: 13.0213, longitude: 77.5949, neighbors: ['Hebbal', 'Malleshwaram', 'Frazer Town', 'Shivajinagar'] },
  { name: 'Basavanagudi', zone: 'South', pincode: '560004', latitude: 12.9406, longitude: 77.5738, neighbors: ['Jayanagar', 'Banashankari', 'Vijayanagar'] },
  { name: 'Nagarbhavi', zone: 'West', pincode: '560072', latitude: 12.9614, longitude: 77.5091, neighbors: ['Vijayanagar', 'Kengeri', 'Rajajinagar'] },
  { name: 'Peenya', zone: 'West', pincode: '560058', latitude: 13.0306, longitude: 77.5231, neighbors: ['Yeshwanthpur', 'Rajajinagar', 'Nagarbhavi'] },
  { name: 'CV Raman Nagar', zone: 'East', pincode: '560093', latitude: 12.9855, longitude: 77.6639, neighbors: ['Indiranagar', 'Mahadevapura', 'KR Puram', 'Marathahalli'] },
  { name: 'Bommasandra', zone: 'South', pincode: '560099', latitude: 12.8162, longitude: 77.6908, neighbors: ['Electronic City', 'Sarjapur', 'Bommanahalli'] },
  { name: 'Devanahalli', zone: 'North', pincode: '562110', latitude: 13.2466, longitude: 77.7118, neighbors: ['Hebbal', 'RT Nagar', 'KR Puram'] },
];

export function getLocalityInfo(name: string): BengaluruLocalityInfo {
  return (
    BENGALURU_LOCALITIES.find((l) => l.name.toLowerCase() === name.toLowerCase()) ||
    BENGALURU_LOCALITIES[11]
  );
}

export function getDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const dist = R * c;
  return Math.round(dist * 10) / 10;
}

export function getLocalityDistanceKm(localityA: string, localityB: string): number {
  if (!localityA || !localityB) return 0;
  if (localityA.toLowerCase() === localityB.toLowerCase()) return 0.8;
  const infoA = getLocalityInfo(localityA);
  const infoB = getLocalityInfo(localityB);
  return getDistanceKm(infoA.latitude, infoA.longitude, infoB.latitude, infoB.longitude);
}

export const ADMIN_USER_PROFILE: UserProfile = {
  uid: 'admin_authority_uid',
  name: 'Seva Connect Verification Admin',
  email: 'admin@sevaconnect.org',
  phone: '+91 80 2233 4455',
  role: 'admin',
  locality: 'Indiranagar',
  preferredCategories: ['Food', 'Education', 'Healthcare'],
  createdAt: '2026-01-15T08:00:00Z',
};
