"""Allow tools to share an HTTP transaction or open a headless session."""
from contextlib import contextmanager
import os

from ..db import make_sessionmaker


@contextmanager
def using_session(session=None):
    if session is not None:
        yield session
    else:
        with make_sessionmaker(os.getenv("AFI_DB", "sqlite:///afi.db"))() as owned:
            yield owned
            owned.commit()
