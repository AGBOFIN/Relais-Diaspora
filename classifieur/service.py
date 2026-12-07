"""Mini-API HTTP du classifieur (stdlib uniquement).

Endpoints :
  GET  /health    → {"status": "ok"}
  POST /classify  → body {"text": "..."} → résultat de classify()

Usage : python service.py [--port 8080]
Le backend Laravel (quand il existera) appellera POST /classify avant
diffusion d'un message ; ce service ne journalise que score/décision.
"""

from __future__ import annotations

import argparse
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from detect import classify

MAX_BODY = 64 * 1024  # 64 Ko : un message n'excède jamais cela.


class Handler(BaseHTTPRequestHandler):
    server_version = "RelaisClassifieur/0.1"

    def _send(self, code: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:  # noqa: N802 (API http.server)
        if self.path == "/health":
            self._send(200, {"status": "ok"})
        else:
            self._send(404, {"message": "Not found."})

    def do_POST(self) -> None:  # noqa: N802
        if self.path != "/classify":
            self._send(404, {"message": "Not found."})
            return
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_BODY:
            self._send(413, {"message": "Corps vide ou trop volumineux."})
            return
        try:
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
            text = payload["text"]
            if not isinstance(text, str) or not text.strip():
                raise ValueError
        except (ValueError, KeyError, UnicodeDecodeError):
            self._send(422, {"message": "Body JSON invalide : {\"text\": \"...\"} requis."})
            return
        self._send(200, classify(text))

    def log_message(self, fmt: str, *args: object) -> None:  # logs sobres
        print(f"[classifieur] {self.address_string()} {fmt % args}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Classifieur de contacts Relais Diaspora")
    parser.add_argument("--port", type=int, default=8080)
    parser.add_argument("--host", default="0.0.0.0")
    args = parser.parse_args()
    server = ThreadingHTTPServer((args.host, args.port), Handler)
    print(f"Classifieur sur http://{args.host}:{args.port} (POST /classify)")
    server.serve_forever()


if __name__ == "__main__":
    main()
