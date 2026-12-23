"""Local PostgreSQL + pgvector for development without Docker (uses the pgserver package).

    python devdb.py [name]     # prints the connection URL and keeps the server running
"""

import sys
import time
from pathlib import Path

import pgserver

data = Path(__file__).with_name(".data")
data.mkdir(exist_ok=True)
server = pgserver.get_server(data / (sys.argv[1] if len(sys.argv) > 1 else "pg"))
print(server.get_uri(), flush=True)
while True:
    time.sleep(3600)
