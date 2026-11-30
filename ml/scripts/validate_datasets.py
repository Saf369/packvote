#!/usr/bin/env python3
"""Validate the PackVote ML raw datasets.

Usage:
    python scripts/validate_datasets.py [raw_dir]
"""

from __future__ import annotations

import sys

from packvote_ml.data.validation import main

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
