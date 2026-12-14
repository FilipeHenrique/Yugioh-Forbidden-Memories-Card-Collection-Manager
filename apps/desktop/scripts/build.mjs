// Empacota o processo principal e o preload em build/ (CommonJS, como o Electron espera).
// O código da API vem de @fm/api (packages/api) e o driver do Mongo vai junto no bundle,
// então o instalador não precisa de node_modules.
import { build } from "esbuild";

const common = {
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node22",
  sourcemap: true,
  logLevel: "info",
  external: [
    "electron",
    // dependências opcionais do driver do Mongo (só para autenticações/compressões que não usamos)
    "kerberos",
    "@mongodb-js/zstd",
    "@aws-sdk/credential-providers",
    "gcp-metadata",
    "snappy",
    "socks",
    "aws4",
    "mongodb-client-encryption",
  ],
};

await build({ ...common, entryPoints: ["src/main.ts"], outfile: "build/main.cjs" });
await build({ ...common, entryPoints: ["src/preload.ts"], outfile: "build/preload.cjs" });
