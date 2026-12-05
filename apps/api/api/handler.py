"""Vercel serverless entrypoint for the FastAPI app.

Vercel's Python runtime serves each file under ``/api`` as a function at the
matching path (``api/handler.py`` -> ``/api/handler``). ``vercel.json``
rewrites all incoming paths here; this wrapper strips the function prefix so
the FastAPI routes see their original paths regardless of how the platform
forwards them.
"""

from app.main import app as fastapi_app

_PREFIX = "/api/handler"


class _StripPrefix:
    def __init__(self, inner):
        self.inner = inner

    async def __call__(self, scope, receive, send):
        if scope["type"] in ("http", "websocket"):
            path = scope.get("path", "")
            if path == _PREFIX:
                scope = dict(scope, path="/")
            elif path.startswith(_PREFIX + "/"):
                scope = dict(scope, path=path[len(_PREFIX):])
        await self.inner(scope, receive, send)


app = _StripPrefix(fastapi_app)
