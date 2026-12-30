from alembic import op
revision = '001'
down_revision = None
branch_labels = None
depends_on = None

def upgrade():
    op.execute('CREATE EXTENSION IF NOT EXISTS postgis')
    op.execute('''CREATE TABLE places (id text PRIMARY KEY, data jsonb NOT NULL, is_test boolean NOT NULL)''')
    op.execute('''CREATE TABLE routes (id text PRIMARY KEY, version_id text NOT NULL UNIQUE, destination_id text NOT NULL REFERENCES places(id), status text NOT NULL, valid_until date NOT NULL, is_test boolean NOT NULL, data jsonb NOT NULL)''')
    op.execute('''CREATE TABLE segments (id text PRIMARY KEY, version_id text NOT NULL REFERENCES routes(version_id), position integer NOT NULL, data jsonb NOT NULL, geometry geometry(LineString,4326) NOT NULL, UNIQUE(version_id, position))''')
    op.execute('''CREATE TABLE reports (id uuid PRIMARY KEY, version_id text NOT NULL REFERENCES routes(version_id), segment_id text NOT NULL REFERENCES segments(id), kind text NOT NULL, category text, body text, status text NOT NULL DEFAULT 'pending', receipt_digest text NOT NULL, idempotency_key text NOT NULL, request_digest text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(receipt_digest,idempotency_key))''')

def downgrade():
    op.execute('DROP TABLE reports, segments, routes, places')
