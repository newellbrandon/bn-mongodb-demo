// Bonus — Classic index + explain (query optimizer tie-in).
use("demo");

db.products.createIndex({ sku: 1 }, { unique: true });

printjson(db.products.find({ sku: "HAM-001" }).explain("executionStats"));
