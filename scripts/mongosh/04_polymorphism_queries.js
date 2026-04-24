// Block B — Documents with and without `availability`.
use("demo");

print("--- With availability ---");
printjson(
  db.products
    .find({ availability: { $exists: true } }, { sku: 1, availability: 1, _id: 0 })
    .toArray()
);

print("--- Without availability ---");
printjson(
  db.products
    .find({ availability: { $exists: false } }, { sku: 1, description: 1, _id: 0 })
    .toArray()
);

const myStoreId = "store-nyc-1";
print("--- Same store + store2hrPickup true ($elemMatch) ---");
printjson(
  db.products
    .find(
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
    .toArray()
);
