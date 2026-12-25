#!/usr/bin/env bash
# Runs when Claude finishes a turn: the quick checks, side by side, on what
# has changed since the last commit. The full set (coverage, build, bundle
# budget, migrations) is CI's, on every push to main, release/** and v* and
# on every pull request, and Claude's own before it commits.
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
changed=$(git status --porcelain -- frontend backend shared api 2>/dev/null)
[ -z "$changed" ] && exit 0

out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT

# The other workspaces read shared's built output.
if grep -q ' shared/' <<<"$changed"; then
  npm run build -w @playrates/shared >/dev/null 2>&1
fi

failed=()
run() { # name, command...
  local name=$1
  shift
  "$@" >"$out/$name" 2>&1 || touch "$out/$name.failed"
}
run types npm run typecheck &
run lint npm run lint &
wait
# After, not beside: together they can run a laptop out of memory.
run frontend-tests npx --no-install vitest run --root frontend --changed --passWithNoTests &
run backend-tests npx --no-install vitest run --root backend --changed --passWithNoTests &
wait

for name in types lint frontend-tests backend-tests; do
  [ -e "$out/$name.failed" ] && failed+=("$name failed:" "$(tail -30 "$out/$name")")
done
[ ${#failed[@]} -eq 0 ] && exit 0
printf '%s\n' "Fix before finishing." "${failed[@]}" |
  jq -Rs '{decision: "block", reason: .}'
