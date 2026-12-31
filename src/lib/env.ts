import { z } from "zod";

const DEV_FALLBACK_SESSION_SECRET =
  "dev-only-mock-session-secret-change-in-production-32chars";

export function isMockMode(): boolean {
  return process.env.USE_MOCK === "true";
}

const mockEnvSchema = z.object({
  USE_MOCK: z.literal("true"),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  AUTH_SESSION_SECRET: z.string().optional(),
  DATABASE_URL: z.string().optional(),
  DIRECT_URL: z.string().optional(),
  LINE_CHANNEL_ID: z.string().optional(),
  NEXT_PUBLIC_LIFF_ID: z.string().optional(),
  LINE_CHANNEL_SECRET: z.string().optional(),
  LINE_CHANNEL_ACCESS_TOKEN: z.string().optional(),
  CRON_SECRET: z.string().optional(),
});

const realEnvSchema = z.object({
  USE_MOCK: z.string().optional(),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  AUTH_SESSION_SECRET: z
    .string()
    .min(32, "AUTH_SESSION_SECRET ต้องมีความยาวอย่างน้อย 32 ตัวอักษร"),
  DATABASE_URL: z.string().min(1, "จำเป็นต้องตั้งค่า DATABASE_URL"),
  DIRECT_URL: z.string().optional(),
  LINE_CHANNEL_ID: z.string().min(1, "จำเป็นต้องตั้งค่า LINE_CHANNEL_ID"),
  NEXT_PUBLIC_LIFF_ID: z
    .string()
    .min(1, "จำเป็นต้องตั้งค่า NEXT_PUBLIC_LIFF_ID"),
  LINE_CHANNEL_SECRET: z
    .string()
    .min(1, "จำเป็นต้องตั้งค่า LINE_CHANNEL_SECRET"),
  LINE_CHANNEL_ACCESS_TOKEN: z
    .string()
    .min(1, "จำเป็นต้องตั้งค่า LINE_CHANNEL_ACCESS_TOKEN"),
  CRON_SECRET: z.string().min(1, "จำเป็นต้องตั้งค่า CRON_SECRET"),
});

export interface AppEnv {
  useMock: boolean;
  nodeEnv: "development" | "test" | "production";
  authSessionSecret: string;
  databaseUrl?: string;
  directUrl?: string;
  lineChannelId?: string;
  nextPublicLiffId?: string;
  lineChannelSecret?: string;
  lineChannelAccessToken?: string;
  cronSecret?: string;
}

export function getEnv(): AppEnv {
  const mock = isMockMode();

  if (mock) {
    const parsed = mockEnvSchema.parse({
      USE_MOCK: process.env.USE_MOCK,
      NODE_ENV: process.env.NODE_ENV ?? "development",
      AUTH_SESSION_SECRET: process.env.AUTH_SESSION_SECRET,
      DATABASE_URL: process.env.DATABASE_URL,
      DIRECT_URL: process.env.DIRECT_URL,
      LINE_CHANNEL_ID: process.env.LINE_CHANNEL_ID,
      NEXT_PUBLIC_LIFF_ID: process.env.NEXT_PUBLIC_LIFF_ID,
      LINE_CHANNEL_SECRET: process.env.LINE_CHANNEL_SECRET,
      LINE_CHANNEL_ACCESS_TOKEN: process.env.LINE_CHANNEL_ACCESS_TOKEN,
      CRON_SECRET: process.env.CRON_SECRET,
    });

    const secret =
      parsed.AUTH_SESSION_SECRET && parsed.AUTH_SESSION_SECRET.length >= 16
        ? parsed.AUTH_SESSION_SECRET
        : parsed.NODE_ENV !== "production"
          ? DEV_FALLBACK_SESSION_SECRET
          : (() => {
              throw new Error(
                "AUTH_SESSION_SECRET ต้องถูกตั้งค่าเมื่อรันใน production แม้เปิด USE_MOCK=true"
              );
            })();

    return {
      useMock: true,
      nodeEnv: parsed.NODE_ENV,
      authSessionSecret: secret,
      databaseUrl: parsed.DATABASE_URL,
      directUrl: parsed.DIRECT_URL,
      lineChannelId: parsed.LINE_CHANNEL_ID,
      nextPublicLiffId: parsed.NEXT_PUBLIC_LIFF_ID,
      lineChannelSecret: parsed.LINE_CHANNEL_SECRET,
      lineChannelAccessToken: parsed.LINE_CHANNEL_ACCESS_TOKEN,
      cronSecret: parsed.CRON_SECRET,
    };
  }

  const parsed = realEnvSchema.parse({
    USE_MOCK: process.env.USE_MOCK,
    NODE_ENV: process.env.NODE_ENV ?? "development",
    AUTH_SESSION_SECRET: process.env.AUTH_SESSION_SECRET,
    DATABASE_URL: process.env.DATABASE_URL,
    DIRECT_URL: process.env.DIRECT_URL,
    LINE_CHANNEL_ID: process.env.LINE_CHANNEL_ID,
    NEXT_PUBLIC_LIFF_ID: process.env.NEXT_PUBLIC_LIFF_ID,
    LINE_CHANNEL_SECRET: process.env.LINE_CHANNEL_SECRET,
    LINE_CHANNEL_ACCESS_TOKEN: process.env.LINE_CHANNEL_ACCESS_TOKEN,
    CRON_SECRET: process.env.CRON_SECRET,
  });

  return {
    useMock: false,
    nodeEnv: parsed.NODE_ENV,
    authSessionSecret: parsed.AUTH_SESSION_SECRET,
    databaseUrl: parsed.DATABASE_URL,
    directUrl: parsed.DIRECT_URL,
    lineChannelId: parsed.LINE_CHANNEL_ID,
    nextPublicLiffId: parsed.NEXT_PUBLIC_LIFF_ID,
    lineChannelSecret: parsed.LINE_CHANNEL_SECRET,
    lineChannelAccessToken: parsed.LINE_CHANNEL_ACCESS_TOKEN,
    cronSecret: parsed.CRON_SECRET,
  };
}
