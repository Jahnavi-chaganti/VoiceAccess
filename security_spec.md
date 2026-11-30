# VoiceAccess Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: Every user profile (`/users/{userId}`) and subcollection (`/documents`, `/contacts`, `/activities`, `/notifications`) is readable and writable exclusively by the verified authenticated user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. **No Directory Enumeration**: `list` on `/users` is strictly denied (`if false;`) so no user can enumerate emails or profiles.
3. **Immutable Ownership & Creation Timestamps**: `uid`, `userId`, `id`, and `createdAt` cannot be modified after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **Strict Schema Keys & Size Bounds**: Every write uses `keys().hasAll(...)` and `keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, and enforces `.size()` bounds on every string.
5. **Path ID Hardening**: All document IDs match `^[a-zA-Z0-9_\-]+$` with length `<= 128`.

## 2. Adversarial Payloads ("Dirty Dozen")
1. **Unauthenticated profile read**: `get /users/userA` with `auth == null` -> `PERMISSION_DENIED`.
2. **Cross-user profile read (PII leak)**: `get /users/userA` as `userB` -> `PERMISSION_DENIED`.
3. **Users collection enumeration**: `list /users` as `userA` -> `PERMISSION_DENIED`.
4. **Unverified email write**: `create /users/userA` with `email_verified: false` -> `PERMISSION_DENIED`.
5. **UID spoofing on document create**: `create /users/userA/documents/doc1` with `userId: "userB"` -> `PERMISSION_DENIED`.
6. **Shadow field injection on profile create**: `create /users/userA` with extra `isAdmin: true` -> `PERMISSION_DENIED`.
7. **Forged past timestamp on document create**: `create /users/userA/documents/doc1` with client-supplied `createdAt != request.time` -> `PERMISSION_DENIED`.
8. **Invalid phone format on emergency contact**: `create /users/userA/contacts/c1` with `phone: "<script>alert(1)</script>"` -> `PERMISSION_DENIED`.
9. **Oversized extractedText payload (>50KB)**: `create /users/userA/documents/doc1` with 60,000 chars -> `PERMISSION_DENIED`.
10. **Immutable field mutation on profile update**: `update /users/userA` changing `uid` or `createdAt` -> `PERMISSION_DENIED`.
11. **Invalid enum language on update**: `update /users/userA` with `preferredLanguage: "fr"` -> `PERMISSION_DENIED`.
12. **Malicious path ID injection**: `create /users/userA/documents/bad..id` -> `PERMISSION_DENIED`.
