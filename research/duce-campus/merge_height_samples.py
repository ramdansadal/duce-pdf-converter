#!/usr/bin/env python3
"""Merge manually recorded TiTiler point responses into height-samples.json."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
load = lambda name: json.loads((ROOT / name).read_text(encoding="utf-8"))
out = load("height-samples.json")
queries = load("height-sample-queries.json") + load("height-remaining-queries.json")
patch_path = Path(sys.argv[1])
patch = json.loads(patch_path.read_text(encoding="utf-8"))
previous = {row["osm_id"]: row for row in out["samples"] if row.get("status") == "read"}
rows = []
for query in queries:
    osm_id = query["osm_id"]
    row = {key: value for key, value in query.items() if key not in ("url", "batch")}
    row["query_url"] = query["url"]
    if osm_id in previous:
        row.update({key: value for key, value in previous[osm_id].items() if key.startswith("building_") or key == "status"})
    elif str(osm_id) in patch:
        b1, b2, b3 = patch[str(osm_id)]
        row.update(status="read", building_fractional_count=b1, building_height_m_modelled=b2, building_presence_uncalibrated=b3)
    else:
        row["status"] = "pending"
    rows.append(row)
out["samples"] = rows
out["metadata"]["read_count"] = sum(row["status"] == "read" for row in rows)
out["metadata"]["pending_count"] = sum(row["status"] == "pending" for row in rows)
(ROOT / "height-samples.json").write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("read", out["metadata"]["read_count"], "pending", out["metadata"]["pending_count"])
print("pending IDs", [row["osm_id"] for row in rows if row["status"] == "pending"])
