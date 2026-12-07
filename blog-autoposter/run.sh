#!/usr/bin/env bash
cd "$(dirname "$0")"
exec .venv/bin/python -m streamlit run app/main.py --server.address 127.0.0.1 --browser.gatherUsageStats false
