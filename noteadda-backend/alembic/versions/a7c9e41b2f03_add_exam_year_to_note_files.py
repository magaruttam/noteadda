"""add exam_year to note_files

Revision ID: a7c9e41b2f03
Revises: 1528186a7654
Create Date: 2026-12-01 12:22:15

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql

# revision identifiers, used by Alembic.
revision: str = 'a7c9e41b2f03'
down_revision: Union[str, Sequence[str], None] = '1528186a7654'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add exam_year column to note_files."""
    op.add_column(
        'note_files',
        sa.Column('exam_year', mysql.SMALLINT(unsigned=True), nullable=True),
    )


def downgrade() -> None:
    """Remove exam_year column from note_files."""
    op.drop_column('note_files', 'exam_year')
