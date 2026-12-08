# Sweety - Blood Glucose Tracker

App to track blood glucose readings. Built with React, Node/Express and PostgreSQL.

## Steps

1. Project setup
2. Database tables
3. Auth (signup / login)
4. Readings API
5. Reports API
6. Seed data
7. Frontend auth pages
8. Readings page
9. Reports page
10. Final README + Docker + github

## Backend

```bash
cd server
npm install
npm run db:setup
npm run db:seed
npm run dev
```

## Frontend

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173

### Demo login

- email: demo@sweety.app
- password: Demo1234!

### API

- Auth: /api/auth/signup, /api/auth/login, /api/auth/me
- Readings: /api/readings
- Reports: /api/reports?date=YYYY-MM-DD

Next step: reports page
