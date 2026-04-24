// Block B — Create database/collection and insert product catalog.
use("demo");

db.products.insertMany([
  {
    productId: "p1",
    description: "Claw hammer",
    model: "H-100",
    sku: "HAM-001",
    price: 24.99,
  },
  {
    productId: "p2",
    description: "Box of nails",
    model: "N-50",
    sku: "NAIL-050",
    price: 12.5,
  },
  {
    productId: "p3",
    description: "Battery powered drill",
    model: "D-18V",
    sku: "DRILL-18",
    price: 129.0,
  },
  {
    productId: "p4",
    description: "Wood screws assortment",
    model: "S-MIX",
    sku: "SCR-MIX",
    price: 8.75,
  },
]);

print("Inserted count:", db.products.countDocuments({}));
