import { createServer } from "vite";
import { createApp } from "../app";
process.loadEnvFile(".env.firstgear.local");
if (!process.env.DATABASE_URL) throw Error("Set DATABASE_URL");
const api = await createApp();
await api.listen({ port: 4110, host: "127.0.0.1" });
const web = await createServer({
  server: {
    port: 5180,
    host: "127.0.0.1",
    strictPort: true,
    proxy: { "/api": "http://127.0.0.1:4110" },
  },
});
await web.listen();
web.printUrls();
