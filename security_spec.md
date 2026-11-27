# Security Specification — yahya.CORP HRM

## 1. Data Invariants
1. **Admin Authority**: Only verified admins (`request.auth.token.email_verified == true` and either bootstrapped email `arizo4212@gmail.com` or existing `/admins/{uid}`) may create/update/delete `positions`, `settings`, `payrolls`, or modify another employee's `role`, `dailyRate`, or `status`.
2. **Self-Onboarding & Role Lock**: An unprivileged user registering their own employee profile cannot assign `role: 'admin'` or inflate `dailyRate` above the referenced `positions/{positionId}.dailyRate`.
3. **PII Isolation & Query Enforcement**: `employees`, `attendance`, and `payrolls` contain PII/financial fields; non-admin `get` and `list` rules strictly enforce `resource.data.uid == request.auth.uid || resource.data.email == request.auth.token.email` (or `employeeEmail` on attendance/payrolls).
4. **Clock-In / Clock-Out Integrity**:
   - Employees may only create attendance records for their own `uid` and existing `employeeId`, matching their assigned `dailyRate`.
   - Employees may only clock out once (`existing().clockOutTime == ''`) and only mutate `['clockOutTime', 'clockOutSelfie', 'workHours', 'notes', 'updatedAt']`.
5. **Temporal & Structural Integrity**: All `createdAt` and `updatedAt` timestamps must equal `request.time`. All document IDs match `^[a-zA-Z0-9_\\-]+$`. No extra shadow fields allowed (`hasOnly`).

## 2. The "Dirty Dozen" Attack Payloads
1. **Unverified Email Admin Spoof**: `email: 'arizo4212@gmail.com'` with `email_verified: false` reading `/employees`.
2. **Self-Assigned Admin Role on Employee Create**: Regular user creating `/employees/{id}` with `role: 'admin'`.
3. **Daily Rate Tampering on Self-Onboarding**: Regular user creating `/employees/{id}` with `dailyRate: 99999999` different from `positions/{positionId}.dailyRate`.
4. **Shadow Field Injection on Employee Claim**: User updating `/employees/{id}` adding `isVerified: true` or `dailyRate: 5000000`.
5. **Blanket Employee List Scraping**: Non-admin user querying `/employees` without matching `uid`/`email`.
6. **Cross-User Attendance Forgery**: User A creating `/attendance/{id}` with `uid: 'userB'`.
7. **Orphaned Attendance Record**: User creating `/attendance/{id}` with non-existent `employeeId: 'fake_emp'`.
8. **Double Clock-Out Tampering**: Employee updating `/attendance/{id}` where `clockOutTime` is already non-empty.
9. **Attendance Earned Amount Spoofing**: Employee creating `/attendance/{id}` with `earnedAmount: 50000000` exceeding their `dailyRate`.
10. **Client Timestamp Forgery**: Creating `/positions/{id}` with backdated `createdAt`.
11. **ID Poisoning**: Creating `/positions/bad..id!!` or 1.5KB path variable.
12. **Employee Self-Approving Payroll**: Regular user creating or updating `/payrolls/{id}` with `status: 'paid'`.
