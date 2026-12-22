"""Initial schema: users, categories, claims, claim_notes, change_logs.

Revision ID: 0001_initial
Revises:
Create Date: 2026-12-22
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import mysql

revision = '0001_initial'
down_revision = None
branch_labels = None
depends_on = None

ID = mysql.BIGINT(unsigned=True)


def upgrade():
    op.create_table(
        'users',
        sa.Column('id', ID, primary_key=True, autoincrement=True),
        sa.Column('name', sa.String(100), nullable=False),
        sa.Column('login_id', sa.String(50), nullable=False),
        sa.Column('password_hash', sa.String(255), nullable=False),
        sa.Column('email', sa.String(254), nullable=False),
        sa.Column('role', sa.Enum('manager', 'staff', name='user_role'), nullable=False),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='1'),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint('login_id', name='uq_users_login_id'),
    )
    op.create_table(
        'categories',
        sa.Column('id', ID, primary_key=True, autoincrement=True),
        sa.Column('name_en', sa.String(100), nullable=False),
        sa.Column('name_ja', sa.String(100), nullable=False),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='1'),
        sa.Column('sort_order', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
    )
    op.create_table(
        'claims',
        sa.Column('id', ID, primary_key=True, autoincrement=True),
        sa.Column('claim_number', sa.String(20), nullable=False),
        sa.Column('customer_name', sa.String(100), nullable=False),
        sa.Column('customer_email', sa.String(254), nullable=False),
        sa.Column('customer_phone', sa.String(30), nullable=True),
        sa.Column('category_id', ID, sa.ForeignKey('categories.id', name='fk_claims_category'), nullable=False),
        sa.Column('description', sa.Text(), nullable=False),
        sa.Column('order_number', sa.String(100), nullable=True),
        sa.Column('status', sa.Enum('new', 'in_progress', 'resolved', 'closed', name='claim_status'),
                  nullable=False, server_default='new'),
        sa.Column('priority', sa.Enum('high', 'medium', 'low', name='claim_priority'),
                  nullable=False, server_default='medium'),
        sa.Column('assignee_id', ID, sa.ForeignKey('users.id', name='fk_claims_assignee'), nullable=True),
        sa.Column('language', sa.Enum('en', 'ja', name='claim_language'), nullable=False, server_default='en'),
        sa.Column('submitted_at', sa.DateTime(), nullable=False),
        sa.Column('due_at', sa.DateTime(), nullable=False),
        sa.Column('resolved_at', sa.DateTime(), nullable=True),
        sa.Column('closed_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint('claim_number', name='uq_claims_claim_number'),
    )
    op.create_index('ix_claims_submitted_at', 'claims', ['submitted_at'])
    op.create_index('ix_claims_status_due_at', 'claims', ['status', 'due_at'])
    op.create_index('ix_claims_assignee_status', 'claims', ['assignee_id', 'status'])
    op.create_table(
        'claim_notes',
        sa.Column('id', ID, primary_key=True, autoincrement=True),
        sa.Column('claim_id', ID, sa.ForeignKey('claims.id', name='fk_claim_notes_claim'), nullable=False),
        sa.Column('author_id', ID, sa.ForeignKey('users.id', name='fk_claim_notes_author'), nullable=False),
        sa.Column('body', sa.Text(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
    )
    op.create_index('ix_claim_notes_claim_id', 'claim_notes', ['claim_id'])
    op.create_table(
        'change_logs',
        sa.Column('id', ID, primary_key=True, autoincrement=True),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column('actor_type', sa.Enum('user', 'system', 'customer', name='change_actor_type'), nullable=False),
        sa.Column('actor_user_id', ID, sa.ForeignKey('users.id', name='fk_change_logs_actor'), nullable=True),
        sa.Column('target_type', sa.Enum('claim', 'user', 'category', name='change_target_type'), nullable=False),
        sa.Column('target_id', ID, nullable=False),
        sa.Column('change_type', sa.Enum('new_claim', 'assignment', 'priority', 'status', 'note',
                                         'staff_account', 'category', name='change_type'), nullable=False),
        sa.Column('before_value', sa.String(255), nullable=True),
        sa.Column('after_value', sa.String(255), nullable=True),
        sa.Column('summary', sa.String(500), nullable=False),
    )
    op.create_index('ix_change_logs_created_at', 'change_logs', ['created_at'])
    op.create_index('ix_change_logs_change_type', 'change_logs', ['change_type'])
    op.create_index('ix_change_logs_target', 'change_logs', ['target_type', 'target_id'])


def downgrade():
    op.drop_table('change_logs')
    op.drop_table('claim_notes')
    op.drop_table('claims')
    op.drop_table('categories')
    op.drop_table('users')
