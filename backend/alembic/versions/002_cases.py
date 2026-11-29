"""cases + document/conversation case links

Revision ID: 002
Revises: 001
Create Date: 2026-11-28
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "002"
down_revision: Union[str, None] = "001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        "DO $$ BEGIN CREATE TYPE casestatus AS ENUM ('open', 'archived'); "
        "EXCEPTION WHEN duplicate_object THEN null; END $$;"
    )
    casestatus = postgresql.ENUM("open", "archived", name="casestatus", create_type=False)

    op.create_table(
        "cases",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False, index=True),
        sa.Column("title", sa.String(300), nullable=False),
        sa.Column("status", casestatus, nullable=False, server_default="open"),
        sa.Column("jurisdiction", sa.String(100)),
        sa.Column("summary", sa.Text()),
        sa.Column("meta", postgresql.JSONB(), server_default=sa.text("'{}'::jsonb")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.Column("deleted_at", sa.DateTime(timezone=True)),
    )

    op.add_column(
        "uploaded_documents",
        sa.Column("case_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("cases.id", ondelete="CASCADE"), nullable=True),
    )
    op.create_index("ix_uploaded_documents_case_id", "uploaded_documents", ["case_id"])
    op.add_column(
        "uploaded_documents",
        sa.Column("doc_kind", sa.String(40), server_default="evidence", nullable=False),
    )

    op.add_column(
        "conversations",
        sa.Column("case_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("cases.id", ondelete="SET NULL"), nullable=True),
    )
    op.create_index("ix_conversations_case_id", "conversations", ["case_id"])


def downgrade() -> None:
    op.drop_index("ix_conversations_case_id", table_name="conversations")
    op.drop_column("conversations", "case_id")
    op.drop_index("ix_uploaded_documents_case_id", table_name="uploaded_documents")
    op.drop_column("uploaded_documents", "doc_kind")
    op.drop_column("uploaded_documents", "case_id")
    op.drop_table("cases")
    op.execute("DROP TYPE IF EXISTS casestatus")
