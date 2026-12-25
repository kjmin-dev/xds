#!/bin/sh
# Installs an xds binary with install.sh, from a directory that holds it the way a release does,
# and runs what was installed:
#
#   sh cli/check-install.sh [<binary>]    (default: target/debug/xds)

set -eu

root="$(cd "$(dirname "$0")/.." && pwd)"
binary="${1:-$root/target/debug/xds}"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

arch="$(uname -m | sed 's/arm64/aarch64/')"
case "$(uname -s)" in
  Darwin) target="$arch-apple-darwin" ;;
  # The installer knows only the release's static build. The one checked here may be another.
  *) target="$arch-unknown-linux-musl" ;;
esac

mkdir "$work/release"
cp "$binary" "$work/xds"
tar -czf "$work/release/xds-$target.tar.gz" -C "$work" xds
(cd "$work/release" && shasum -a 256 "xds-$target.tar.gz" >"xds-$target.tar.gz.sha256")

# Twice: the second replaces an xds that is already there.
for _ in 1 2; do
  XDS_DOWNLOAD_BASE="$work/release" XDS_INSTALL_DIR="$work/bin" sh "$root/install.sh"
done
installed="$("$work/bin/xds" --version)"
expected="$("$binary" --version)"
if [ "$installed" != "$expected" ]; then
  echo "install.sh installed \"$installed\", not \"$expected\"" >&2
  exit 1
fi
