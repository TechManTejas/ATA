"""vault folders + document versions

Revision ID: 003
Revises: 002
Create Date: 2026-11-28
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "003"
down_revision: Union[str, None] = "002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "case_folders",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("case_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("cases.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("parent_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("case_folders.id", ondelete="CASCADE")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )
    op.create_index("ix_case_folders_case_id", "case_folders", ["case_id"])
    op.create_index("ix_case_folders_user_id", "case_folders", ["user_id"])

    op.add_column(
        "uploaded_documents",
        sa.Column("folder_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("case_folders.id", ondelete="SET NULL")),
    )
    op.add_column(
        "uploaded_documents",
        sa.Column(
            "parent_document_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("uploaded_documents.id", ondelete="SET NULL"),
        ),
    )
    op.add_column("uploaded_documents", sa.Column("version", sa.Integer(), server_default="1", nullable=False))
    op.create_index("ix_uploaded_documents_folder_id", "uploaded_documents", ["folder_id"])


def downgrade() -> None:
    op.drop_index("ix_uploaded_documents_folder_id", table_name="uploaded_documents")
    op.drop_column("uploaded_documents", "version")
    op.drop_column("uploaded_documents", "parent_document_id")
    op.drop_column("uploaded_documents", "folder_id")
    op.drop_index("ix_case_folders_user_id", table_name="case_folders")
    op.drop_index("ix_case_folders_case_id", table_name="case_folders")
    op.drop_table("case_folders")
