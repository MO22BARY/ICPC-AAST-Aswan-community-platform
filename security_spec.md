# Security Specification — ICPC AAST Aswan Platform

## Phase 0: Data Invariants & Zero-Trust Verification

### 1. Invariants
1. **User Identity Invariant**: Users cannot create or update profile documents with an ID other than their own authenticated UID (`request.auth.uid == userId`).
2. **Role Escalation Protection**: Only authenticated admins or bootstrapped admin (`mohamedabdalbary89@gmail.com`) can grant the `ADMIN` role or modify restricted fields.
3. **Daily Challenge Immutability**: Trainees can read the daily challenge, but only verified administrators can update or configure the active daily challenge.
4. **Attendance Authority**: Attendance sessions and records can only be created or modified by authorized administrators / instructors.
5. **Sheet Lifecycle**: Training sheets can only be published or deleted by verified mentors / administrators. Trainees have read access.
6. **Squad Management**: Training squads/groups can only be created, modified, or removed by administrators.
7. **Temporal & Boundary Integrity**: String fields must be bounded within defined maximum sizes (preventing Denial of Wallet attacks).

### 2. The "Dirty Dozen" Malicious Payloads
1. **Payload 1 (User Identity Spoofing)**: Attacker with UID `usr_hacker` sends write to `/users/usr_victim` attempting to overwrite profile. Expect: PERMISSION_DENIED.
2. **Payload 2 (Privilege Escalation)**: Unprivileged trainee attempts to set `role: "ADMIN"` on their own `/users/{userId}`. Expect: PERMISSION_DENIED.
3. **Payload 3 (Unauthorized Daily Challenge Overwrite)**: Non-admin trainee attempts to write a fake daily challenge to `/daily_challenges/active`. Expect: PERMISSION_DENIED.
4. **Payload 4 (Attendance Forgery)**: Non-admin trainee attempts to modify attendance document in `/attendance/2026-10-09` to mark themselves active and grant XP. Expect: PERMISSION_DENIED.
5. **Payload 5 (Unbounded String Attack - Denial of Wallet)**: Attacker attempts to post an announcement with a 2MB content string. Expect: PERMISSION_DENIED.
6. **Payload 6 (Squad Deletion by Trainee)**: Non-admin trainee attempts to delete a training squad from `/squads/sq_beginners`. Expect: PERMISSION_DENIED.
7. **Payload 7 (Sheet Deletion by Trainee)**: Non-admin trainee attempts to delete sheet `/sheets/sh_1`. Expect: PERMISSION_DENIED.
8. **Payload 8 (Unverified Email Admin Spoof)**: Attacker sends write with email `mohamedabdalbary89@gmail.com` but `email_verified == false`. Expect: PERMISSION_DENIED.
9. **Payload 9 (ID Poisoning Attack)**: Attacker attempts to write to `/squads/..%2F..%2Fsys` with illegal path chars. Expect: PERMISSION_DENIED.
10. **Payload 10 (Ghost Field / Shadow Update)**: Update payload containing unrecognized `isHacked: true` key. Expect: PERMISSION_DENIED.
11. **Payload 11 (Blanket Collection Scraping)**: Unauthenticated client attempts to list restricted administrative records. Expect: PERMISSION_DENIED.
12. **Payload 12 (Direct Arbitrary Collection Write)**: Write to an undefined collection `/secret_admin_logs`. Expect: PERMISSION_DENIED (Catch-all deny).
