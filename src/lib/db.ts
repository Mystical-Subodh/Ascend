import { copyFileSync, existsSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const configuredUrl = process.env.DATABASE_URL;
const isServerless = Boolean(
  process.env.NETLIFY ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.VERCEL,
);
const usesBundledDatabase =
  !configuredUrl || configuredUrl.startsWith("file:");
const tempDatabasePath = "/tmp/ascend-dev.db";

if (isServerless && usesBundledDatabase && !existsSync(tempDatabasePath)) {
  copyFileSync(
    path.resolve(process.cwd(), "prisma", "dev.db"),
    tempDatabasePath,
  );
}

const datasourceUrl =
  isServerless && usesBundledDatabase
    ? `file:${tempDatabasePath}`
    : configuredUrl ??
      `file:${path.resolve(process.cwd(), "prisma", "dev.db")}`;

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl,
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;
