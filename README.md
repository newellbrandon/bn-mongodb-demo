# MongoDB hands-on demo

This repository supports a guided demo for new MongoDB developers: **CRUD in `mongosh`**, **flexible (polymorphic) documents**, **high availability reads** on a replica set, and **Atlas Search** plus **Vector Search** with [Voyage AI](https://www.voyageai.com/) embeddings.

Estimated time: about **90 minutes** if you run every section.

**Facilitators:** use [WORKSHOP.md](WORKSHOP.md) for timed blocks, file paths, and risk notes.

---

## What you need first

| Requirement | Notes |
|-------------|--------|
| **MongoDB** | [mongosh](https://www.mongodb.com/docs/mongodb-shell/) installed. A **replica set** (e.g. MongoDB Atlas cluster) for the HA section—not a single-node standalone. |
| **Atlas Search & Vector Search** | Use a cluster **tier and version** that support Search and Vector Search in your org (Search indexes build asynchronously; allow a few minutes). |
| **Python 3** | For embedding scripts (`voyageai`, `pymongo`, `python-dotenv`). |
| **Cursor (optional)** | To use [MongoDB Agent Skills](https://github.com/mongodb/agent-skills) and optional [MongoDB MCP Server](https://www.mongodb.com/docs/mcp-server/). |

### Prerequisites: Atlas tier, replica set, and index build time

- **Vector Search** on Atlas requires a high-enough cluster tier (commonly **M10+**; confirm the current minimum in [Atlas Vector Search documentation](https://www.mongodb.com/docs/atlas/atlas-vector-search/vector-search-overview/) for your deployment). Free or shared tiers may not support Vector Search—verify before the workshop.
- **High availability** exercises assume a **replica set** connection string (Atlas default `mongodb+srv://…` is a replica set). A standalone `mongod` does not perform primary elections.
- **Atlas Search** and **Vector Search** indexes are built **asynchronously**. After you create an index in the Atlas UI, wait until the index shows **Active** before running `$search` or `$vectorSearch` queries; this often takes **a few minutes** but can be longer. For a live session, create indexes early or use a cluster where they are pre-built.

---

## 1. Clone and Python environment

```bash
cd bn-mongodb-demo
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

---

## 2. Configure environment variables

Copy the example file and fill in real values:

```bash
cp env.example .env
```

Edit [`.env`](env.example):

- **`MONGODB_URI`** — Connection string for your Atlas cluster (or replica set). Keep this file **out of git** (see [`.gitignore`](.gitignore)).
- **`VOYAGEAI_API_KEY`** — From your Voyage account.
- **`VOYAGEAI_MODEL`** — e.g. `voyage-4` (embedding length must match [indexes/vector-search-index.json](indexes/vector-search-index.json) `numDimensions`; [embed_products.py](embed_products.py) prints the observed dimension).
- **`VECTOR_INDEX_NAME`** — Name of the Atlas **Vector Search** index you create (default in `env.example` is `vector_index`).

Load variables in a shell when running commands:

```bash
set -a
source .env
set +a
```

Or prefix one-off commands with `export $(grep -v '^#' .env | xargs)` if your shell supports it.

---

## 3. Install MongoDB Agent Skills (Cursor)

Official skills live in **[mongodb/agent-skills](https://github.com/mongodb/agent-skills)**.

**In Cursor**, install the MongoDB plugin from the marketplace, or run:

```text
/add-plugin mongodb
```

Follow prompts, then reload if needed. Optionally install the [MongoDB MCP Server](https://github.com/mongodb-js/mongodb-mcp-server) and connect it to the same cluster so agents can run read-only checks against your data.

Relevant skills for this demo:

- **Schema design** — embed vs reference, polymorphic documents.
- **Query optimizer** — indexes and `explain`.
- **Natural language querying** — turn questions into `find` / aggregation drafts.
- **Search and AI** — Atlas Search (lexical) and Vector Search workflows.

---

## 4. CRUD in `mongosh` (product catalog)

Use the same URI from `.env`:

```bash
mongosh "$MONGODB_URI"
```

You can paste the snippets below, or run the numbered scripts:

```bash
mongosh "$MONGODB_URI" --file scripts/mongosh/01_insert_products.js
mongosh "$MONGODB_URI" --file scripts/mongosh/02_read.js
mongosh "$MONGODB_URI" --file scripts/mongosh/03_update_availability.js
mongosh "$MONGODB_URI" --file scripts/mongosh/04_polymorphism_queries.js
```

### 4.1 Create database and collection

MongoDB creates the database and collection when you first write data.

```javascript
use demo
db.products.insertMany([
  {
    productId: "p1",
    description: "Claw hammer",
    model: "H-100",
    sku: "HAM-001",
    price: 24.99
  },
  {
    productId: "p2",
    description: "Box of nails",
    model: "N-50",
    sku: "NAIL-050",
    price: 12.5
  },
  {
    productId: "p3",
    description: "Battery powered drill",
    model: "D-18V",
    sku: "DRILL-18",
    price: 129.0
  },
  {
    productId: "p4",
    description: "Wood screws assortment",
    model: "S-MIX",
    sku: "SCR-MIX",
    price: 8.75
  }
])
```

### 4.2 Read

```javascript
db.products.find({}, { productId: 1, description: 1, sku: 1, price: 1, _id: 0 })
```

### 4.3 Update (polymorphic `availability`)

Add an `availability` array only to some products. Subdocuments include **`store2hrPickup`** (boolean) for two-hour pickup at that store.

```javascript
db.products.updateOne(
  { sku: "HAM-001" },
  {
    $set: {
      availability: [
        { storeId: "store-nyc-1", quantity: 14, store2hrPickup: true }
      ]
    }
  }
)
db.products.updateOne(
  { sku: "DRILL-18" },
  {
    $set: {
      availability: [
        { storeId: "store-nyc-1", quantity: 3, store2hrPickup: true },
        { storeId: "store-sf-2", quantity: 7, store2hrPickup: false }
      ]
    }
  }
)
```

### 4.4 Show polymorphism

Some documents have `availability`, others do not:

```javascript
db.products.find({ availability: { $exists: true } }, { sku: 1, availability: 1 })
db.products.find({ availability: { $exists: false } }, { sku: 1, description: 1 })
```

Match products that have **at least one** availability entry for your store **and** two-hour pickup. Use **`$elemMatch`** so both conditions apply to the **same** subdocument (not across different array elements):

```javascript
const myStoreId = "store-nyc-1"

db.products.find(
  {
    availability: {
      $elemMatch: {
        storeId: myStoreId,
        store2hrPickup: true,
      },
    },
  },
  { sku: 1, description: 1, availability: 1, _id: 0 }
)
```

### 4.5 Delete (example)

```javascript
db.products.deleteOne({ sku: "SCR-MIX" })
```

Adjust filters if you want to keep all four products for later steps.

---

## 5. High availability: read loop

Goal: run a **bash loop** that keeps reading while you trigger a **primary failover** (Atlas: **Test failover** in the UI, or your platform’s equivalent). This section uses **default** read preference to show driver retry behavior; see below for when **`secondaryPreferred`** is appropriate.

**Visual demo:** For an interactive picture of HA, sharding, and multi-region topologies (replica set vs sharded cluster, regions, elections, read/write concern), open **[MongoDB HA Demo](https://mongodbunpacked.com/ha-demo.html)** on MongoDB Unpacked. It complements the live script below.

```bash
chmod +x ha_read_loop.sh
./ha_read_loop.sh
```

The script loads **`MONGODB_URI` from `.env`** and runs `mongosh` each second with **default read preference** (reads go to the **primary**). It does **not** set `readPreference`—so you see how the **MongoDB shell/driver** behaves during failover: **automatic retries** and transient errors while a new primary is elected, then reads succeed again.

In a second terminal, trigger primary step-down / failover on your cluster and watch the first terminal for brief errors or pauses, then recovery.

**Prerequisites:** `MONGODB_URI` in `.env` must point at a **replica set** SRV URI (Atlas default).

### When to use secondaryPreferred read preference

**What it means:** The driver tries **secondaries** first for reads, but falls back to the **primary** if no secondary is suitable or available—unlike `secondary`, which refuses to use the primary.

**When to use it**

- **Offload read traffic from the primary** — Reporting, analytics, list/detail pages, search suggestions, or any workload where reads vastly outnumber writes. Secondaries absorb query load so the primary keeps more capacity for writes and replication.
- **Better read scalability** — Multiple secondaries can serve reads in parallel, improving throughput and often **latency** under load (you spread work across nodes and regions).
- **Availability during primary transitions** — While a **primary election** is in progress there is temporarily no primary; `secondaryPreferred` can still complete **reads** against healthy secondaries. With **`primary`** (the default), those reads fail or retry until a new primary exists. So read-heavy apps often see **fewer user-visible read outages** during failover—at the cost of possibly reading **slightly stale** data (replication lag).

**When not to use it**

- You need **read-your-writes** or **strong consistency** for that operation (e.g. right after an update, use `primary` or [causal consistency](https://www.mongodb.com/docs/manual/causal-consistency/)).
- You cannot tolerate **replication lag** (secondaries may be milliseconds to seconds behind the primary).

Official overview: [Read preference](https://www.mongodb.com/docs/manual/core/read-preference/) in the MongoDB manual.

---

## 6. Text Search (Atlas Search)

Atlas Search uses **search indexes** defined in Atlas (or API), not only classic `db.collection.createIndex()`.

1. In Atlas UI: **Search** → create a **Search Index** on `demo.products`.
2. In the JSON editor, you can paste [indexes/atlas-search-index.json](indexes/atlas-search-index.json). Note the **index name** you assign (e.g. `default`).
3. Wait until the index status is **Active**.
4. Edit `SEARCH_INDEX_NAME` in [scripts/mongosh/07_atlas_search.js](scripts/mongosh/07_atlas_search.js) to match, then run:

```bash
mongosh "$MONGODB_URI" --file scripts/mongosh/07_atlas_search.js
```

Consult MongoDB docs for [`$search`](https://www.mongodb.com/docs/atlas/atlas-search/query-syntax/) and your index definition. If you use Cursor Agent Skills, open the **Search and AI** skill for index JSON and query patterns.

---

## 7. Vector Search (embeddings + `$vectorSearch`)

1. In Atlas, create a **Vector Search** index on `demo.products`. Paste [indexes/vector-search-index.json](indexes/vector-search-index.json) in the JSON editor, or align `numDimensions` with the dimension printed by the embedding step (often **1024** for `voyage-4`; adjust the JSON if your model returns a different size).
2. Set the index **name** to match **`VECTOR_INDEX_NAME`** in `.env` (see [env.example](env.example)).
3. Wait until the vector index is **Active**.
4. Run [embed_products.py](embed_products.py) to create **document** embeddings and store them in each product. It loads `VOYAGEAI_API_KEY` and `VOYAGEAI_MODEL` from `.env` and prints the **dimension** (must match your Vector Search index `numDimensions`).
5. Run [vector_search.py](vector_search.py) to embed a **query** (`input_type=query` in Voyage) and run a **`$vectorSearch`** aggregation against **`VECTOR_INDEX_NAME`**. Optional: pass a custom query string, e.g. `python vector_search.py cordless tools`.

```bash
set -a && source .env && set +a
python embed_products.py
python vector_search.py
```

**Important:** Vector index creation is asynchronous; create the index before `vector_search.py` can return results. If the query is empty or errors, confirm the index name, **Active** status, and `numDimensions` match Voyage and Atlas.

---

## 8. Optional extras (if you have time)

- **`createIndex`** on `sku` or `productId`, then **`find(...).explain("executionStats")`** to see index use vs collection scan.
- **One aggregation**: e.g. `$match` on price range + `$group` to count by bucket.
- **`$jsonSchema`** validation on `products` to enforce required fields for new inserts.

---

## Troubleshooting

- **`MONGODB_URI` not set** — Run `source .env` (with `set -a` / `set +a` as above) in the same shell session.
- **Search index not found** — Confirm database/collection names match; wait for index **Active** state.
- **Vector dimension mismatch** — Embedding size from Voyage must match the vector index `numDimensions`.
- **HA demo does nothing interesting** — You must use a **replica set**, not standalone MongoDB.

---

## Testing (`test.sh`)

From the repo root, with [`.env`](env.example) configured (at minimum **`MONGODB_URI`**):

```bash
./test.sh
```

[test.sh](test.sh) will:

1. **Clean** — [scripts/mongosh/99_cleanup.js](scripts/mongosh/99_cleanup.js) lists and drops **all Search/Vector indexes** on `demo.products` (when the cluster supports it), then **`dropDatabase()`** on `demo`.
2. **Run** — `01`–`04` and `06` (CRUD, polymorphic queries, classic index + `explain`).
3. **Optionally** — [scripts/mongosh/07_atlas_search.js](scripts/mongosh/07_atlas_search.js) (warns and continues on failure) and, if **`VOYAGEAI_API_KEY`** is set, [embed_products.py](embed_products.py) then [vector_search.py](vector_search.py).
4. **Verify** — A single `findOne` on `demo.products`.
5. **Clean again** —Same cleanup so **`demo` is removed**; Atlas index definitions for that collection are gone after `dropSearchIndex` on each.

`test.sh` uses [`.venv/bin/python3`](requirements.txt) when the venv exists.

---

## Repository layout

| Path | Purpose |
|------|--------|
| [`README.md`](README.md) | Attendee walkthrough (this file) |
| [`WORKSHOP.md`](WORKSHOP.md) | Facilitator runbook (timing, paths, risks) |
| [`env.example`](env.example) | Template for `.env` |
| [`requirements.txt`](requirements.txt) | Python dependencies |
| [`test.sh`](test.sh) | End-to-end run + `99_cleanup` (DB + search indexes) |
| [`ha_read_loop.sh`](ha_read_loop.sh) | Continuous reads (default read pref); `MONGODB_URI` from `.env` |
| [`embed_products.py`](embed_products.py) | Voyage document embeddings → `embedding` field |
| [`vector_search.py`](vector_search.py) | Voyage query embedding + `$vectorSearch` |
| [`scripts/mongosh/`](scripts/mongosh/) | CRUD, index/explain, Atlas `$search` scripts |
| [`indexes/`](indexes/) | Atlas Search and Vector Search index JSON |

---

## License and links

- MongoDB Agent Skills: [github.com/mongodb/agent-skills](https://github.com/mongodb/agent-skills)
- This demo repo is for learning; secure your credentials and use least-privilege database users.
