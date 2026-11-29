"""Optional evidence check on the configured local judge endpoint."""
from .client import Settings, default_client, request_json


def check(value, quote, *, client=None):
    return request_json(client or default_client(),
        'Does the verbatim quote support the proposed value? Return {"supported":true|false,"reason":""}.',
        {"value": value, "quote": quote}, model=Settings().judge)
