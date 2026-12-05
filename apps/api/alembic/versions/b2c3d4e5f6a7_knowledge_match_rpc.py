"""pgvector match function for edge-function retrieval

Revision ID: b2c3d4e5f6a7
Revises: a1b2c3d4e5f6
Create Date: 2025-12-05

Adds ``match_knowledge_chunks`` — an RPC wrapper around the pgvector HNSW
index so Supabase Edge Functions (which cannot run vector math through
PostgREST) can retrieve chunks by cosine similarity.
"""

from alembic import op

revision = "b2c3d4e5f6a7"
down_revision = "a1b2c3d4e5f6"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        CREATE OR REPLACE FUNCTION match_knowledge_chunks(
            query_embedding vector,
            p_standard text DEFAULT NULL,
            p_clause text DEFAULT NULL,
            match_count integer DEFAULT 10
        )
        RETURNS TABLE (
            standard_code text,
            clause_code text,
            clause_title text,
            page integer,
            excerpt text,
            similarity double precision
        )
        LANGUAGE sql STABLE
        SET search_path = public, extensions
        AS $$
            SELECT c.standard_code,
                   c.clause_code,
                   c.clause_title,
                   c.page,
                   left(c.content, 600) AS excerpt,
                   1 - (c.embedding <=> query_embedding) AS similarity
            FROM knowledge_chunks c
            WHERE (p_standard IS NULL OR c.standard_code = p_standard)
              AND (p_clause IS NULL
                   OR c.clause_code = p_clause
                   OR c.clause_code LIKE p_clause || '.%')
            ORDER BY c.embedding <=> query_embedding
            LIMIT match_count;
        $$;
        """
    )
    op.execute("GRANT EXECUTE ON FUNCTION match_knowledge_chunks(vector, text, text, integer) TO authenticated, anon, service_role;")  # noqa: E501
    op.execute("GRANT SELECT ON knowledge_documents TO authenticated, anon, service_role;")
    op.execute("GRANT SELECT ON knowledge_chunks TO authenticated, anon, service_role;")


def downgrade() -> None:
    op.execute("DROP FUNCTION IF EXISTS match_knowledge_chunks(vector, text, text, integer);")  # noqa: E501
