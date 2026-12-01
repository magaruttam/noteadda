"""add semester and subject_code to note_files

Revision ID: b8d2f53c9e14
Revises: a7c9e41b2f03
Create Date: 2026-12-01 12:54:10

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'b8d2f53c9e14'
down_revision: Union[str, Sequence[str], None] = 'a7c9e41b2f03'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add semester and subject_code columns to note_files."""
    op.add_column('note_files', sa.Column('semester', sa.String(length=40), nullable=True))
    op.add_column('note_files', sa.Column('subject_code', sa.String(length=32), nullable=True))


def downgrade() -> None:
    """Remove semester and subject_code columns from note_files."""
    op.drop_column('note_files', 'subject_code')
    op.drop_column('note_files', 'semester')
