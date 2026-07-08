from slowapi import Limiter
from slowapi.util import get_remote_address

# Bare instance so routers can import `limiter` for per-route @limiter.limit(...)
# decorators without circular-importing main.py. Wiring (app.state binding,
# exception handler, middleware, the 60/min default) happens in main.py only.
limiter = Limiter(key_func=get_remote_address, default_limits=["60/minute"])
