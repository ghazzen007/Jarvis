#!/usr/bin/env bash
# Download one skill's omitted demo/ folder and videos from the pinned upstream commit.
# Usage: fetch-demo.sh <skill-name> <destination-dir>
set -euo pipefail
SHA=e822e1e038c94172ed35ecf986c81249795bb7a8
name=${1:?skill name}; dest=${2:?destination directory}
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
git init -q "$tmp"
git -C "$tmp" remote add origin https://github.com/MengTo/Skills.git
git -C "$tmp" fetch -q --depth 1 --filter=blob:none origin "$SHA"
path=$(git -C "$tmp" ls-tree -d --name-only "$SHA" agent-skills/ | while read -r c; do git -C "$tmp" ls-tree -d --name-only "$SHA" "$c/"; done | awk -F/ -v n="$name" '$NF==n' | head -1)
[ -n "$path" ] || { echo "No upstream skill named $name" >&2; exit 1; }
git -C "$tmp" sparse-checkout set --no-cone "/$path/"
git -C "$tmp" checkout -q "$SHA"
mkdir -p "$dest"
cp -R "$tmp/$path" "$dest/"
echo "$dest/$name"
