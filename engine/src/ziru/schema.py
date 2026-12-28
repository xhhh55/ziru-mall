"""يكتب openapi.json: python -m ziru.schema"""

import json
from pathlib import Path

from .app import create_app
from .settings import Settings


def main() -> None:
    s = Settings.model_validate(
        {"db_url": "postgresql://x", "supabase_url": "https://x.supabase.co", "public_url": "https://x", "invoice_key": "x" * 32}
    )
    Path("openapi.json").write_text(json.dumps(create_app(s).openapi(), ensure_ascii=False, indent=1) + "\n")


if __name__ == "__main__":
    main()
