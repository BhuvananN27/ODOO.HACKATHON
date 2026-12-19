import { createApp } from "./app";
const app = await createApp();
const port = Number(process.env.FIRSTGEAR_API_PORT || 4101);
await app.listen({ port, host: "127.0.0.1" });
console.log(`FirstGear API on http://127.0.0.1:${port}`);
