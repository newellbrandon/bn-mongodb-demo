#!/usr/bin/env python3
"""
Embed product text with Voyage AI and store vectors on demo.products.
Prints embedding dimension — must match indexes/vector-search-index.json numDimensions.

Run vector_search.py afterward to query with $vectorSearch.

Requires: MONGODB_URI, VOYAGEAI_API_KEY, VOYAGEAI_MODEL in .env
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

    if not uri:
        print("error: MONGODB_URI is not set", file=sys.stderr)
        return 1
    if not api_key:
        print("error: VOYAGEAI_API_KEY is not set", file=sys.stderr)
        return 1

    client = MongoClient(uri)
    coll = client["demo"]["products"]
    docs = list(coll.find({}))
    if not docs:
        print("error: no documents in demo.products — run scripts/mongosh/01_insert_products.js first", file=sys.stderr)
        return 1

    texts = [f"{d.get('description', '')} {d.get('model', '')}".strip() for d in docs]
    vo = voyageai.Client(api_key=api_key)
    emb = vo.embed(texts=texts, model=model, input_type="document")
    vectors = emb.embeddings
    dim = len(vectors[0])
    print(f"Embedding dimension: {dim}")
    print("Ensure indexes/vector-search-index.json uses the same numDimensions (default file uses 1024 for voyage-4).")

    for doc, vec in zip(docs, vectors):
        coll.update_one({"_id": doc["_id"]}, {"$set": {"embedding": vec}})

    print(f"Updated {len(docs)} documents with embedding field.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
