import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

function resolveEnvValue(key: string): string {
  const fromProcess = process.env[key]?.trim();
  if (fromProcess) return fromProcess;

  for (const file of [".env.local", ".env"]) {
    const filePath = path.resolve(process.cwd(), file);
    if (!fs.existsSync(filePath)) continue;
    const parsed = dotenv.parse(fs.readFileSync(filePath));
    const val = parsed[key]?.trim();
    if (val) return val;
  }

  return "";
}

const directUrl = resolveEnvValue("DIRECT_URL");
const databaseUrl = resolveEnvValue("DATABASE_URL");

const config = {
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: directUrl || databaseUrl || "",
  },
};

export default config;
