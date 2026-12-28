#!/usr/bin/env python3
"""برنامج الطباعة بالمحل. يشتغل على أي حاسبة بيها Python، بلا تنصيب أي شي ثاني.

  python ziru_print.py --server https://api.example.com --printer 192.168.1.50:9100

الطابعة: عنوان شبكة 192.168.1.50:9100، أو منفذ USB مثل /dev/usb/lp0، أو طابعة ويندوز مشتركة مثل \\\\localhost\\POS80
الرمز ينسأل عنه أول مرة وينحفظ بملف ما يقراه غيرك.
"""

import argparse
import getpass
import json
import socket
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

HOME = Path.home() / ".ziru-print.json"


def say(t: str) -> None:
    print(time.strftime("%H:%M:%S"), t, flush=True)


def load() -> dict:
    try:
        d = json.loads(HOME.read_text("utf-8"))
        return d if isinstance(d, dict) else {}
    except (OSError, ValueError):
        return {}


def save(d: dict) -> None:
    HOME.touch(mode=0o600, exist_ok=True)
    HOME.chmod(0o600)
    HOME.write_text(json.dumps(d), "utf-8")


def send(printer: str, data: bytes) -> None:
    host, _, port = printer.rpartition(":")
    if host and port.isdigit() and not printer.startswith(("/", "\\\\")):
        with socket.create_connection((host, int(port)), timeout=10) as s:
            s.sendall(data)
            s.shutdown(socket.SHUT_WR)
            # ننتظر الطابعة تسد الخط من جهتها، فنعرف إنها استلمت كلشي
            s.settimeout(3)
            try:
                while s.recv(256):
                    pass
            except (TimeoutError, ConnectionResetError):
                pass
        return
    with open(printer, "wb", buffering=0) as f:  # noqa: PTH123
        f.write(data)


class Server:
    def __init__(self, url: str, token: str) -> None:
        u = urllib.parse.urlsplit(url)
        if u.scheme != "https" and u.hostname not in ("localhost", "127.0.0.1"):
            sys.exit("عنوان السيرفر لازم يبدي بـhttps، حتى الرمز وبيانات الزبون ما تنكشف بالشبكة")
        self.url = url.rstrip("/")
        self.head = {"Authorization": f"Printer {token}", "User-Agent": "ziru-print/1"}

    def call(self, path: str, body: dict | None = None, timeout: float = 45) -> tuple[int, dict, bytes]:
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(self.url + path, data, self.head | ({"Content-Type": "application/json"} if data else {}))  # noqa: S310
        with urllib.request.urlopen(req, timeout=timeout) as r:  # noqa: S310
            return r.status, {k.lower(): v for k, v in r.headers.items()}, r.read()

    def answer(self, job: str, lease: str, ok: bool, error: str = "") -> None:
        for n in range(5):
            try:
                self.call(f"/v1/print/{job}", {"lease": lease, "ok": ok, "error": error[:200]}, 15)
                return
            except urllib.error.HTTPError as e:
                if e.code < 500 and e.code != 429:
                    return
            except OSError:
                pass
            time.sleep(1 + n * 2)


def run(srv: Server, printer: str, state: dict, once: bool = False) -> None:
    wait = 1.0
    say(f"جاهز، والطابعة {printer}")
    while True:
        try:
            code, head, data = srv.call(f"/v1/print/next?wait={0 if once else 25}")
            wait = 1.0
        except urllib.error.HTTPError as e:
            if e.code == 401:
                sys.exit("الرمز غلط، أو الطابعة انفصلت من لوحة المحل")
            say(f"السيرفر جاوب {e.code}")
            code = 0
        except OSError:
            say("ماكو نت، أحاول من جديد")
            code = 0
        if code == 0:
            time.sleep(wait)
            wait = min(wait * 2, 60)
            continue
        if code == 204:
            if once:
                return
            continue
        job, lease = head["x-job-id"], head["x-job-lease"]
        # انطبعت قبل بس الجواب ما وصل: نجاوب بلا ما نكرر الورقة
        if job in state.get("done", []):
            srv.answer(job, lease, True)
            continue
        try:
            send(printer, data)
        except OSError as e:
            say(f"الطابعة ما جاوبت: {e.strerror or type(e).__name__}")
            srv.answer(job, lease, False, f"الطابعة ما جاوبت: {type(e).__name__}")
            time.sleep(5)
            continue
        state["done"] = [*state.get("done", []), job][-50:]
        save(state)
        srv.answer(job, lease, True)
        say({"ticket": "انطبعت ورقة تجهيز", "invoice": "انطبعت فاتورة", "test": "انطبعت ورقة التجربة"}.get(head.get("x-job-kind", ""), "انطبعت ورقة"))


def main() -> None:
    a = argparse.ArgumentParser(description="برنامج الطباعة لمحلات ZIRU MALL")
    a.add_argument("--server")
    a.add_argument("--printer")
    a.add_argument("--reset", action="store_true", help="ينسى الرمز القديم")
    o = a.parse_args()
    st = {} if o.reset else load()
    st["server"] = o.server or st.get("server") or input("عنوان السيرفر: ").strip()
    st["printer"] = o.printer or st.get("printer") or input("عنوان الطابعة: ").strip()
    # الرمز ما ينكتب بالأمر، حتى ما يبين بقائمة البرامج ولا بالسجل
    st["token"] = st.get("token") or getpass.getpass("رمز الطابعة من لوحة المحل: ").strip()
    save(st)
    try:
        run(Server(st["server"], st["token"]), st["printer"], st)
    except KeyboardInterrupt:
        say("انسد")


if __name__ == "__main__":
    main()
