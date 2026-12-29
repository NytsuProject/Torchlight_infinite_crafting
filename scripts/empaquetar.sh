#!/usr/bin/env bash
# empaquetar.sh — Crea Torchlight_infinite_lab.zip con TODO el laboratorio.
set -e
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="$ROOT/Torchlight_infinite_lab.zip"
cd "$ROOT"

# Regenerar data.js por si hubo cambios en data/
python3 scripts/sync_data.py >/dev/null

# Excluir: git, caches, el propio zip, entornos
rm -f "$OUT"
zip -r "$OUT" . \
  -x '.git/*' \
  -x '.arena/*' \
  -x '__pycache__/*' \
  -x '*.pyc' \
  -x '.pytest_cache/*' \
  -x 'scripts/__pycache__/*' \
  -x 'lab/__pycache__/*' \
  -x 'tests/__pycache__/*' \
  -x 'Torchlight_infinite_lab.zip' \
  -x 'node_modules/*' \
  -x '.DS_Store'

echo "[OK] Creado $OUT"
echo "     Tamaño: $(du -h "$OUT" | cut -f1)"
