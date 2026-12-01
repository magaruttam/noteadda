"""add institution_name to notes

Revision ID: c9e3a64d1f25
Revises: b8d2f53c9e14
Create Date: 2026-12-01 12:59:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'c9e3a64d1f25'
down_revision: Union[str, Sequence[str], None] = 'b8d2f53c9e14'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add institution_name column to notes."""
    op.add_column('notes', sa.Column('institution_name', sa.String(length=200), nullable=True))


def downgrade() -> None:
    """Remove institution_name column from notes."""
    op.drop_column('notes', 'institution_name')
