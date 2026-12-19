# Investors Buddy

A JavaScript-only Next.js and Express/MongoDB startup investment ecosystem.

## Applications

- `frontend/` - Next.js public website and admin dashboard
- `backend/` - Express REST API using Mongoose

## Setup

1. Copy `backend/.env.example` to `backend/.env` and configure MongoDB and JWT values.
2. Copy `frontend/.env.local.example` to `frontend/.env.local`.
3. Start MongoDB.
4. Run `npm.cmd install` in `backend`, then `npm.cmd run dev`.
5. Run `npm.cmd install` in `frontend`, then `npm.cmd run dev`.

The public site and admin dashboard share `http://localhost:5000/api/v1`.
