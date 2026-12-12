import { createApp } from "./app.js";
import { loadEnvFile } from "./db.js";
import { sessionSecret } from "./auth.js";

loadEnvFile();
sessionSecret();

const port = Number(process.env.PORT || 8080);
const app = await createApp();
const server = app.listen(port, "0.0.0.0", () => {
  console.log(`HostelFinder listening on ${port}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(async () => {
      await app.close();
      process.exit(0);
    });
  });
}
