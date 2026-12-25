"""Run with python -m app.index_worker after initializing the database."""
import logging
import signal
from threading import Event, Thread
import time
from fastapi import HTTPException
from sqlalchemy.exc import SQLAlchemyError
from app.api.documents import process_job
from app.core.database import SessionLocal
from app.models.all_models import IndexJob, WorkerHeartbeat
from app.services.document_processor import DocumentProcessor
from app.core.config import settings


def tick():
    with SessionLocal() as db:
        job = db.query(IndexJob).filter(IndexJob.available_at <= time.time()).order_by(
            IndexJob.available_at, IndexJob.document_id
        ).first()
        if not job:
            return False
        document_id = job.document_id
    try:
        process_job(document_id)
    except HTTPException as exc:
        logging.warning("Indexing %s ended with status %d", document_id, exc.status_code)
    return True


def heartbeat(stop):
    while not stop.is_set():
        try:
            with SessionLocal() as db:
                db.merge(WorkerHeartbeat(name="index", last_seen=time.time()))
                db.commit()
        except SQLAlchemyError:
            logging.warning("Waiting for indexing database")
        stop.wait(10)


def main():
    if settings.OCR_REQUIRED and not DocumentProcessor.ocr_available():
        raise SystemExit("Missing worker OCR models")
    stop = Event()
    for sig in (signal.SIGTERM, signal.SIGINT):
        signal.signal(sig, lambda *_: stop.set())
    Thread(target=heartbeat, args=(stop,), daemon=True).start()
    while not stop.is_set():
        try:
            if not tick():
                stop.wait(1)
        except SQLAlchemyError:
            logging.warning("Index queue unavailable, retrying")
            stop.wait(5)


if __name__ == "__main__":
    main()
