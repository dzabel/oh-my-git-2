# No own packages, everything comes from Buildroot.

# Fixed with the patches in board/patches/busybox. pkg-stats only compares
# versions, so it would still list them.
BUSYBOX_IGNORE_CVES += CVE-2026-38753 CVE-2026-38754 CVE-2026-38755
