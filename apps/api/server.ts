import { createApp } from "./app";

const port = Number(process.env.PORT || 4100);
const host =
  process.env.HOST ||
  (process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1");
const dataPath = process.env.DATA_PATH || undefined;

const app = await createApp(dataPath);
await app.listen({ port, host });
console.log(`FirstGear running on http://${host}:${port}`);
