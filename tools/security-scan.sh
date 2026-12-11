#!/bin/sh
set -e
image="aquasec/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36"
docker run --rm \
  -v "$(pwd)":/workspace:ro \
  -v kotelo-trivy-cache:/root/.cache/trivy \
  "$image" fs \
  --scanners vuln,secret,misconfig \
  --include-dev-deps \
  --no-progress \
  --severity HIGH,CRITICAL \
  --ignorefile /workspace/security/trivyignore \
  --skip-dirs /workspace/reports \
  --exit-code 1 \
  /workspace
