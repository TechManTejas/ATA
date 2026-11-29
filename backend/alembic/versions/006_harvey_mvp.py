"""Harvey MVP: statute map, treatment graph, work products

Revision ID: 006
Revises: 005
Create Date: 2026-11-29
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "006"
down_revision: Union[str, None] = "005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "statute_map",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("old_ref", sa.String(120), nullable=False),
        sa.Column("new_ref", sa.String(120), nullable=False),
        sa.Column("act_pair", sa.String(80), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("source_url", sa.String(1000), nullable=True),
        sa.Column("meta", postgresql.JSONB(), server_default=sa.text("'{}'::jsonb")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.UniqueConstraint("old_ref", "new_ref", name="uq_statute_map_pair"),
    )
    op.create_index("ix_statute_map_old_ref", "statute_map", ["old_ref"])
    op.create_index("ix_statute_map_new_ref", "statute_map", ["new_ref"])

    op.create_table(
        "judgment_nodes",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("cite_key", sa.String(120), nullable=False),
        sa.Column("name", sa.String(400), nullable=False),
        sa.Column("citation", sa.String(300), nullable=False),
        sa.Column("year", sa.Integer(), nullable=True),
        sa.Column("court", sa.String(200), nullable=True),
        sa.Column("holding", sa.Text(), nullable=True),
        sa.Column("source_url", sa.String(1000), nullable=True),
        sa.Column("meta", postgresql.JSONB(), server_default=sa.text("'{}'::jsonb")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.UniqueConstraint("cite_key"),
    )
    op.create_index("ix_judgment_nodes_cite_key", "judgment_nodes", ["cite_key"])
    op.create_index("ix_judgment_nodes_citation", "judgment_nodes", ["citation"])

    op.create_table(
        "treatment_edges",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("from_cite_key", sa.String(120), sa.ForeignKey("judgment_nodes.cite_key"), nullable=False),
        sa.Column("to_cite_key", sa.String(120), sa.ForeignKey("judgment_nodes.cite_key"), nullable=False),
        sa.Column("relation", sa.String(40), nullable=False),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("meta", postgresql.JSONB(), server_default=sa.text("'{}'::jsonb")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )
    op.create_index("ix_treatment_edges_from", "treatment_edges", ["from_cite_key"])
    op.create_index("ix_treatment_edges_to", "treatment_edges", ["to_cite_key"])

    op.create_table(
        "case_work_products",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("case_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("cases.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("title", sa.String(400), nullable=False),
        sa.Column("kind", sa.String(40), server_default="analysis", nullable=False),
        sa.Column("body_html", sa.Text(), server_default="", nullable=False),
        sa.Column("body_markdown", sa.Text(), server_default="", nullable=False),
        sa.Column("version", sa.Integer(), server_default="1", nullable=False),
        sa.Column("parent_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("case_work_products.id", ondelete="SET NULL"), nullable=True),
        sa.Column("meta", postgresql.JSONB(), server_default=sa.text("'{}'::jsonb")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )
    op.create_index("ix_case_work_products_case_id", "case_work_products", ["case_id"])
    op.create_index("ix_case_work_products_user_id", "case_work_products", ["user_id"])


def downgrade() -> None:
    op.drop_table("case_work_products")
    op.drop_table("treatment_edges")
    op.drop_table("judgment_nodes")
    op.drop_table("statute_map")
