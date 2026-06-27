npm# DeepGuard Detection Platform

A full-stack deepfake detection project scaffold with separate `frontend`, `backend`, and `ai_model` directories.

## Structure

- `frontend/` - React UI built with Vite
- `backend/` - Express API with MongoDB support
- `ai_model/` - Placeholder directories for model components and datasets

## Setup

### Backend

1. `cd backend`
2. `npm install`
3. Copy `.env.example` to `.env` and update values
4. `npm run dev`

### Frontend

1. `cd frontend`
2. `npm install`
3. `npm run dev`

## Notes

- Upload files are served from `backend/uploads`
- API routes are mounted under `/api`
- Health check available at `/api/health`
