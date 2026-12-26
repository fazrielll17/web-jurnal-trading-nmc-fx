# NMC FX Trading Journal — Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Ownership Isolation (PII Protection)**: A `UserProfile` document at `/users/{userId}` contains private account data (`email`) and trading preferences. Only the authenticated, verified owner (`request.auth.uid == userId`) can read, create, or update their profile. Cross-user reads and collection listing are strictly forbidden.
2. **Master Gate on Trades Subcollection**: Every `TradeEntry` at `/users/{userId}/trades/{tradeId}` belongs to an existing parent `UserProfile` at `/users/{userId}`. Only the owner (`request.auth.uid == userId && resource.data.ownerId == request.auth.uid`) can list, read, create, update, or delete their trades.
3. **Strict Schema & Size Bounds**: Every string field has enforced `minLength` / `maxLength` matching `firebase-blueprint.json`. Document IDs match `^[a-zA-Z0-9_\-]+$` with length <= 128. Shadow fields are rejected via `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` on update.
4. **Immutable Ownership & Temporal Integrity**: `uid`, `ownerId`, and `createdAt` cannot be modified after creation. `createdAt` and `updatedAt` must strictly equal `request.time` (server timestamp).
5. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Payloads (Adversarial Tests)
1. **Cross-user profile read**: User B attempts `get /users/userA`. Expected: `PERMISSION_DENIED`.
2. **Profile list scraping**: User B attempts `list /users`. Expected: `PERMISSION_DENIED`.
3. **Unverified email write**: User with `email_verified: false` creates `/users/userA`. Expected: `PERMISSION_DENIED`.
4. **Identity spoofing on profile create**: User A creates `/users/userA` with `uid: "userB"`. Expected: `PERMISSION_DENIED`.
5. **Shadow field injection on profile create**: User A creates `/users/userA` with extra field `isAdmin: true`. Expected: `PERMISSION_DENIED`.
6. **Client-forged timestamp on create**: User A creates `/users/userA/trades/t1` with hardcoded `createdAt` not matching `request.time`. Expected: `PERMISSION_DENIED`.
7. **Orphaned trade creation**: User A creates `/users/userA/trades/t1` when `/users/userA` does not exist yet. Expected: `PERMISSION_DENIED`.
8. **Cross-user trade ownerId spoof**: User A creates `/users/userA/trades/t1` with `ownerId: "userB"`. Expected: `PERMISSION_DENIED`.
9. **ID poisoning attack**: User A creates `/users/userA/trades/invalid$id!with*badchars` or a 200-char ID. Expected: `PERMISSION_DENIED`.
10. **Value poisoning on trade update**: User A updates `lotSize` to `"100"` (string) or `-5` (negative). Expected: `PERMISSION_DENIED`.
11. **Immutable ownerId mutation**: User A updates `/users/userA/trades/t1` changing `ownerId` or `createdAt`. Expected: `PERMISSION_DENIED`.
12. **Notes buffer exhaustion**: User A creates trade with `notes` string of 5000 chars (> 1000 maxLength). Expected: `PERMISSION_DENIED`.
