// Cleanup: remove Atlas Search / Vector Search indexes, then drop database "demo".
// listSearchIndexes / dropSearchIndex require a recent Atlas + mongosh; otherwise we still drop the DB.
use("demo");

function dropAllSearchIndexes(col) {
  if (typeof col.listSearchIndexes !== "function" || typeof col.dropSearchIndex !== "function") {
    print("skip: listSearchIndexes/dropSearchIndex not available (use Atlas mongosh).");
    return;
  }
  try {
    col.listSearchIndexes().forEach(function (idx) {
      if (!idx || !idx.name) {
        return;
      }
      try {
        col.dropSearchIndex(idx.name);
        print("dropped search index: " + idx.name);
      } catch (e2) {
        print("dropSearchIndex " + idx.name + ": " + e2);
      }
    });
  } catch (e) {
    print("listSearchIndexes: " + e);
  }
}

try {
  if (db.getCollectionNames().includes("products")) {
    dropAllSearchIndexes(db.getCollection("products"));
  } else {
    print("no products collection; skipping search index drop");
  }
} catch (e) {
  print("search index cleanup: " + e);
}

var r = db.dropDatabase();
printjson(r);
print("done: database demo removed (or was empty).");
