# TaskFlow – Full-Stack Project Management Application

TaskFlow is a full-stack project management application designed to help teams organize projects, manage tasks, track progress, and collaborate through a centralized workspace.

## Features

- **User Authentication:** User registration, login, and password reset functionality.
- **Dashboard:** Overview of projects, tasks, and work progress.
- **Project Management:** Create, organize, and manage projects.
- **Task Management:** Create, assign, update, and track tasks.
- **Kanban Workflow:** Manage tasks through different workflow statuses.
- **Pending Tasks:** View and filter outstanding tasks.
- **Team Collaboration:** Member management, chat, and direct messaging.
- **Attendance Management:** Track team attendance.
- **Location Management:** Manage team location information.
- **Settings:** Manage application preferences.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, CSS |
| Backend | Python, FastAPI |
| Database | PostgreSQL / SQLite |
| ORM | SQLAlchemy |
| Authentication | JWT |
| API Communication | REST API |
| Version Control | Git, GitHub |

## Project Structure

```text
TaskFlow/
│
├── backend/
│   ├── routers/
│   ├── tests/
│   ├── main.py
│   ├── models.py
│   ├── schemas.py
│   ├── database.py
│   ├── auth_utils.py
│   └── requirements.txt
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── App.tsx
│   │   ├── api.ts
│   │   └── types.ts
│   └── package.json
│
└── .gitignore
```

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/babycalm-spec/TaskFlow.git
cd TaskFlow
```

### 2. Backend Setup

Create and activate a Python virtual environment:

```bash
cd backend
python -m venv .venv
```

On Windows:

```powershell
.venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Configure the environment variables using the provided `.env.example` file. Set the database URL and authentication settings as required.

Start the backend:

```bash
python -m uvicorn main:app --reload
```

Backend API:

```text
http://localhost:8000
```

Interactive API documentation:

```text
http://localhost:8000/docs
```

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
npm start
```

The frontend will generally be available at:

```text
http://localhost:3000
```

Configure `REACT_APP_API_URL` according to your backend API address when required.

## Environment Configuration

The backend uses environment variables for database configuration, authentication, CORS, and password-reset email delivery.

Refer to:

```text
backend/.env.example
```

For production deployment, configure environment variables through your hosting provider rather than committing secret credentials.

## Future Improvements

- Real-time notifications.
- Enhanced team collaboration.
- Advanced analytics and reporting.
- Improved role-based access control.
- Additional automated testing.

## Author

**Alisha Khan**

B.Tech – Electronics and Computer Science Engineering

KIIT Deemed to be University

GitHub: [babycalm-spec](https://github.com/babycalm-spec)

---

*TaskFlow is a portfolio project demonstrating full-stack application development, REST API integration, authentication, database management, and frontend development.*
