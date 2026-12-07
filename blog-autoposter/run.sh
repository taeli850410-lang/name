#!/usr/bin/env bash
cd "$(dirname "$0")"
( sleep 5; (command -v open >/dev/null && open http://127.0.0.1:8501) || xdg-open http://127.0.0.1:8501 ) >/dev/null 2>&1 &
exec .venv/bin/python -m streamlit run app/main.py
