import sys
import traceback
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .database import Base, engine, SessionLocal
from . import models  # noqa: F401 — register tables
from .realtime import ws_endpoint
from .seed import seed
from .routers import (
    dashboard, patients, appointments, invoices, doctors,
    beds, er, pharmacy, prescriptions, labs, ehr, messages, misc, auth,
    settings as settings_router,
    audit as audit_router,
    notifications as notifications_router,
    allergies as allergies_router,
    orders as orders_router,
    workflow as workflow_router,
    action_queue as action_queue_router,
    search as search_router,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed(db)
    finally:
        db.close()
    yield


app = FastAPI(title="Meditech Hospital API", version="2.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(settings_router.router)
app.include_router(audit_router.router)
app.include_router(notifications_router.router)
app.include_router(allergies_router.router)
app.include_router(orders_router.router)
app.include_router(workflow_router.router)
app.include_router(action_queue_router.router)
app.include_router(search_router.router)
app.include_router(dashboard.router)
app.include_router(patients.router)
app.include_router(doctors.router)
app.include_router(appointments.router)
app.include_router(invoices.router)
app.include_router(beds.router)
app.include_router(er.router)
app.include_router(pharmacy.router)
app.include_router(prescriptions.router)
app.include_router(labs.router)
app.include_router(ehr.router)
app.include_router(messages.router)
app.include_router(misc.router)


@app.websocket("/ws")
async def websocket_route(websocket: WebSocket):
    await ws_endpoint(websocket)


@app.exception_handler(Exception)
async def _all_exceptions(request: Request, exc: Exception):
    with open("c:/Users/pedda/Source/Main/HosptialWeb/backend/error.log", "a") as f:
        f.write(f"\n=== {request.method} {request.url.path} ===\n")
        f.write(traceback.format_exc())
        f.flush()
    return JSONResponse(status_code=500, content={"detail": f"{type(exc).__name__}: {exc}"})


@app.get("/api/health")
def health():
    return {"ok": True}
