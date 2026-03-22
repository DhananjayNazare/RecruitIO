import { webcrypto } from "node:crypto";

// Node 16 does not expose Web Crypto on globalThis by default.
if (!globalThis.crypto) {
  globalThis.crypto = webcrypto;
}

const [command] = process.argv.slice(2);
const { build, createServer, preview } = await import("vite");

if (command === "build") {
  await build();
} else if (command === "preview") {
  const server = await preview();
  if (server.printUrls) server.printUrls();
} else {
  const server = await createServer();
  await server.listen();
  server.printUrls();
}
