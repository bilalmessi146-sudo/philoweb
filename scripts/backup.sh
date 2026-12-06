#!/usr/bin/env bash
# Back up the SQLite database and the uploaded essays to ./backups.
# Usage: ./scripts/backup.sh
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_DIR="${BACKUP_DIR:-$PROJECT_DIR/backups}"
STAMP="$(date +%Y%m%d-%H%M%S)"
KEEP_DAYS="${KEEP_DAYS:-14}"

mkdir -p "$BACKUP_DIR"

docker run --rm \
  -v philo_data:/source:ro \
  -v "$BACKUP_DIR":/backup \
  alpine:3.20 tar czf "/backup/data-$STAMP.tar.gz" -C /source .

docker run --rm \
  -v philo_uploads:/source:ro \
  -v "$BACKUP_DIR":/backup \
  alpine:3.20 tar czf "/backup/uploads-$STAMP.tar.gz" -C /source .

find "$BACKUP_DIR" -type f -name '*.tar.gz' -mtime +"$KEEP_DAYS" -delete

echo "Backup written to $BACKUP_DIR"
