"""knowledge_chunks.embedding nullable for no-embedding ingest

Revision ID: e6f7a8b9c0d1
Revises: d5e6f7a8b9c0
Create Date: 2026-12-06

Allows standards to be ingested without an embeddings provider — chunks
are stored with ``embedding = NULL`` and remain searchable via keyword /
full-text search. Semantic (vector) search simply skips them.
"""

import sqlalchemy as sa
from alembic import op

revision = "e6f7a8b9c0d1"
down_revision = "d5e6f7a8b9c0"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("ALTER TABLE knowledge_chunks ALTER COLUMN embedding DROP NOT NULL")
    else:
        # SQLite: recreate the table without the NOT NULL constraint.
        with op.batch_alter_table("knowledge_chunks") as batch:
            batch.alter_column("embedding", sa.Text(), nullable=True)


def downgrade() -> None:
    # Rows with NULL embeddings must be removed before restoring NOT NULL.
    op.execute("DELETE FROM knowledge_chunks WHERE embedding IS NULL")
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("ALTER TABLE knowledge_chunks ALTER COLUMN embedding SET NOT NULL")
    else:
        with op.batch_alter_table("knowledge_chunks") as batch:
            batch.alter_column("embedding", sa.Text(), nullable=False)
