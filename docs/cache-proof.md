# Cache Proof

## Expected result

Generating the same GitHub username twice within the snapshot TTL should produce:

```text
Run 1: githubCalls > 0, cacheHits = 0
Run 2: githubCalls = 0, cacheHits >= 1
```

The snapshot TTL is controlled by `SNAPSHOT_TTL_HOURS` and is 24 hours by default.

## Commands

```bash
cd server
npm install
npm run gen -- octocat
npm run gen -- octocat
```

Use a real public username rather than a rate-limited or nonexistent account.

## What to capture for demo

1. Database row showing `fetchedAt` and `expiresAt`.
2. First-generation output showing profile, repositories and GitHub call count.
3. Second-generation output showing `githubCalls: 0`.
4. Generation log or API response showing `cacheHits`.
5. Optional admin quota chart showing no additional consumption for the cached run.

The CLI output is in [gen.js](../server/scripts/gen.js). The snapshot is retrieved before profile/repository/API calls when `expiresAt` is in the future.
