// Gappy Database - Prisma Client Export
// データベースクライアントのエクスポート

import { PrismaClient } from "@prisma/client";

// Singleton pattern for Prisma Client
// PrismaClientのシングルトンパターン実装
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

// Re-export Prisma types
export * from "@prisma/client";
