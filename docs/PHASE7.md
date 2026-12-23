# Phase 7 • Working across the three portals

Use fictional information on a local installation. [Create staff accounts](../SETUP.md#4-optional-staff-accounts) from a trusted terminal and register one citizen in the browser. Use separate browser profiles for simultaneous sessions, or sign out between roles. Tabs in one profile share the same cookie.

## A complete walkthrough

| Step | Portal | Action | Expected result |
|---|---|---|---|
| 1 | Advocate | Open **Professional profile**. Enter a display name, Pune, Consumer law and a fictional summary. Save. | The profile stays private. |
| 2 | Advocate | Select **Request review**. | The saved version becomes pending. Editing it returns it to private. |
| 3 | Admin | Open **Advocate verification**. Refresh, inspect **View**, compare the details and choose **Approve**. | The listing becomes visible to citizens. **Reject** sends it back. **Revoke** withdraws an approved listing. |
| 4 | Citizen | Open **Find an advocate**, refresh and filter by city and practice. Select **New inquiry**. | Only approved, enabled listings appear. |
| 5 | Citizen | Enter a short fictional subject and a future half-hour slot, or leave the time blank for a written inquiry. Select **Send request**. | The request appears under **My requests**. A pending request does not reserve a time. |
| 6 | Advocate | Open **Client inquiries**, refresh, enter a reply and choose **Accept** or **Decline**. | The requester can see the decision and latest reply. Accepted matters appear in the client filter. |
| 7 | Advocate | Open **Private client notes**, save a note and reload. | The note persists for the assigned advocate. The citizen and admin receive no note text. |
| 8 | Citizen | Open the bell and refresh **My requests**. Cancel a pending or accepted request. | Both sides see the change after refreshing. A cancelled booking releases its slot. |
| 9 | Admin | Filter **Users**, disable a test citizen and restore the account. | The old session fails. The citizen must sign in again. |

Approval is a directory publishing decision. It provides no evidence of professional credentials. The app has no live Bar Council, court, calendar, payment, email or SMS integration.

## Cases and client records

- Citizens and advocates can open a saved case, change the title, notes, status and hearing date, or delete it after confirmation. Hearing dates are manually recorded. Saving a draft creates a separate, read-only copy.
- Inquiries share the subject, requested time, participant display names, status and latest reply. The advocate sees a client identifier for filtering. Personal case files and saved research are separate. Clearing personal history leaves shared requests and client notes in place.
- Appointment slots start at minute 00 or 30 in Indian Standard Time. They last 30 minutes. PostgreSQL prevents either person from accepting two bookings in one slot. Completion is allowed from the start time. To change a time, cancel and send a new request.
- A stale listing or request produces a conflict. Copy unsaved text, refresh and check the latest version before retrying. The bell fetches current updates on demand. It shows up to six recent inquiries or an admin review summary. The dot indicates available updates, with no read receipts.

## Administration

The overview uses database counts. **Draft templates** controls the outlines offered at the next workspace load. Hiding a template leaves existing drafts intact. **Legal sources** records the review status for each edition of the index. It never changes the text or the results. Updating the corpus requires [rebuilding and checking the index](PHASE3.md#maintaining-the-index). A new index revision starts with fresh review flags.

**Audit logs** shows the latest 100 account, listing and catalogue actions with an actor, target and server time. The interface does not log private replies, questions, notes or case text. Administrators cannot disable an administrator. Disabling another user revokes sessions and removes disabled advocates from the directory. Restoring an approved advocate makes the listing visible again.

## Implementation

[FastAPI routes](../blis-backend/portals.py) reuse the role and session checks in [main.py](../blis-backend/main.py). The [schema](../blis-backend/schema.sql) adds consultations, catalogue entries and audit events. Existing accounts start enabled, legacy cases start as Saved and legacy professional profiles stay private. Back up important data before upgrading. Review the [validation record](VALIDATION.md) for coverage and limits.
