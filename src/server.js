import "dotenv/config";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { createApp } from "./app.js";

const app = createApp();
app.use("/static/*", serveStatic({ root: "./" }));

const port = Number(process.env.PORT || 5000);
serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Daily report app listening on http://localhost:${info.port}`);
});
