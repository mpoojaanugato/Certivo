"""standard_clauses table for multi-standard clause trees

Revision ID: c4d5e6f7a8b9
Revises: b2c3d4e5f6a7
Create Date: 2025-12-06

Adds ``standard_clauses`` — one row per (standard_code, clause code) so
multiple ISO standards can coexist. The legacy ``iso_clauses`` table is left
untouched because its ``code`` primary key is referenced by foreign keys from
document/policy/audit tables.
"""

import sqlalchemy as sa
from alembic import op

revision = "c4d5e6f7a8b9"
down_revision = "b2c3d4e5f6a7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "standard_clauses",
        sa.Column("standard_code", sa.String(), nullable=False),
        sa.Column("code", sa.String(), nullable=False),
        sa.Column("title", sa.String(), nullable=False),
        sa.Column("parent_code", sa.String(), nullable=True),
        sa.PrimaryKeyConstraint("standard_code", "code"),
    )
    op.create_index("ix_standard_clauses_standard", "standard_clauses", ["standard_code"])


def downgrade() -> None:
    op.drop_index("ix_standard_clauses_standard", table_name="standard_clauses")
    op.drop_table("standard_clauses")
