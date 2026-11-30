# BolASHA Security Specification

## 1. Data Invariants
1. **Identity Integrity**: A worker can only create `patients`, `visits`, and `followups` where `workerId == request.auth.uid`.
2. **Self-Role Escalation Prevention**: A standard user creating `/users/{uid}` can only set `role == 'asha'` unless verified as the bootstrapped supervisor/admin. Users cannot alter their own `role` after creation.
3. **Explicit Worker & Patient Consent Lock**: A `VisitRecord` cannot be created unless `workerConfirmed == true` and `consentConfirmed == true`.
4. **Parent Existence**: Every `VisitRecord` and `FollowUp` must reference an existing `Patient` document in `/patients/{patientId}`.
5. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time`.
6. **Supervisor-Only Review & Rule Mutation**: Only supervisors (`isSupervisor()`) can modify `reviewStatus`, `reviewedBy`, `reviewNotes` on `/visits/{visitId}` or mutate `/alertRules/{ruleId}`.
7. **Strict Query Scoping**: `allow list` rules explicitly verify `resource.data.workerId == request.auth.uid || isBootstrappedAdmin()` without performing `get()`/`exists()` inside list rules.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Shadow Field Injection on User**: `{ uid: "u1", ..., role: "asha", isAdmin: true }` -> `PERMISSION_DENIED`
2. **Self-Assigned Supervisor Role**: `{ uid: "u2", email: "worker@example.com", role: "supervisor", ... }` -> `PERMISSION_DENIED`
3. **Unverified Email Write**: Authenticated user with `email_verified: false` creating patient -> `PERMISSION_DENIED`
4. **Spoofed Worker ID on Patient**: `{ workerId: "other-worker", ... }` -> `PERMISSION_DENIED`
5. **Orphaned Visit Record**: Visit referencing non-existent `patientId: "fake-id"` -> `PERMISSION_DENIED`
6. **Unconfirmed Visit Save**: Visit with `workerConfirmed: false` or `consentConfirmed: false` -> `PERMISSION_DENIED`
7. **Forged Client Timestamp**: Visit with `createdAt: "2025-01-01T00:00:00Z"` instead of `request.time` -> `PERMISSION_DENIED`
8. **Oversized ID Poisoning**: Document ID > 128 chars or containing `/` or spaces -> `PERMISSION_DENIED`
9. **Oversized Transcript Payload**: Visit with `transcript` > 4000 chars -> `PERMISSION_DENIED`
10. **Worker Updating Supervisor Review Status**: Worker attempting `update({ reviewStatus: "reviewed" })` on visit -> `PERMISSION_DENIED`
11. **Terminal State Bypass on FollowUp**: Worker modifying a `completed` follow-up back to `pending` -> `PERMISSION_DENIED`
12. **Blanket List Scraping**: Non-supervisor attempting to list all visits without matching `workerId == request.auth.uid` -> `PERMISSION_DENIED`
