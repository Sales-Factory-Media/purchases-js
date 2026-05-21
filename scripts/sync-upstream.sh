#!/usr/bin/env bash
#
# Rebase the Sales-Factory-Media/purchases-js fork onto a tagged
# release of RevenueCat/purchases-js.
#
# Usage:
#   scripts/sync-upstream.sh           # rebase onto latest upstream tag
#   scripts/sync-upstream.sh v1.42.0   # rebase onto a specific tag
#
# What it does:
#   1. Adds the `upstream` remote if missing
#   2. Fetches upstream tags
#   3. Resolves target tag (latest if not specified)
#   4. Creates a backup branch (`main-backup-<timestamp>`) before touching main
#   5. Rebases our patch commits onto the target tag
#   6. Runs typecheck + build to verify the rebase didn't break our patch
#
# After this finishes, manually inspect, then:
#   git push --force-with-lease origin main

set -euo pipefail

UPSTREAM_URL="https://github.com/RevenueCat/purchases-js.git"
TARGET_TAG="${1:-}"

# 1. Ensure upstream remote exists
if ! git remote get-url upstream >/dev/null 2>&1; then
  echo "Adding upstream remote..."
  git remote add upstream "$UPSTREAM_URL"
fi

# 2. Fetch tags
echo "Fetching upstream tags..."
git fetch upstream --tags --quiet

# 3. Resolve target tag
if [[ -z "$TARGET_TAG" ]]; then
  # Latest semver tag matching vX.Y.Z or X.Y.Z (RC uses both forms)
  TARGET_TAG=$(git tag --list --sort=-v:refname \
    | grep -E '^v?[0-9]+\.[0-9]+\.[0-9]+$' \
    | head -1)
  echo "Latest upstream tag: $TARGET_TAG"
fi

if ! git rev-parse "$TARGET_TAG" >/dev/null 2>&1; then
  echo "Error: tag '$TARGET_TAG' not found"
  exit 1
fi

# 4. Backup branch
BACKUP="main-backup-$(date +%Y%m%d-%H%M%S)"
echo "Creating backup branch: $BACKUP"
git branch "$BACKUP"

# 5. Rebase
echo "Rebasing main onto $TARGET_TAG..."
echo "If conflicts arise, resolve them, then run: git rebase --continue"
echo

if ! git rebase "$TARGET_TAG"; then
  echo
  echo "Rebase paused due to conflicts. Fix files, stage them, then:"
  echo "  git rebase --continue"
  echo
  echo "To abort and restore: git rebase --abort && git reset --hard $BACKUP"
  exit 1
fi

# 6. Verify
echo "Running typecheck..."
pnpm typecheck

echo "Running build..."
pnpm build

echo
echo "Rebase complete. Backup at: $BACKUP"
echo "Inspect, then push with: git push --force-with-lease origin main"
