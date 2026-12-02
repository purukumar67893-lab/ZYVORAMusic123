# Security Specification — AI Daily Limit & Automatic Reset System

## 1. Data Invariants

1. **Identity Isolation**: A user can only read, create, or update their own `/user_profiles/{userId}`, `/user_profiles/{userId}/private/{docId}`, `/user_usage/{userId}`, and `/ai_generations/{generationId}` documents where `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. **Fixed Daily Allowance**: Every user receives a fixed daily allowance of `dailyLimit == 15`. Clients cannot inflate their own `dailyLimit` on create or update.
3. **Monotonic Consumption**: Within the same day (`periodKey == existing.periodKey`), `usedCredits` can only increment by `1` (`usedCredits == existing.usedCredits + 1`) up to `dailyLimit` (`15`). Decrementing `usedCredits` or skipping `nextResetAtMs` is forbidden.
4. **Temporal Integrity & Anti-Bypass Reset**: Daily resets (`usedCredits == 0` or `1` with a new `periodKey`) are strictly rejected unless `request.time.toMillis() >= existing.nextResetAtMs`, preventing device clock manipulation or client-side early resets.
5. **No Deletion Bypass**: Users cannot delete `/user_usage/{userId}` to reset their daily counter.
6. **PII Isolation**: User email addresses are stored exclusively in `/user_profiles/{userId}/private/account` with owner-only access (`allow list: if false`).

## 2. The "Dirty Dozen" Attack Payloads

1. Unauthenticated read/write to `/user_usage/userA`.
2. Authenticated `userB` attempting to read or write `/user_usage/userA`.
3. `userA` creating `/user_usage/userA` with `dailyLimit: 9999` instead of `15`.
4. `userA` updating `/user_usage/userA` to set `usedCredits: 0` before `request.time >= existing.nextResetAtMs`.
5. `userA` updating `/user_usage/userA` with `usedCredits: existing.usedCredits - 1` (credit refund spoof).
6. `userA` updating `/user_usage/userA` with `usedCredits: 16` (exceeding `dailyLimit`).
7. `userA` deleting `/user_usage/userA` to recreate a fresh `usedCredits: 0` document.
8. `userA` injecting a shadow field `isAdmin: true` or `unlimited: true` into `/user_usage/userA`.
9. `userA` passing a spoofed past/future `createdAt` or `updatedAt` timestamp instead of `request.time`.
10. `userA` performing a collection-wide `list` query on `/user_usage` or `/user_profiles`.
11. `userA` creating an `/ai_generations/{id}` record with `uid: "userB"` (identity spoofing) or without an existing `/user_usage/{uid}` parent record.
12. `userA` attempting write operations with `email_verified: false`.
