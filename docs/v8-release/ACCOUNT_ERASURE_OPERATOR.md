# Requested account erasure

The signed-in deletion endpoint records the request and revokes sessions. An operator finishes a genuine request using the account ID and exact UTC `deletionRequestedAt` timestamp from the protected case. The CLI verifies both the timestamp and the matching user-authored audit event. It accepts one account per invocation.

1. Use the existing restricted maintenance context for Vastu Nord Production. Supply the protected direct migrator connection as `DIRECT_DATABASE_URL` and the existing private Blob credential or project OIDC identity. The process checks the project, environment, Frankfurt branch/endpoint, database, role and store binding. Keep the maintenance credential outside the normal application runtime.
2. From `apps/web`, run the following non-mutating inspection with the private case identifiers in place of the angle-bracket fields.

   ```powershell
   node --experimental-strip-types scripts/erase-production-account.mjs --plan <account-id> <UTC-timestamp>
   ```

3. Resolve any reported hold. Other workspace members, another owner’s assets, external publication, an unexpired asset retention period, an active agreement or an unresolved render/upload require reconciliation before destructive work. Confirm any external legal preservation request with the authorized operator. Resolve active billing through the existing provider workflow and retain its financial history. If a social copy was actually published, record withdrawal and handle that destination separately.
4. After the request and retention review, replace `--plan` with `--execute-retention-cleared` for the same case. The CLI validates effective operator permissions before touching storage. A lock on the user/workspace serializes retries. It validates each private key, private store host, exact pathname and ETag, then confirms object absence before committing pointer removal. A provider or SQL failure preserves the records needed to retry. Retry the same selector after resolving it.
5. Record only the case disposition, counts and outstanding holds. `ERASED` removes the user and personal workspace. `ERASED_WITH_RETENTION` removes personal profile, authentication, project text, prompts and media while preserving the minimal pseudonymous keys and financial, provider settlement or shared editorial history that still refer to the account. `ABSENT` is a no-op and requires the earlier case evidence to establish prior completion. A `HELD` or `NO_MATCHING_REQUEST` result cannot establish erasure.

The workflow preserves other people’s data. Newsletter consent has its own unsubscribe/erasure lifecycle. Where backups, untimed external legal holds or published social copies exist, record their independent retention/disposition in the case. Restore procedures must reapply completed erasure cases before bringing restored customer access online.

The local test in `apps/web/tests/requested-account-erasure.mjs` uses an isolated PostgreSQL database, synthetic accounts and injected Blob responses. No real customer deletion was exercised.
