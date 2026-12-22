#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

echo "Running tests..."
go vet ./...
go test -v ./...

echo "Checking Windows target..."
GOOS=windows GOARCH=amd64 go vet ./...

echo "Building Windows x64 GUI executable (ApexHtmlLoader.exe)..."
GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w -H windowsgui" -o ApexHtmlLoader.exe .

ls -lh ApexHtmlLoader.exe
echo "Done."
