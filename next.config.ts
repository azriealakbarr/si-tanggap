import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  env: {
    // Vercel serves requests from several server copies that share no memory or disk, so a signature
    // saved on one is missing on the next. There the ledger runs in the visitor's browser instead.
    NEXT_PUBLIC_DATA_MODE: process.env.NEXT_PUBLIC_DATA_MODE || (process.env.VERCEL ? "mock" : "api"),
  },
};

export default nextConfig;
