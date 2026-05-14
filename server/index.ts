import { createApp } from "./app.js";
import { createDatabase, defaultDatabasePath } from "./db.js";

const port = Number(process.env.PORT ?? 5174);
const databasePath = process.env.DATABASE_PATH ?? defaultDatabasePath();
const db = createDatabase(databasePath);
const app = createApp(db);

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
