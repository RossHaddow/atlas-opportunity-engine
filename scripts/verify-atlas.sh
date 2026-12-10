#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="${1:-.}"
PREFIX="${ATLAS_PAYLOAD_PREFIX:-atlas34.part}"

cd "$ROOT_DIR"
shopt -s nullglob
matches=("${PREFIX}".*)
parts=()

for part in "${matches[@]}"; do
  segment="${part##*.}"
  [[ "$segment" =~ ^[0-9]+$ ]] || continue
  if [[ ! -s "$part" ]]; then
    echo "FAIL: empty payload segment: $part" >&2
    exit 1
  fi
  parts+=("$part")
done

if [[ ${#parts[@]} -eq 0 ]]; then
  echo "FAIL: no numbered payload segments found for prefix: $PREFIX" >&2
  exit 1
fi

mapfile -t parts < <(printf '%s\n' "${parts[@]}" | sort -V)
expected_index=0
for part in "${parts[@]}"; do
  segment="${part##*.}"
  actual_index=$((10#$segment))
  if [[ "$actual_index" -ne "$expected_index" ]]; then
    echo "FAIL: payload segments are not contiguous; expected index $expected_index before $part" >&2
    exit 1
  fi
  expected_index=$((expected_index + 1))
done

if [[ -n "${ATLAS_EXPECTED_PARTS:-}" && ${#parts[@]} -ne $ATLAS_EXPECTED_PARTS ]]; then
  echo "FAIL: expected $ATLAS_EXPECTED_PARTS payload segments, found ${#parts[@]}" >&2
  exit 1
fi

archive="$(mktemp -t atlas-payload.XXXXXX.tgz)"
trap 'rm -f "$archive"' EXIT

cat "${parts[@]}" | base64 --decode > "$archive"
gzip -t "$archive"
file_count="$(tar -tzf "$archive" | wc -l | tr -d ' ')"

if [[ "$file_count" -lt 1 ]]; then
  echo "FAIL: Atlas payload archive is empty" >&2
  exit 1
fi

echo "PASS: ${#parts[@]} payload segments decoded successfully"
echo "PASS: gzip integrity check succeeded"
echo "PASS: archive contains $file_count entries"
