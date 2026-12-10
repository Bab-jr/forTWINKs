# forTWINKs

Made primarily for UPV TLRC's peer tutorial program, for TWINKs stands for Tutees Wanting Insights from Nearby Knowledge. Made to be a platform for tutors and tutees both to be able to see potential classes, apply to be a tutor, request for a class and organise their tutor sessions all in one webpage!

ForTWINKs was made as a proposed project to the UPV TLRC due to their current process in the peer tutorial program currently being fully manual. From applying for a class or tutor to getting your classes back, its all manual. forTWINKs manages to solve these issues by automating a large part of that workflow and making it easier for administrators and students alike!

### Prerequisites

- Python 3.12 or newer
- Node.js 22.12 or newer
- Docker Desktop (Windows/macOS) or Docker Engine with the Compose plugin (Linux)

### Nix users

The existing Nix development stuff is still there. It can continue using `pg-start` and `pg-stop` instead of Docker Compose.

### Start the database

From the repository root, copy `.env.example` to `.env` (if .env doesn't exist, make a new one in the project root). The example values work out of the box and are for local development only. You can customise the database settings if you want in the .env file.

Start PostgreSQL:

```sh
docker compose up -d --wait db
```

### Start the Backend

1. Activate `venv` and install the required packages to run Django, TWINK's backend framework.

On Windows PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
python backend\manage.py migrate
```

On macOS or Linux:
```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r backend/requirements.txt
python3 backend/manage.py migrate
```

2. Create an admin / superuser account.

On Windows PowerShell:
```powershell
python backend\manage.py createsuperuser
```

On macOS or Linux:
```sh
python3 backend/manage.py createsuperuser
```

This will prompt you to enter the user's admin's staff number, username, name, email address, and password. 

3. Run the Django server.

On Windows PowerShell:

```powershell
python backend\manage.py runserver
```

On macOS or Linux:

```sh
python3 backend/manage.py runserver
```

### Start the frontend

In another terminal:

```sh
cd frontend
npm ci
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). By default, Vite forwards `/api` requests to Django on `127.0.0.1:8000`.

Stop PostgreSQL with `docker compose down`; the named Docker volume keeps database records when the container stops. To permanently delete the local database and its records, use `docker compose down -v`.

### Switch between local and Cloudflare Tunnel API

The frontend uses `VITE_API_BASE_URL` to select the Django API host. It is empty by default, which keeps local development on the Vite proxy and Django at `127.0.0.1:8000`.

For local development, copy `frontend/.env.example` to `frontend/.env.local` and leave the value empty:

```env
VITE_API_BASE_URL=
```

For tunnel development, set it to the tunnel's HTTPS hostname and restart Vite:

```env
VITE_API_BASE_URL=https://api.example.com
```

Use a stable Cloudflare Tunnel hostname rather than a temporary Quick Tunnel URL. Configure the tunnel to forward that hostname to `http://127.0.0.1:8000`. Keep PostgreSQL on the backend device and do not expose or tunnel its port.

### Deploy the frontend to Vercel

Create a Vercel project for this repository with `frontend` as its root directory, `npm run build` as the build command, and `dist` as the output directory. The Vercel config in `frontend/vercel.json` rewrites frontend routes such as `/login` to the app entry point, so direct visits and page reloads work. Set this environment variable in the Vercel project and redeploy whenever it changes:

```env
VITE_API_BASE_URL=https://api.example.com
```

The Vercel-built frontend calls Django directly at that URL. In the backend device's root `.env`, configure the public API hostname and the exact Vercel frontend origin:

```env
DJANGO_DEBUG=False
DJANGO_SECRET_KEY=<a-long-random-private-value>
DJANGO_ALLOWED_HOSTS=api.example.com,localhost,127.0.0.1
CORS_ALLOWED_ORIGINS=https://your-project.vercel.app
CSRF_TRUSTED_ORIGINS=https://your-project.vercel.app
```

Keep the PostgreSQL settings pointed at the local database (`PGHOST=127.0.0.1`). Add any Vercel preview origins that need API access to both origin lists. The database remains local; only the Django HTTP API is reachable through the tunnel.