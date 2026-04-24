#!/usr/bin/env python3
"""
Run a sample $vectorSearch on demo.products after documents have an `embedding` field.
Embeds the query with Voyage (input_type=query) so it matches index semantics.

Run after: embed_products.py
Requires: MONGODB_URI, VOYAGEAI_API_KEY, VOYAGEAI_MODEL, VECTOR_INDEX_NAME in .env
Optional argv: custom query string (default: "battery powered tools")
"""

from __future__ import annotations

import os
import sys

from dotenv import load_dotenv
from pymongo import MongoClient
import voyageai


def main() -> int:
    load_dotenv()
    uri = os.environ.get("MONGODB_URI")
    api_key = os.environ.get("VOYAGEAI_API_KEY")
    model = os.environ.get("VOYAGEAI_MODEL", "voyage-4")
    vector_index = os.environ.get("VECTOR_INDEX_NAME", "vector_index")
    query_text = " ".join(sys.argv[1:]) if len(sys.argv) > 1 else "battery powered tools"

    if not uri:
        print("error: MONGODB_URI is not set", file=sys.stderr)
        return 1
    if not api_key:
        print("error: VOYAGEAI_API_KEY is not set", file=sys.stderr)
        return 1

    client = MongoClient(uri)
    coll = client["demo"]["products"]
    sample = coll.find_one({"embedding": {"$exists": True}})
    if not sample or not sample.get("embedding"):
        print(
            "error: no documents with embedding field — run embed_products.py first",
            file=sys.stderr,
        )
        return 1

    dim = len(sample["embedding"])
    vo = voyageai.Client(api_key=api_key)
    qemb = vo.embed(texts=[query_text], model=model, input_type="query")
    qvec = qemb.embeddings[0]
    if len(qvec) != dim:
        print(
            f"error: query vector dim {len(qvec)} != document embedding dim {dim}",
            file=sys.stderr,
        )
        return 1

    pipeline = [
        {
            "$vectorSearch": {
                "index": vector_index,
                "path": "embedding",
                "queryVector": qvec,
                "numCandidates": 50,
                "limit": 4,
            }
        },
        {
            "$project": {
                "sku": 1,
                "description": 1,
                "score": {"$meta": "vectorSearchScore"},
            }
        },
    ]

    print(
        f'$vectorSearch index="{vector_index}" query="{query_text}"', flush=True
    )
    try:
        n = 0
        for row in coll.aggregate(pipeline):
            print(row, flush=True)
            n += 1
        if n == 0:
            print(
                "warning: no results (index name, numDimensions, or index not Active?)",
                file=sys.stderr,
                flush=True,
            )
            return 0
    except Exception as exc:
        print(
            "Vector search failed (create Vector Search index in Atlas; set VECTOR_INDEX_NAME):",
            exc,
            file=sys.stderr,
        )
        return 0

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
