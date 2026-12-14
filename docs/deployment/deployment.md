# Deployment Architecture & Production Setup

## 1. Hosting Targets

- **Frontend Dashboard:** Vercel / Netlify (Static SPA deployment)
- **Backend Service:** Render / Railway / AWS ECS (Node.js LTS runtime)
- **ML Inference Microservice:** Render / Railway / Fly.io / Docker (`ml/Dockerfile`, `ml/requirements-serving.txt`)
- **Database:** MongoDB Atlas (M0 / Dedicated Cluster)

---

## 2. Docker Compose Deployment (Self-Hosted)

A unified `docker-compose.yml` is provided at the repository root:

```bash
# Build and run all services in detached mode
docker-compose up --build -d

# Check service logs
docker-compose logs -f
```

---

## 3. Local Development (Independent Run)

### Backend Service:
```bash
cd backend
npm install
npm run dev
# Starts at http://localhost:5000
```

### ML FastAPI Microservice (`serving/app.py`):
```bash
cd ml
pip install -r requirements-serving.txt
uvicorn serving.app:app --host 0.0.0.0 --port 8000
# Starts at http://localhost:8000
```

### Frontend Dashboard:
```bash
cd frontend
npm install
npm run dev
# Starts at http://localhost:5173
```
