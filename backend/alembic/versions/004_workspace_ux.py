"""saved prompts + meeting notes

Revision ID: 004
Revises: 003
Create Date: 2026-11-28
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "004"
down_revision: Union[str, None] = "003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "saved_prompts",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("category", sa.String(40), server_default="general", nullable=False),
        sa.Column("language", sa.String(16), server_default="en", nullable=False),
        sa.Column("is_shared_firm", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("meta", postgresql.JSONB(), server_default=sa.text("'{}'::jsonb")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )
    op.create_index("ix_saved_prompts_user_id", "saved_prompts", ["user_id"])

    op.create_table(
        "meeting_notes",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("case_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("cases.id", ondelete="SET NULL")),
        sa.Column("title", sa.String(300), server_default="Client call", nullable=False),
        sa.Column("transcript", sa.Text(), nullable=False),
        sa.Column("analysis", postgresql.JSONB(), server_default=sa.text("'{}'::jsonb")),
        sa.Column("language", sa.String(16), server_default="en", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )
    op.create_index("ix_meeting_notes_user_id", "meeting_notes", ["user_id"])
    op.create_index("ix_meeting_notes_case_id", "meeting_notes", ["case_id"])


def downgrade() -> None:
    op.drop_index("ix_meeting_notes_case_id", table_name="meeting_notes")
    op.drop_index("ix_meeting_notes_user_id", table_name="meeting_notes")
    op.drop_table("meeting_notes")
    op.drop_index("ix_saved_prompts_user_id", table_name="saved_prompts")
    op.drop_table("saved_prompts")
