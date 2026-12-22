"""Sign-in limit: count wrong passwords in a row and lock the ID for a while.

Revision ID: 0002_login_lock
Revises: 0001_initial
Create Date: 2026-12-22
"""
import sqlalchemy as sa
from alembic import op

revision = '0002_login_lock'
down_revision = '0001_initial'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('users', sa.Column('failed_logins', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('users', sa.Column('locked_until', sa.DateTime(), nullable=True))


def downgrade():
    op.drop_column('users', 'locked_until')
    op.drop_column('users', 'failed_logins')
