import hashlib
import json
import os
import re
import uuid
from typing import Literal
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import text
from app.db import engine
from app.schemas import Place, Route, Receipt

app = FastAPI(title='Дойду API', version='1.0')
app.add_middleware(CORSMiddleware, allow_origins=[f'http://{host}:{port}' for host in ('localhost','127.0.0.1') for port in (8081,18081)], allow_methods=['GET','POST'], allow_headers=['Authorization','Content-Type','Idempotency-Key'])
PREFIX = '/api/v1'

def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()

def token_digest(auth):
    if not auth or not re.fullmatch(r'Bearer [0-9a-fA-F]{64}', auth):
        raise HTTPException(401, 'Receipt token required')
    return digest(auth[7:].lower())

def visible():
    return "status='published' AND valid_until >= CURRENT_DATE" + (" AND NOT is_test" if os.getenv('APP_ENV') != 'development' else '')

def route_payload(conn, row):
    result = dict(row.data)
    segments = conn.execute(text('SELECT data, ST_AsGeoJSON(geometry) AS geometry FROM segments WHERE version_id=:version ORDER BY position'), {'version':row.version_id})
    result['steps'] = [{**s.data, 'geometry':json.loads(s.geometry)} for s in segments]
    return result

@app.get(PREFIX + '/health/ready')
def ready():
    with engine.connect() as conn:
        conn.execute(text('SELECT 1'))
    return {'status':'ready'}

@app.get(PREFIX + '/places', response_model=list[Place])
def places():
    with engine.connect() as conn:
        return [r.data for r in conn.execute(text('SELECT data FROM places WHERE (:development OR NOT is_test) ORDER BY id'), {'development':os.getenv('APP_ENV') == 'development'})]

@app.get(PREFIX + '/routes', response_model=list[Route])
def routes():
    with engine.connect() as conn:
        return [route_payload(conn, r) for r in conn.execute(text('SELECT data,version_id FROM routes WHERE ' + visible() + ' ORDER BY id'))]

@app.get(PREFIX + '/routes/{route_id}', response_model=Route)
def route(route_id: str):
    with engine.connect() as conn:
        row = conn.execute(text('SELECT data,version_id FROM routes WHERE id=:id AND ' + visible()), {'id':route_id}).first()
        if row is None:
            raise HTTPException(404, 'Route not found')
        return route_payload(conn, row)

class Report(BaseModel):
    model_config = ConfigDict(extra='forbid')
    versionId: str = Field(min_length=1, max_length=100)
    segmentId: str = Field(min_length=1, max_length=100)
    category: str | None = Field(default=None, max_length=100)
    text: str | None = Field(default=None, max_length=2000)
    kind: Literal['barrier','confirmed']
    @model_validator(mode='after')
    def check_content(self):
        if self.kind == 'barrier' and not ((self.category and self.category.strip()) or (self.text and self.text.strip())):
            raise ValueError('A category or text is required')
        return self

@app.post(PREFIX + '/reports', status_code=201, response_model=Receipt, response_model_exclude_none=True)
def create_report(body: Report, authorization: str | None = Header(default=None), idempotency_key: str | None = Header(default=None, alias='Idempotency-Key')):
    owner = token_digest(authorization)
    if not idempotency_key or len(idempotency_key) > 128 or not idempotency_key.strip():
        raise HTTPException(422, 'Idempotency-Key required')
    fingerprint = digest(json.dumps(body.model_dump(), sort_keys=True, ensure_ascii=False))
    with engine.begin() as conn:
        existing = conn.execute(text('SELECT id,status,created_at,request_digest FROM reports WHERE receipt_digest=:owner AND idempotency_key=:key'), {'owner':owner,'key':idempotency_key}).first()
        if existing:
            if existing.request_digest != fingerprint:
                raise HTTPException(409, 'Idempotency conflict')
            return {'id':str(existing.id), 'status':existing.status, 'createdAt':existing.created_at}
        valid = conn.execute(text('SELECT 1 FROM segments s JOIN routes r ON r.version_id=s.version_id WHERE s.id=:segment AND s.version_id=:version AND ' + visible()), {'segment':body.segmentId,'version':body.versionId}).first()
        if not valid:
            raise HTTPException(422, 'Invalid or unavailable route segment')
        count = conn.execute(text("SELECT count(*) FROM reports WHERE receipt_digest=:owner AND created_at > now() - interval '1 hour'"), {'owner':owner}).scalar_one()
        if count >= 30:
            raise HTTPException(429, 'Rate limit exceeded')
        params = {'id':uuid.uuid4(), 'version':body.versionId,'segment':body.segmentId,'kind':body.kind,'category':body.category,'body':body.text,'owner':owner,'key':idempotency_key,'fingerprint':fingerprint}
        row = conn.execute(text('''INSERT INTO reports (id,version_id,segment_id,kind,category,body,receipt_digest,idempotency_key,request_digest) VALUES (:id,:version,:segment,:kind,:category,:body,:owner,:key,:fingerprint) ON CONFLICT (receipt_digest,idempotency_key) DO UPDATE SET idempotency_key=EXCLUDED.idempotency_key RETURNING id,status,created_at,request_digest'''), params).first()
        if row.request_digest != fingerprint:
            raise HTTPException(409, 'Idempotency conflict')
        return {'id':str(row.id),'status':row.status,'createdAt':row.created_at}

@app.get(PREFIX + '/reports/{report_id}', response_model=Receipt, response_model_exclude_none=True)
def read_report(report_id: uuid.UUID, authorization: str | None = Header(default=None)):
    owner = token_digest(authorization)
    with engine.connect() as conn:
        row = conn.execute(text('SELECT id,status,updated_at FROM reports WHERE id=:id AND receipt_digest=:owner'), {'id':report_id,'owner':owner}).first()
        if not row:
            raise HTTPException(404, 'Receipt not found')
        return {'id':str(row.id),'status':row.status,'updatedAt':row.updated_at}
