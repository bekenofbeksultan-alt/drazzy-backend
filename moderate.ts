// node moderate.ts          list drawings hidden by reports
// node moderate.ts <id>     show a drawing again
import { DatabaseSync } from "node:sqlite";
const db = new DatabaseSync(process.env.DB_PATH || "drazzy.sqlite");
const id = process.argv[2];
if (id)
  console.log(
    db.prepare("UPDATE arts SET hidden=0 WHERE id=?").run(id).changes
      ? "Shown again: " + id
      : "Not found: " + id,
  );
else
  console.table(
    db
      .prepare(
        "SELECT arts.id, count(reports.uid) AS reports, meta->>'theme' AS theme FROM arts LEFT JOIN reports ON aid=arts.id WHERE hidden=1 GROUP BY arts.id",
      )
      .all(),
  );
db.close();
