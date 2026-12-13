# Private adult intake · pilot deployment

Keep the branch unpublished until the correct De-Movement project, coach identity, privacy arrangements and notification route have been verified. Never put recipient addresses, server keys or real answers into the site, logs, issues or repository.

1. Check config.js against the connected project. Verify the profiles schema, active coach, private role helpers, service role and Data API permissions. Apply the private_intake migration after phase 9. Check grants, RLS and schema cache. Confirm the shared JS module under supabase/functions/intake is served by Pages.
2. Configure Edge secrets in the intended project. INTAKE_ORIGIN is the exact HTTPS site origin without a path. INTAKE_COACH_ID is the confirmed coach profile UUID. INTAKE_TO is the separately confirmed recipient. INTAKE_FROM is a verified sender. RESEND_API_KEY is a send-only server credential. Missing mail configuration stops submissions. A provider failure after saving leaves the portal copy available. Never place these values in config.js.
3. Deploy the intake function with gateway JWT verification disabled for this function only. Its authentication is an expiring random 256-bit invitation, consumed atomically by the RPC. The publishable key and Origin are not credentials. Keep public endpoint throttling enabled and review limits before wider use.
4. Run npm test and node tests/intake.mjs (Node 24). Use synthetic data in staging. Check that a coach can create a link, an adult can answer once without login, invalid or expired links fail, suspended coaches cannot receive or view records and unrelated accounts see no answers. Verify notification delivery with explicit authorisation. Verify the seven sections and selected answers appear in the body and no client details appear in the subject. Confirm only Sammie controls the recipient mailbox, the coach profile matches Sammie and the mailbox has MFA. Only use Sammie’s invitations in this single-coach pilot. The portal reports provider acceptance only. Check the inbox manually if delivery fails. There is no automatic retry.
5. Before collecting real responses, agree on retention, deletion, privacy contact, provider locations and access arrangements. Update privacy.html and consent version if needed. Include the mailbox and provider copies in retention and deletion procedures. Use an authorised operator for corrections and deletion by verified reference. Purge unused expired invitations. Intake records are separate from mover accounts and cascade when the owning coach profile is deleted. Review account deletion policy first.

## Coach workflow

Sign in as coach, open Private client intakes, create a link and share privately with one adult. The link cannot be recovered from the database. Keep a separate contact route. Check inbox, expand the matching reference and confirm identity and exercise safety directly. The form does not provide exercise clearance or emergency monitoring.

## Pause or roll back

Disable the function and stop issuing invitations. Revert the site changes if needed. Preserve existing records under the approved retention process.
