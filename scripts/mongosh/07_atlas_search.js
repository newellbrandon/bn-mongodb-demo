// Block D — Atlas Search ($search) on text fields (description, model).
//
// Prerequisite: load products (e.g. scripts/mongosh/01_insert_products.js) and an Active Search index
// in Atlas (see indexes/atlas-search-index.json). This does NOT require embed_products.py — that script
// is for Vector Search (embedding + $vectorSearch) only; run it for vector demos, not for this file.
// Set SEARCH_INDEX_NAME below to match the index name in the Atlas UI (not always "default").
use("demo");

// Must match the Search index name created for demo.products
const SEARCH_INDEX_NAME = "default";

// Why compound + should, not a single { text: { path: [ "description", "model" ], ... } }:
// A multi-value path with a multi-term query (e.g. "drill battery") can fail to return hits when
// the analyzer expects terms in fields that do not both contain all tokens (model is often short codes like
// "D-18V", not natural language). OR semantics across two separate text operators is more predictable.
const pipeline = [
  {
    $search: {
      index: SEARCH_INDEX_NAME,
      compound: {
        should: [
          {
            text: {
              path: "description",
              query: "battery drill",
            },
          },
          {
            text: {
              path: "model",
              query: "D-18V",
            },
          },
        ],
        // At least one clause should match; typically "Battery powered drill" + "D-18V" (same doc)
        // or multiple products (description vs model) depending on the query
        minimumShouldMatch: 1,
      },
    },
  },
  {
    $project: {
      sku: 1,
      description: 1,
      model: 1,
      score: { $meta: "searchScore" },
    },
  },
];

const results = db.products.aggregate(pipeline).toArray();
if (results.length === 0) {
  print("No $search results. Check: (1) index name === SEARCH_INDEX_NAME, (2) index is Active,");
  print(
    "(3) index is on database demo, collection products with fields description and model in the index mapping."
  );
}
printjson(results);
