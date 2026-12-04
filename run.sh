#!/bin/bash
# Run the Gamma Index Calculator application
# Works on macOS, Linux, and Windows (Git Bash / WSL)

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

# Check Python
if command -v python3 &>/dev/null; then
    PYTHON=python3
elif command -v python &>/dev/null; then
    PYTHON=python
else
    echo "Error: Python not found. Please install Python 3.9+."
    exit 1
fi

echo "Starting Gamma Index Calculator..."
$PYTHON gamma_index_app.py "$@"
