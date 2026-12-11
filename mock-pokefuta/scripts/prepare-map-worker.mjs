import { copyFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const worker = resolve(dirname(fileURLToPath(import.meta.resolve("maplibre-gl"))), "maplibre-gl-worker.mjs");
const destination = fileURLToPath(new URL("../public/_map-assets/maplibre-gl-worker.mjs", import.meta.url));
await mkdir(dirname(destination), { recursive: true });
await copyFile(worker, destination);
