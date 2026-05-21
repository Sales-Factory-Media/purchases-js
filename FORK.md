# Fork notes — Sales-Factory-Media/purchases-js

This is a fork of [RevenueCat/purchases-js](https://github.com/RevenueCat/purchases-js).

## What we changed

A single additive patch on top of upstream. No upstream files are
restructured — we only add branches and new files.

| File                                     | Change                                                     |
| ---------------------------------------- | ---------------------------------------------------------- |
| `src/entities/checkout-renderer.ts`      | **new** — `CheckoutRenderer` type                          |
| `src/entities/purchases-config.ts`       | added optional `checkoutRenderer` field                    |
| `src/entities/present-paywall-params.ts` | added optional `onPurchaseClicked(pkg)` field              |
| `src/main.ts`                            | branches at 3 mount sites + plumbs renderer + paywall hook |

The hook lets non-Svelte consumers (React, Vue, etc.) replace the built-in
checkout UI without touching the underlying RC purchase flow. See the
`examples/webbilling-demo/src/pages/custom_checkout/` route for a
working React + Stripe Elements implementation.

## Staying in sync with upstream

We **rebase** our patch onto tagged RC releases. We do not merge
`upstream/main`. Reasons: linear history, clean diff, easy to upstream
later, conflicts isolated to our single patch commit.

### Run the sync script

```sh
# rebase onto the latest upstream tag
scripts/sync-upstream.sh

# or onto a specific tag
scripts/sync-upstream.sh v1.42.0
```

The script:

1. Fetches upstream tags
2. Backs up `main` to `main-backup-<timestamp>`
3. Rebases our patch commits onto the target tag
4. Runs `pnpm typecheck` and `pnpm build` to verify the rebase didn't
   break our patch

If conflicts arise, the script pauses. Resolve them (most likely in
`src/main.ts` around the mount sites), then `git rebase --continue`.

After verification:

```sh
git push --force-with-lease origin main
```

### Conflict hotspot

`src/main.ts` is the file most likely to conflict — we patch the three
`mount(...)` call sites and upstream periodically refactors them
(notably the Stripe Pure migration in 1.41). When upstream rewrites
those call sites, re-locate them in the new code and re-apply the
`if (this._checkoutRenderer) { … } else { mount(...) }` branching.

## Why no upstream PR yet

A decision, not a constraint. The patch is generic and would be useful
upstream — opening a PR remains the cleanest long-term play.

## Publishing

This fork is published to our private npm registry (or used via
`link:../..` from the demo). Bump the package.json version on each
rebase before publishing. Don't reuse upstream's version numbers — fork
versions should look like `1.41.1-sf.1`, `1.41.1-sf.2`, etc.
