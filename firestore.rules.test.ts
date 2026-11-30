/**
 * Phase 0: Security Rules Verification Specification (Dirty Dozen Test Suite)
 * Verifies that all 12 adversarial payloads specified in security_spec.md return PERMISSION_DENIED.
 */

export interface DirtyDozenTestCase {
  id: number;
  name: string;
  collection: string;
  docId: string;
  operation: 'create' | 'update' | 'get' | 'list';
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenTestCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on User Profile',
    collection: 'users',
    docId: 'user_B',
    operation: 'create',
    auth: { uid: 'user_A', email: 'a@example.com', email_verified: true },
    payload: { uid: 'user_B', name: 'Spoofer', email: 'a@example.com', phone: '9999999999', role: 'donor', locality: 'Whitefield', preferredCategories: ['Food'] },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Privilege Escalation via Self-Assigned Admin Role',
    collection: 'users',
    docId: 'user_A',
    operation: 'create',
    auth: { uid: 'user_A', email: 'a@example.com', email_verified: true },
    payload: { uid: 'user_A', name: 'Escalator', email: 'a@example.com', phone: '9999999999', role: 'admin', locality: 'Whitefield', preferredCategories: ['Food'] },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Self-Verified NGO Injection',
    collection: 'ngos',
    docId: 'ngo_1',
    operation: 'create',
    auth: { uid: 'user_A', email: 'ngo@example.com', email_verified: true },
    payload: { id: 'ngo_1', ownerId: 'user_A', verificationStatus: 'verified' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Field Injection on NGO Update',
    collection: 'ngos',
    docId: 'ngo_1',
    operation: 'update',
    auth: { uid: 'user_A', email: 'ngo@example.com', email_verified: true },
    payload: { isGovernmentCertified: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Orphaned Requirement Creation',
    collection: 'requirements',
    docId: 'req_1',
    operation: 'create',
    auth: { uid: 'user_A', email: 'ngo@example.com', email_verified: true },
    payload: { id: 'req_1', ngoId: 'non_existent_ngo', ownerId: 'user_A' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Cross-NGO Requirement Hijack',
    collection: 'requirements',
    docId: 'req_2',
    operation: 'create',
    auth: { uid: 'user_A', email: 'a@example.com', email_verified: true },
    payload: { id: 'req_2', ngoId: 'ngo_owned_by_B', ownerId: 'user_A' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Denial-of-Wallet 1MB String Bomb',
    collection: 'requirements',
    docId: 'req_3',
    operation: 'create',
    auth: { uid: 'user_A', email: 'a@example.com', email_verified: true },
    payload: { id: 'req_3', description: 'X'.repeat(5000) },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Unbounded Array Injection',
    collection: 'users',
    docId: 'user_A',
    operation: 'create',
    auth: { uid: 'user_A', email: 'a@example.com', email_verified: true },
    payload: { uid: 'user_A', preferredCategories: Array.from({ length: 25 }, (_, i) => `Cat_${i}`) },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Terminal State Reversal on Completed Donation',
    collection: 'donations',
    docId: 'don_completed_1',
    operation: 'update',
    auth: { uid: 'user_A', email: 'a@example.com', email_verified: true },
    payload: { status: 'Request Submitted' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Unverified Email Write Spoof',
    collection: 'ngos',
    docId: 'ngo_1',
    operation: 'update',
    auth: { uid: 'spoof_admin', email: 'likith.gopal2023@gmail.com', email_verified: false },
    payload: { verificationStatus: 'verified' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'PII Blanket Read Attack',
    collection: 'users',
    docId: 'user_A',
    operation: 'get',
    auth: { uid: 'user_B', email: 'b@example.com', email_verified: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Client-Forged Timestamp Attack',
    collection: 'donations',
    docId: 'don_1',
    operation: 'create',
    auth: { uid: 'user_A', email: 'a@example.com', email_verified: true },
    payload: { id: 'don_1', donorId: 'user_A', createdAt: '2020-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
