"""QMS operation tables (ISO 9001 §8.2-8.6)

Revision ID: d5e6f7a8b9c0
Revises: c4d5e6f7a8b9
Create Date: 2025-12-06
"""

import sqlalchemy as sa
from alembic import op

revision = "d5e6f7a8b9c0"
down_revision = "c4d5e6f7a8b9"
branch_labels = None
depends_on = None


def _common(sa):
    return [
        sa.Column("id", sa.String(), primary_key=True),
        sa.Column("org_id", sa.String(), sa.ForeignKey("organizations.id"), nullable=False),
        sa.Column("standard_code", sa.String(), nullable=False, server_default="ISO 9001:2026"),
        sa.Column("clause_code", sa.String(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
    ]


def upgrade() -> None:
    op.create_table(
        "customer_requirements",
        *_common(sa),
        sa.Column("customer", sa.String(), nullable=False),
        sa.Column("ref", sa.String(), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("status", sa.String(), nullable=False, server_default="determined"),
    )
    op.create_table(
        "design_projects",
        *_common(sa),
        sa.Column("title", sa.String(), nullable=False),
        sa.Column("product_service", sa.String(), nullable=True),
        sa.Column("stage", sa.String(), nullable=True),
        sa.Column("lead", sa.String(), nullable=True),
        sa.Column("status", sa.String(), nullable=False, server_default="planning"),
        sa.Column("description", sa.Text(), nullable=True),
    )
    op.create_table(
        "production_orders",
        *_common(sa),
        sa.Column("order_ref", sa.String(), nullable=False),
        sa.Column("product_service", sa.String(), nullable=False),
        sa.Column("quantity", sa.String(), nullable=True),
        sa.Column("planned_date", sa.Date(), nullable=True),
        sa.Column("status", sa.String(), nullable=False, server_default="planned"),
        sa.Column("identification", sa.Text(), nullable=True),
        sa.Column("preservation", sa.Text(), nullable=True),
    )
    op.create_table(
        "release_records",
        *_common(sa),
        sa.Column("release_ref", sa.String(), nullable=False),
        sa.Column("item_ref", sa.String(), nullable=False),
        sa.Column("criteria", sa.Text(), nullable=True),
        sa.Column("decision", sa.String(), nullable=False, server_default="released"),
        sa.Column("released_by", sa.String(), nullable=True),
        sa.Column("release_date", sa.Date(), nullable=True),
    )


def downgrade() -> None:
    for table in ("release_records", "production_orders", "design_projects", "customer_requirements"):
        op.drop_table(table)
