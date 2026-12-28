"""تشغيل السيرفر: python -m ziru"""

import os

import uvicorn


def config(app: object, host: str, port: int, trust: str = "127.0.0.1") -> uvicorn.Config:
    return uvicorn.Config(
        app,  # pyright: ignore[reportArgumentType]
        host=host,
        port=port,
        factory=isinstance(app, str),
        # عنوان الزبون ينقبل من هذا الوكيل بس
        proxy_headers=True,
        forwarded_allow_ips=trust,
        server_header=False,
        access_log=False,
        log_config=None,
        ws="none",
        limit_concurrency=2000,
        timeout_keep_alive=15,
        timeout_graceful_shutdown=20,
        h11_max_incomplete_event_size=16384,
    )


if __name__ == "__main__":
    uvicorn.Server(
        config(
            "ziru.app:main",
            os.environ.get("ZIRU_HOST", "127.0.0.1"),
            int(os.environ.get("ZIRU_PORT", "8000")),
            os.environ.get("ZIRU_PROXY", "127.0.0.1"),
        )
    ).run()
