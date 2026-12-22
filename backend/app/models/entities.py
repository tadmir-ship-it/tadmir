"""Tables for the Customer Claim CRM (spec §5 key data).

All times are stored in UTC (DATETIME without time zone).
"""
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, Index, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base, UnsignedBigInt

ROLES = ('manager', 'staff')
STATUSES = ('new', 'in_progress', 'resolved', 'closed')
PRIORITIES = ('high', 'medium', 'low')
LANGUAGES = ('en', 'ja')
ACTOR_TYPES = ('user', 'system', 'customer')
TARGET_TYPES = ('claim', 'user', 'category')
CHANGE_TYPES = ('new_claim', 'assignment', 'priority', 'status', 'note', 'staff_account', 'category')


class User(Base):
    __tablename__ = 'users'

    id: Mapped[int] = mapped_column(UnsignedBigInt, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(100))
    login_id: Mapped[str] = mapped_column(String(50), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    email: Mapped[str] = mapped_column(String(254))
    role: Mapped[str] = mapped_column(Enum(*ROLES, name='user_role'))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default='1')
    # Sign-in limit: wrong passwords in a row, and until when (UTC) the ID is locked.
    failed_logins: Mapped[int] = mapped_column(Integer, default=0, server_default='0')
    locked_until: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now())


class Category(Base):
    __tablename__ = 'categories'

    id: Mapped[int] = mapped_column(UnsignedBigInt, primary_key=True, autoincrement=True)
    name_en: Mapped[str] = mapped_column(String(100))
    name_ja: Mapped[str] = mapped_column(String(100))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default='1')
    sort_order: Mapped[int] = mapped_column(Integer, default=0, server_default='0')
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now())


class Claim(Base):
    __tablename__ = 'claims'
    __table_args__ = (
        Index('ix_claims_status_due_at', 'status', 'due_at'),
        Index('ix_claims_assignee_status', 'assignee_id', 'status'),
    )

    id: Mapped[int] = mapped_column(UnsignedBigInt, primary_key=True, autoincrement=True)
    claim_number: Mapped[str] = mapped_column(String(20), unique=True)
    customer_name: Mapped[str] = mapped_column(String(100))
    customer_email: Mapped[str] = mapped_column(String(254))
    customer_phone: Mapped[str | None] = mapped_column(String(30))
    category_id: Mapped[int] = mapped_column(UnsignedBigInt, ForeignKey('categories.id'))
    description: Mapped[str] = mapped_column(Text)
    order_number: Mapped[str | None] = mapped_column(String(100))
    status: Mapped[str] = mapped_column(Enum(*STATUSES, name='claim_status'), default='new', server_default='new')
    priority: Mapped[str] = mapped_column(Enum(*PRIORITIES, name='claim_priority'), default='medium', server_default='medium')
    assignee_id: Mapped[int | None] = mapped_column(UnsignedBigInt, ForeignKey('users.id'))
    language: Mapped[str] = mapped_column(Enum(*LANGUAGES, name='claim_language'), default='en', server_default='en')
    submitted_at: Mapped[datetime] = mapped_column(DateTime, index=True)
    due_at: Mapped[datetime] = mapped_column(DateTime)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime)
    closed_at: Mapped[datetime | None] = mapped_column(DateTime)
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now())

    category: Mapped[Category] = relationship()
    assignee: Mapped[User | None] = relationship()


class ClaimNote(Base):
    __tablename__ = 'claim_notes'

    id: Mapped[int] = mapped_column(UnsignedBigInt, primary_key=True, autoincrement=True)
    claim_id: Mapped[int] = mapped_column(UnsignedBigInt, ForeignKey('claims.id'), index=True)
    author_id: Mapped[int] = mapped_column(UnsignedBigInt, ForeignKey('users.id'))
    body: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    author: Mapped[User] = relationship()


class ChangeLog(Base):
    """One row per change (BR-08). Only managers can read it (FR-21)."""

    __tablename__ = 'change_logs'
    __table_args__ = (Index('ix_change_logs_target', 'target_type', 'target_id'),)

    id: Mapped[int] = mapped_column(UnsignedBigInt, primary_key=True, autoincrement=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), index=True)
    actor_type: Mapped[str] = mapped_column(Enum(*ACTOR_TYPES, name='change_actor_type'))
    actor_user_id: Mapped[int | None] = mapped_column(UnsignedBigInt, ForeignKey('users.id'))
    target_type: Mapped[str] = mapped_column(Enum(*TARGET_TYPES, name='change_target_type'))
    target_id: Mapped[int] = mapped_column(UnsignedBigInt)
    change_type: Mapped[str] = mapped_column(Enum(*CHANGE_TYPES, name='change_type'), index=True)
    before_value: Mapped[str | None] = mapped_column(String(255))
    after_value: Mapped[str | None] = mapped_column(String(255))
    summary: Mapped[str] = mapped_column(String(500))

    actor: Mapped[User | None] = relationship()
