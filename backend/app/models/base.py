from sqlalchemy import BigInteger
from sqlalchemy.dialects import mysql
from sqlalchemy.orm import DeclarativeBase

# Primary and foreign keys use BIGINT UNSIGNED on MySQL.
UnsignedBigInt = BigInteger().with_variant(mysql.BIGINT(unsigned=True), 'mysql')


class Base(DeclarativeBase):
    """Base for application models. Add an Alembic migration for each new table."""
