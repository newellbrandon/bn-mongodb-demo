// Block B — Read with projection.
use("demo");

const rows = db.products
  .find({}, { productId: 1, description: 1, sku: 1, price: 1, _id: 0 })
  .toArray();

printjson(rows);
