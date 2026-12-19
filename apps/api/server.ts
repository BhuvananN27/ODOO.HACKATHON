import { createApp } from "./app";
const app = await createApp();
await app.listen({ port: 4100, host: "127.0.0.1" });
console.log("FirstGear API on http://127.0.0.1:4100");
