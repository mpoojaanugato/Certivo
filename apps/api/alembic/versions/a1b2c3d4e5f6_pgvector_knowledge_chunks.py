"""pgvector embeddings for knowledge chunks

Revision ID: a1b2c3d4e5f6
Revises: 573aa90c1d93
Create Date: 2026-12-05

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'a1b2c3d4e5f6'
down_revision = '573aa90c1d93'
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    is_pg = bind.dialect.name == "postgresql"
    if is_pg:
        op.execute("CREATE EXTENSION IF NOT EXISTS vector")

    op.drop_index('ix_knowledge_chunks_standard_code', table_name='knowledge_chunks')
    op.drop_table('knowledge_chunks')

    embedding_col = sa.Column('embedding', sa.JSON(), nullable=False)
    if is_pg:
        from app.config import settings
        from pgvector.sqlalchemy import Vector

        embedding_col = sa.Column('embedding', Vector(settings.embedding_dimensions), nullable=False)

    op.create_table(
        'knowledge_chunks',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('document_id', sa.String(), nullable=False),
        sa.Column('standard_code', sa.String(), nullable=False),
        sa.Column('clause_code', sa.String(), nullable=True),
        sa.Column('clause_title', sa.String(), nullable=True),
        sa.Column('page', sa.Integer(), nullable=True),
        sa.Column('chunk_index', sa.Integer(), nullable=False),
        sa.Column('content', sa.Text(), nullable=False),
        embedding_col,
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.ForeignKeyConstraint(['document_id'], ['knowledge_documents.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_knowledge_chunks_standard_code', 'knowledge_chunks', ['standard_code'])
    if is_pg:
        op.execute(
            "CREATE INDEX ix_knowledge_chunks_embedding_hnsw "
            "ON knowledge_chunks USING hnsw (embedding vector_cosine_ops)"
        )


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("DROP INDEX IF EXISTS ix_knowledge_chunks_embedding_hnsw")
    op.drop_index('ix_knowledge_chunks_standard_code', table_name='knowledge_chunks')
    op.drop_table('knowledge_chunks')

    op.create_table(
        'knowledge_chunks',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('document_id', sa.String(), nullable=False),
        sa.Column('standard_code', sa.String(), nullable=False),
        sa.Column('clause_code', sa.String(), nullable=True),
        sa.Column('clause_title', sa.String(), nullable=True),
        sa.Column('page', sa.Integer(), nullable=True),
        sa.Column('chunk_index', sa.Integer(), nullable=False),
        sa.Column('content', sa.Text(), nullable=False),
        sa.Column('embedding', sa.JSON(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.ForeignKeyConstraint(['document_id'], ['knowledge_documents.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_knowledge_chunks_standard_code', 'knowledge_chunks', ['standard_code'])
