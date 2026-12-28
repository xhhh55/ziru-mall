import importlib.util
import socketserver
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

import pytest
from conftest import OWNER, V1, V2, World

spec = importlib.util.spec_from_file_location("ziru_print", Path(__file__).parents[2] / "agent/ziru_print.py")
assert spec
assert spec.loader
agent = importlib.util.module_from_spec(spec)
spec.loader.exec_module(agent)


def add(w: World, user: str = V1, **over: Any) -> tuple[str, dict[str, str]]:
    r = w.http.post("/v1/shop/printers", json={"name": "الكاونتر"} | over, headers=w.head(user))
    assert r.status_code == 201, r.text
    d = r.json()
    return d["id"], {"authorization": f"Printer {d['token']}"}


@pytest.fixture(autouse=True)
def _clean(w: World) -> None:
    w.sql("delete from engine.printers")


def accept(w: World, oid: str, user: str = V1) -> None:
    assert w.http.post(f"/v1/shop/orders/{oid}/status", json={"status": "ok"}, headers=w.head(user)).status_code == 200


def test_accept_prints_invoice_by_itself(w: World) -> None:
    pid, h = add(w)
    o = w.place(("s1", [("s1p1", 9000, 3)]))[0]
    assert w.http.get("/v1/print/next?wait=0", headers=h).status_code == 204
    accept(w, o["id"])
    r = w.http.get("/v1/print/next?wait=0", headers=h)
    assert r.status_code == 200
    assert r.headers["x-job-kind"] == "invoice"
    assert r.content.startswith(b"\x1b@\x1dv0\x00\x48\x00")
    assert r.content.endswith(b"\x1dV\x42\x00")
    # نفس الورقة ما تنعطى مرتين وهي بالطابعة
    assert w.http.get("/v1/print/next?wait=0", headers=h).status_code == 204
    job = r.headers["x-job-id"]
    assert w.http.post(f"/v1/print/{job}", json={"lease": pid, "ok": True}, headers=h).json()["error"] == "lease"
    assert w.http.post(f"/v1/print/{job}", json={"lease": r.headers["x-job-lease"], "ok": True}, headers=h).status_code == 204
    p = w.http.get("/v1/shop/printers", headers=w.head(V1)).json()[0]
    assert (p["online"], p["waiting"], p["failed"]) == (True, 0, 0)


def test_long_poll_wakes_fast(w: World) -> None:
    pid, h = add(w)
    with ThreadPoolExecutor(1) as ex:
        t0 = time.monotonic()
        f = ex.submit(lambda: w.http.get("/v1/print/next?wait=10", headers=h))
        time.sleep(0.5)
        assert w.http.post(f"/v1/shop/printers/{pid}/test", headers=w.head(V1)).status_code == 202
        r = f.result()
    assert r.status_code == 200
    assert r.headers["x-job-kind"] == "test"
    assert time.monotonic() - t0 < 3


def test_failed_paper_comes_back_then_stops(w: World) -> None:
    pid, h = add(w)
    w.http.post(f"/v1/shop/printers/{pid}/test", headers=w.head(V1))
    for _ in range(5):
        r = w.http.get("/v1/print/next?wait=0", headers=h)
        assert r.status_code == 200
        assert (
            w.http.post(
                f"/v1/print/{r.headers['x-job-id']}", json={"lease": r.headers["x-job-lease"], "ok": False, "error": "خلص الورق"}, headers=h
            ).status_code
            == 204
        )
    assert w.http.get("/v1/print/next?wait=0", headers=h).status_code == 204
    assert w.http.get("/v1/shop/printers", headers=w.head(V1)).json()[0]["failed"] == 1


def test_lost_answer_is_retried_after_lease(w: World) -> None:
    pid, h = add(w)
    w.http.post(f"/v1/shop/printers/{pid}/test", headers=w.head(V1))
    a = w.http.get("/v1/print/next?wait=0", headers=h)
    w.sql("update engine.print_jobs set lease_until = now() - interval '1 second' where printer_id = %s", pid)
    b = w.http.get("/v1/print/next?wait=0", headers=h)
    assert a.headers["x-job-id"] == b.headers["x-job-id"]
    assert a.headers["x-job-lease"] != b.headers["x-job-lease"]
    assert w.http.post(f"/v1/print/{a.headers['x-job-id']}", json={"lease": a.headers["x-job-lease"], "ok": True}, headers=h).status_code == 409


def test_canceled_order_never_blocks_queue(w: World) -> None:
    pid, h = add(w, auto=["new"])
    o = w.place(("s1", [("s1p1", 9000, 1)]))[0]
    w.http.post(f"/v1/shop/orders/{o['id']}/status", json={"status": "cancel"}, headers=w.head(V1))
    w.http.post(f"/v1/shop/printers/{pid}/test", headers=w.head(V1))
    r = w.http.get("/v1/print/next?wait=0", headers=h)
    assert r.headers["x-job-kind"] == "test"


def test_printers_are_isolated(w: World) -> None:
    pid, h = add(w)
    _, h2 = add(w, V2, paper=58)
    o = w.place(("s1", [("s1p1", 9000, 1)]))[0]
    accept(w, o["id"])
    assert w.http.get("/v1/print/next?wait=0", headers=h2).status_code == 204
    r = w.http.get("/v1/print/next?wait=0", headers=h)
    assert w.http.post(f"/v1/print/{r.headers['x-job-id']}", json={"lease": r.headers["x-job-lease"], "ok": True}, headers=h2).status_code == 409
    assert w.http.delete(f"/v1/shop/printers/{pid}", headers=w.head(V2)).status_code == 404
    assert w.http.post(f"/v1/shop/printers/{pid}/test", headers=w.head(V2)).status_code == 404
    assert w.http.post(f"/v1/shop/orders/{o['id']}/print", json={}, headers=w.head(V2)).status_code == 404
    # الفصل يوگف الرمز بنفس اللحظة
    assert w.http.delete(f"/v1/shop/printers/{pid}", headers=w.head(V1)).status_code == 204
    assert w.http.get("/v1/print/next?wait=0", headers=h).status_code == 401


def test_token_kept_as_digest_only(w: World) -> None:
    _, h = add(w)
    tok = h["authorization"].split()[1]
    dump = str(w.sql("select * from engine.printers")) + str(w.sql("select * from engine.audit"))
    assert tok not in dump
    assert w.http.get("/v1/print/next?wait=0", headers={"authorization": f"Bearer {tok}"}).status_code == 401
    assert w.http.get("/v1/shop/orders", headers=h).status_code == 401


def test_ten_printers_at_most(w: World) -> None:
    with ThreadPoolExecutor(8) as ex:
        codes = list(ex.map(lambda i: w.http.post("/v1/shop/printers", json={"name": f"ط{i}"}, headers=w.head(V1)).status_code, range(14)))
    assert codes.count(201) == 10
    assert codes.count(409) == 4


def test_owner_prints_for_a_shop(w: World) -> None:
    add(w)
    o = w.place(("s1", [("s1p1", 9000, 1)]))[0]
    accept(w, o["id"])
    assert w.http.post(f"/v1/shop/orders/{o['id']}/print?shop=s1", json={}, headers=w.head(OWNER)).json() == {"queued": 1}
    assert w.http.post(f"/v1/shop/orders/{o['id']}/print", json={}, headers=w.head(OWNER)).status_code == 404


class FakePrinter(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    papers: list[bytes]


class _Take(socketserver.BaseRequestHandler):
    def handle(self) -> None:
        b = b""
        while d := self.request.recv(65536):
            b += d
        self.server.papers.append(b)  # type: ignore[attr-defined]


def test_shop_program_end_to_end(w: World, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """البرنامج اللي بالمحل ياخذ الفاتورة من السيرفر ويوديها لطابعة شبكة."""
    monkeypatch.setattr(agent, "HOME", tmp_path / "z.json")
    pid, h = add(w)
    with FakePrinter(("127.0.0.1", 0), _Take) as fp:
        fp.papers = []
        threading.Thread(target=fp.serve_forever, daemon=True).start()
        to = f"127.0.0.1:{fp.server_address[1]}"
        srv = agent.Server(w.url, h["authorization"].split()[1])
        o = w.place(("s1", [("s1p1", 9000, 2)]))[0]
        accept(w, o["id"])
        w.http.post(f"/v1/shop/printers/{pid}/test", headers=w.head(V1))
        state: dict[str, Any] = {}
        agent.run(srv, to, state, once=True)
        assert len(fp.papers) == 2
        assert all(p.startswith(b"\x1b@") and p.endswith(b"\x1dV\x42\x00") for p in fp.papers)
        assert {x["state"] for x in w.sql("select state from engine.print_jobs where printer_id = %s", pid)} == {"done"}
        # الجواب ضاع بالطريق: الورقة ترجع بالطابور، بس ما تنطبع مرتين
        w.sql("update engine.print_jobs set state = 'wait' where printer_id = %s", pid)
        agent.run(srv, to, state, once=True)
        assert len(fp.papers) == 2
        fp.shutdown()
    assert (tmp_path / "z.json").stat().st_mode & 0o077 == 0


def test_shop_program_refuses_plain_http() -> None:
    with pytest.raises(SystemExit):
        agent.Server("http://api.example.com", "x")
