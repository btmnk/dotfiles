#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$(realpath "$0")")"

if ! command -v bun >/dev/null; then
	echo "bun is required: https://bun.sh" >&2
	exit 1
fi

bun install --frozen-lockfile --silent
exec bun install.ts "$@"
