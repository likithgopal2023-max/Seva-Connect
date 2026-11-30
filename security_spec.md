# Seva Connect – Payload-First Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity & Self-Role Protection (`users`)**: A user profile `/users/{userId}` can only be created or read by `request.auth.uid == userId` (or an admin). The `role` field can only be `'donor'` or `'ngo'` (never `'admin'`), and `createdAt` must equal `request.time`.
2. **NGO Verification Gate (`ngos`)**: Any authenticated user registering an NGO must set `ownerId == request.auth.uid` and `verificationStatus == 'pending'`. Only an admin (`isAdmin()`) can transition `verificationStatus` to `'verified'` or `'rejected'`.
3. **Relational Ownership (`requirements`, `updates`)**: A requirement or update can only be created if `exists(/databases/$(database)/documents/ngos/$(incoming().ngoId))` is true and `get(/databases/$(database)/documents/ngos/$(incoming().ngoId)).data.ownerId == request.auth.uid` (or `isAdmin()`).
4. **Donation Terminal State & Query Isolation (`donations`)**: Once a donation reaches `status == 'Completed'`, it is locked from further client mutations unless `isAdmin()`. List queries on `/donations` must satisfy `resource.data.donorId == request.auth.uid || resource.data.ngoOwnerId == request.auth.uid || resource.data.status == 'Completed' || isAdmin()`.
5. **Strict PII & Notification Isolation (`users`, `favorites`, `notifications`)**: No blanket `isSignedIn()` reads. Only the document owner (`uid`/`donorId`/`userId == request.auth.uid`) or `isAdmin()` can read or list records.

## 2. The "Dirty Dozen" Payloads

1. **Payload 1 (Identity Spoofing on User Profile)**: Authenticated user `user_A` attempts to create `/users/user_B` with `uid: "user_B"`. -> `PERMISSION_DENIED`
2. **Payload 2 (Privilege Escalation via Self-Assigned Admin Role)**: User creates `/users/user_A` with `role: "admin"`. -> `PERMISSION_DENIED`
3. **Payload 3 (Self-Verified NGO Injection)**: NGO owner creates `/ngos/ngo_1` with `verificationStatus: "verified"`. -> `PERMISSION_DENIED`
4. **Payload 4 (Shadow Field Injection on NGO Update)**: NGO owner updates `/ngos/ngo_1` adding ghost key `isGovernmentCertified: true`. -> `PERMISSION_DENIED`
5. **Payload 5 (Orphaned Requirement Creation)**: User creates `/requirements/req_1` referencing a non-existent `ngoId: "fake_ngo_999"`. -> `PERMISSION_DENIED`
6. **Payload 6 (Cross-NGO Requirement Hijack)**: NGO owner `user_A` creates a requirement under `ngo_B` owned by `user_B`. -> `PERMISSION_DENIED`
7. **Payload 7 (Denial-of-Wallet 1MB String Bomb)**: User sends a 5,000-character string in `description` or `id` on `/requirements/req_1`. -> `PERMISSION_DENIED`
8. **Payload 8 (Unbounded Array Injection)**: User submits 25 items in `preferredCategories` on `/users/user_A` (exceeding max 10). -> `PERMISSION_DENIED`
9. **Payload 9 (Terminal State Reversal on Completed Donation)**: Donor or NGO attempts to update `/donations/don_1` after `status == "Completed"`. -> `PERMISSION_DENIED`
10. **Payload 10 (Unverified Email Write Spoof)**: Authenticated token with `email: "likith.gopal2023@gmail.com"` but `email_verified: false` attempts admin NGO verification update. -> `PERMISSION_DENIED`
11. **Payload 11 (PII Blanket Read Attack)**: User `user_B` attempts `get` or `list` on `/users/user_A`. -> `PERMISSION_DENIED`
12. **Payload 12 (Client-Forged Timestamp Attack)**: User creates `/donations/don_1` with `createdAt` set to a past timestamp instead of `request.time`. -> `PERMISSION_DENIED`
