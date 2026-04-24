# Facilitator runbook: MongoDB developer workshop (90 minutes)

Use this document to lead the session. Attendees follow [README.md](README.md) for environment setup; this runbook adds **timing**, **talking points**, and **exact file paths** for scripts and index definitions.

---

## Before the session

1. Confirm **Atlas** cluster is **M10 or higher** (Vector Search tier requirement—see [README prerequisites](README.md#prerequisites-atlas-tier-and-search)).
2. Pre-create **Search** and **Vector Search** indexes if time is tight (indexes build asynchronously), or start them during Block A.
3. Verify `mongosh`, Python 3, and `.env` with a working `MONGODB_URI` on a **replica set** SRV connection string.

---

## Block A (~8 min): Agent Skills + MCP

**Goal:** Show that MongoDB provides official agent context for Cursor and other tools.

- Open [mongodb/agent-skills](https://github.com/mongodb/agent-skills).
- In Cursor: install MongoDB plugin or run `/add-plugin mongodb`.
- Optional: configure [MongoDB MCP Server](https://www.mongodb.com/docs/mcp-server/) and run one natural-language read against `demo.products` after data exists (ties to **mongodb-natural-language-querying**).

**Files:** [README.md §3](README.md#3-install-mongodb-agent-skills-cursor)

---

## Block B (~28 min): `mongosh` CRUD + polymorphism

**Goal:** Create `demo` / `products`, insert four catalog items, read, partial update with `availability`, query documents with and without the new field (polymorphic pattern).

### Load environment (bash)

```bash
cd bn-mongodb-demo
set -a && source .env && set +a
```

### Option 1: Interactive `mongosh`

```bash
mongosh "$MONGODB_URI"
```

Paste stages from [README.md §4](README.md#4-crud-in-mongosh-product-catalog) or from the script files below.

### Option 2: Run script files

```bash
mongosh "$MONGODB_URI" --file scripts/mongosh/01_insert_products.js
mongosh "$MONGODB_URI" --file scripts/mongosh/02_read.js
mongosh "$MONGODB_URI" --file scripts/mongosh/03_update_availability.js
mongosh "$MONGODB_URI" --file scripts/mongosh/04_polymorphism_queries.js
```

Optional delete example:

```bash
mongosh "$MONGODB_URI" --file scripts/mongosh/05_delete_example.js
```

**Talking point:** Subdocuments use `store2hrPickup` for two-hour pickup (clear field name, valid JavaScript identifier).

**Files:**

| Step | Script |
|------|--------|
| Insert | [scripts/mongosh/01_insert_products.js](scripts/mongosh/01_insert_products.js) |
| Read | [scripts/mongosh/02_read.js](scripts/mongosh/02_read.js) |
| Update | [scripts/mongosh/03_update_availability.js](scripts/mongosh/03_update_availability.js) |
| Polymorphism | [scripts/mongosh/04_polymorphism_queries.js](scripts/mongosh/04_polymorphism_queries.js) |
| Delete (optional) | [scripts/mongosh/05_delete_example.js](scripts/mongosh/05_delete_example.js) |

**Bonus if time (~5–7 min):** index + explain — [scripts/mongosh/06_index_and_explain.js](scripts/mongosh/06_index_and_explain.js)

---

## Block C (~15 min): HA read loop

**Goal:** Run continuous reads with **default read preference** (primary)—**no** `setReadPref`—while triggering **primary failover** (Atlas: cluster → … → **Test failover**, or `replSetStepDown` on self-hosted). Show that the **driver/shell retries** reads (and applications see the same for writes) while a primary is elected.

**Visual supplement (5 min, optional or homework):** Open **[MongoDB HA Demo](https://mongodbunpacked.com/ha-demo.html)** (MongoDB Unpacked). It is an interactive browser demo of **replica sets**, **sharded clusters**, and **multi-region** layouts (single vs multi-region, majority, read-only nodes). Attendees can click nodes to simulate failure/recovery, toggle **read preference** and **write concern**, and use **Kill Primary** / **Auto Demo** to see elections and latency—useful context before or after the live `ha_read_loop.sh` exercise.

### Terminal 1

```bash
set -a && source .env && set +a
chmod +x ha_read_loop.sh
./ha_read_loop.sh
```

### Terminal 2

Trigger failover on your cluster. Narrate: short errors or pauses are normal; driver/shell retries; writes need a primary.

**Talking point:** With default settings, clients **retry** after server selection / not-primary errors during election; you may see short failures, then success. Writes also resume once a new primary exists (same retry story from app perspective).

**Optional contrast — `secondaryPreferred`:** Not used in `ha_read_loop.sh`, but worth one slide: prefer secondaries for reads when **staleness is OK**, to **scale read throughput** and reduce load on the primary; during failover, reads can often **keep working on secondaries** while there is no primary. Tradeoff: replication lag. See [README — When to use secondaryPreferred](README.md#when-to-use-secondarypreferred-read-preference).

**File:** [ha_read_loop.sh](ha_read_loop.sh)

---

## Block D (~32 min): Atlas Search + Vector Search

### D1 — Atlas Search (lexical)

1. In **Atlas → Search → Create Search Index** on database `demo`, collection `products`.
2. Use **JSON Editor** and paste [indexes/atlas-search-index.json](indexes/atlas-search-index.json) (adjust name/analyzer if your UI requires).
3. Wait until status is **Active** (can take several minutes—see [README prerequisites](README.md)).

4. Edit `SEARCH_INDEX_NAME` at the top of [scripts/mongosh/07_atlas_search.js](scripts/mongosh/07_atlas_search.js) so it matches the index name in Atlas, then run:

```bash
set -a && source .env && set +a
mongosh "$MONGODB_URI" --file scripts/mongosh/07_atlas_search.js
```

### D2 — Vector Search (Voyage embeddings)

1. **Vector index:** Atlas → Search → **Create Vector Search Index** (or JSON) using [indexes/vector-search-index.json](indexes/vector-search-index.json). Set **`numDimensions`** to match the dimension printed by the Python script (default Voyage `voyage-4` embeddings are typically **1024**—confirm in script output).

2. **Embed and store vectors, then run vector search:**

```bash
set -a && source .env && set +a
python embed_products.py
python vector_search.py
```

- [embed_products.py](embed_products.py) — Voyage **document** embeddings, writes `embedding`, prints **dimension** (use it for the Vector Search index JSON’s `numDimensions` if needed).
- [vector_search.py](vector_search.py) — Voyage **query** embedding, runs **`$vectorSearch`** on `VECTOR_INDEX_NAME`. Optional CLI args: custom query string.

3. **Env:** Set `VECTOR_INDEX_NAME` in `.env` to the vector index name in Atlas (see [env.example](env.example)).

**Files:**

| Artifact | Path |
|----------|------|
| Atlas Search index JSON | [indexes/atlas-search-index.json](indexes/atlas-search-index.json) |
| Vector Search index JSON | [indexes/vector-search-index.json](indexes/vector-search-index.json) |
| Document embeddings | [embed_products.py](embed_products.py) |
| `$vectorSearch` query | [vector_search.py](vector_search.py) |

---

## Block E (~7 min): Recap

- Flexible schema / polymorphism (some products have `availability`, some do not).
- Replica sets and read preference during failover.
- Two search layers: **lexical** (Atlas Search) vs **semantic** (Vector Search + embeddings).

---

## Risk checklist (facilitator)

| Risk | Mitigation |
|------|------------|
| Search index not **Active** | Start index creation early; have a pre-baked cluster. |
| Vector **numDimensions** mismatch | Run `embed_products.py` first; use printed dimension in Atlas JSON. |
| HA demo flat | Confirm URI is **replica set**, not standalone `mongod`. |

---

## Quick reference: repo map

```
README.md                 # Attendee setup + concepts
WORKSHOP.md               # This facilitator runbook
test.sh                   # Full run + 99_cleanup (drop DB + search indexes)
scripts/mongosh/99_cleanup.js
ha_read_loop.sh           # HA read loop (sources .env)
embed_products.py         # Voyage document embeddings
vector_search.py          # $vectorSearch (after embeds)
scripts/mongosh/*.js      # CRUD + search snippets
indexes/*.json            # Atlas Search / Vector Search definitions
```
