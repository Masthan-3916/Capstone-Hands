# NetPulse

NetPulse is a FastAPI and SQLite device inventory API with a React, TypeScript, and Vite dashboard.

## Backend

From the project root, create and activate a virtual environment, then install dependencies:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

Seed the 15 demo devices. The script can be run repeatedly; matching names or IP addresses are skipped.

```bash
python scripts/seed_devices.py
python scripts/seed_devices.py
python -m pytest -q
python -m uvicorn app.main:app --reload
```

The API is available at `http://127.0.0.1:8000`; Swagger is at `/docs`. `GET /devices` supports `status`, `device_type`, `search`, `limit` (1-100), and `offset`. Set `DEFAULT_PAGE_SIZE` to change the page size used when an offset is supplied without a limit. Set `NETPULSE_DATABASE_URL` to use a different SQLAlchemy database URL.

## Dashboard

In a second terminal:

```bash
cd frontend
npm install
npm run build
npm run dev
```

Open the Vite URL printed in the terminal. The development proxy forwards `/devices` to `http://127.0.0.1:8000`.

# Capstone-Hands