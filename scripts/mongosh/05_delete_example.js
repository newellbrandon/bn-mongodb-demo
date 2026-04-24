// Block B — Optional: delete one product (e.g. screws). Skip if you need all docs for Search/Vector.
use("demo");

const res = db.products.deleteOne({ sku: "SCR-MIX" });
print("deletedCount:", res.deletedCount);
