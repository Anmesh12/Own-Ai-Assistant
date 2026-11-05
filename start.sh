#!/usr/bin/env bash

# Ada - Multimodal AI Agent
# macOS & Linux One-Click Launcher and Setup

set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" >/dev/null 2>&1 && pwd)"
cd "$DIR"

echo "======================================================"
echo "          ADA - MULTIMODAL AI AGENT                   "
echo "     macOS & Linux One-Click Launcher and Setup       "
echo "======================================================"
echo ""

if ! command -v node >/dev/null 2>&1; then
    echo "[ERROR] Node.js is not installed or not in your PATH."
    echo "Please download and install Node.js (version 18 or newer) from:"
    echo "https://nodejs.org/"
    echo ""
    echo "On macOS (via Homebrew): brew install node"
    echo "On Ubuntu/Debian: sudo apt update && sudo apt install nodejs npm"
    exit 1
fi

node "$DIR/setup.js" "$@"
