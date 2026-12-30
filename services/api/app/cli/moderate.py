import argparse
import uuid
from sqlalchemy import text
from app.db import engine

parser = argparse.ArgumentParser(description='Moderate one pending report; does not publish an obstacle')
parser.add_argument('report_id', type=uuid.UUID)
parser.add_argument('decision', choices=['accepted', 'rejected'])
args = parser.parse_args()
with engine.begin() as conn:
    result = conn.execute(text("UPDATE reports SET status=:status, updated_at=now() WHERE id=:id AND status='pending' RETURNING id"), {'status':args.decision, 'id':args.report_id}).first()
    if result is None:
        raise SystemExit('Report not found or already moderated')
print(f'{result.id}: {args.decision}; no obstacle was published')
