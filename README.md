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

Open the local URL printed by Vite (normally `http://localhost:5173`). Vite forwards `/api` requests to Django on port 8000.

Stop PostgreSQL with `docker compose down`; the named Docker volume keeps database records when the container stops. To permanently delete the local database and its records, use `docker compose down -v`.