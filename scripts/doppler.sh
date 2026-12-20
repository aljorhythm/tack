#!/usr/bin/env bash
# The one way this repo runs the Doppler CLI: bash scripts/doppler.sh <dev|stg|prd> <doppler args…> [-- <command…>]
#   e.g. bash scripts/doppler.sh dev secrets --only-names
#        bash scripts/doppler.sh dev run -- node script.mjs
# (or `tack-doppler <config> …` from commands.sh). Every call names --project tack --config <config>, and nothing
# ambient can change which secrets it reaches: DOPPLER_PROJECT, DOPPLER_CONFIG, DOPPLER_ENVIRONMENT and DOPPLER_TOKEN
# are removed from its environment (so a `doppler run` child doesn't inherit them either), --no-read-env makes the CLI
# ignore any others, and the explicit flags win over a `doppler setup` default for this folder or for /. A session
# worktree is a new folder no `doppler setup` ever linked, so a bare `doppler run` there reached the machine's default.
# (Source: yat6-me's scripts/doppler.sh, after a cloud session defaulted to another project and keys that were there
# looked missing, 2026-12-13; carried to tack, 2026-12-20.)
set -uo pipefail

config="${1:-}"
case "$config" in
  dev | stg | prd) shift ;;
  *) echo "unknown Doppler config '$config': use dev, stg or prd, e.g. tack-doppler dev secrets --only-names" >&2; exit 2 ;;
esac
command -v doppler >/dev/null || { echo "Needs the Doppler CLI: brew install dopplerhq/cli/doppler && doppler login" >&2; exit 1; }

# The flags go before a `--`, if any: what follows it is the command `doppler run` starts. (The odd expansion
# below is for macOS's bash 3.2, where an empty array is an unset variable.)
before=()
while [ $# -gt 0 ] && [ "$1" != -- ]; do before+=("$1"); shift; done

exec env -u DOPPLER_PROJECT -u DOPPLER_CONFIG -u DOPPLER_ENVIRONMENT -u DOPPLER_TOKEN \
  doppler ${before[@]+"${before[@]}"} --project tack --config "$config" --no-read-env "$@"
