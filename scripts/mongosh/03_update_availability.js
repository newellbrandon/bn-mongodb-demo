// Block B — Add availability only to some products (polymorphic update).
use("demo");

db.products.updateOne(
  { sku: "HAM-001" },
  {
    $set: {
      availability: [{ storeId: "store-nyc-1", quantity: 14, store2hrPickup: true }],
    },
  }
);

db.products.updateOne(
  { sku: "DRILL-18" },
  {
    $set: {
      availability: [
        { storeId: "store-nyc-1", quantity: 3, store2hrPickup: true },
        { storeId: "store-sf-2", quantity: 7, store2hrPickup: false },
      ],
    },
  }
);

print("Updated hammer and drill with availability.");
