#!/bin/sh
# Script Backup Terenkripsi Otomatis untuk PostgreSQL & Portal Dokumen AIVA SKT
# Menggunakan AES-256-CBC + PBKDF2 (200.000 iterasi, SHA-256) + sidecar checksum SHA-256.
set -eu
umask 077

BACKUP_DIR="${BACKUP_DIR:-/backups}"
DATA_DIR="${DATA_DIR:-/data}"
PG_HOST="${POSTGRES_HOST:-postgres}"
PG_PORT="${POSTGRES_PORT:-5432}"
PG_DB="${POSTGRES_DB:-aiva_skt}"
PG_USER="${POSTGRES_USER:-aiva_admin}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"

if [ -z "${POSTGRES_PASSWORD:-}" ]; then
  echo "[BACKUP ERROR] POSTGRES_PASSWORD belum disetel." >&2
  exit 1
fi

if [ -z "${BACKUP_ENCRYPTION_PASSPHRASE:-}" ]; then
  echo "[BACKUP ERROR] BACKUP_ENCRYPTION_PASSPHRASE belum disetel." >&2
  exit 1
fi

if [ "${#BACKUP_ENCRYPTION_PASSPHRASE}" -lt 12 ]; then
  echo "[BACKUP ERROR] BACKUP_ENCRYPTION_PASSPHRASE minimal 12 karakter." >&2
  exit 1
fi

case "$RETENTION_DAYS" in
  ''|*[!0-9]*)
    RETENTION_DAYS=30
    ;;
esac

mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"

PG_OUT="$BACKUP_DIR/aiva_pg_${STAMP}.dump.enc"
PG_TMP="${PG_OUT}.tmp"
FILES_OUT="$BACKUP_DIR/aiva_files_${STAMP}.tar.gz.enc"
FILES_TMP="${FILES_OUT}.tmp"

echo "[BACKUP] Memulai backup PostgreSQL ($PG_DB@$PG_HOST:$PG_PORT) pada $STAMP..."
PGPASSWORD="$POSTGRES_PASSWORD" pg_dump \
  --host="$PG_HOST" \
  --port="$PG_PORT" \
  --username="$PG_USER" \
  --dbname="$PG_DB" \
  --format=custom \
  --compress=6 \
  --no-owner \
  --no-acl \
  | openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -md sha256 \
    -pass env:BACKUP_ENCRYPTION_PASSPHRASE \
    -out "$PG_TMP"

mv "$PG_TMP" "$PG_OUT"
sha256sum "$PG_OUT" > "${PG_OUT}.sha256"
echo "[BACKUP] Dump PostgreSQL terenkripsi selesai: $PG_OUT"

# Arsipkan file terenkripsi Portal Dokumen & lampiran upload jika tersedia
TARGETS=""
if [ -d "$DATA_DIR/cloud_files" ]; then
  TARGETS="$TARGETS cloud_files"
fi
if [ -d "$DATA_DIR/uploads" ]; then
  TARGETS="$TARGETS uploads"
fi

if [ -n "$TARGETS" ]; then
  echo "[BACKUP] Mengarsipkan direktori file:$TARGETS..."
  # shellcheck disable=SC2086
  tar -C "$DATA_DIR" -czf - $TARGETS \
    | openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -md sha256 \
      -pass env:BACKUP_ENCRYPTION_PASSPHRASE \
      -out "$FILES_TMP"
  mv "$FILES_TMP" "$FILES_OUT"
  sha256sum "$FILES_OUT" > "${FILES_OUT}.sha256"
  echo "[BACKUP] Arsip file terenkripsi selesai: $FILES_OUT"
else
  echo "[BACKUP] Direktori file belum tersedia, arsip file dilewati."
fi

# Rotasi backup lama sesuai BACKUP_RETENTION_DAYS
echo "[BACKUP] Membersihkan arsip lebih lama dari ${RETENTION_DAYS} hari..."
find "$BACKUP_DIR" -type f \( -name 'aiva_pg_*.enc*' -o -name 'aiva_files_*.enc*' \) -mtime +"$RETENTION_DAYS" -delete

echo "[BACKUP] Selesai tanpa error pada $(date -u +%Y-%m-%dT%H:%M:%SZ)."
