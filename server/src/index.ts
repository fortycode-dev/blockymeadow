import { networkInterfaces } from "node:os";
import { createApplication } from "./app.js";
const port = Number(process.env.PORT ?? 3002);
const application = createApplication();
application.http.listen(port, "0.0.0.0", () => {
  console.log(`Blocky Meadow Quest: http://localhost:${port}`);
  for (const entries of Object.values(networkInterfaces()))
    for (const entry of entries ?? [])
      if (entry.family === "IPv4" && !entry.internal)
        console.log(`Wi-Fi / LAN: http://${entry.address}:${port}`);
});
application.http.on("error", (error: NodeJS.ErrnoException) => {
  console.error(
    error.code === "EADDRINUSE"
      ? `Port ${port} sedang dipakai. Pilih port lain: $env:PORT='3010'; npm start`
      : error.message,
  );
  process.exit(1);
});
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => {
    void application.close().then(() => process.exit(0));
  });
