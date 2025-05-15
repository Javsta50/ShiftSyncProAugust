import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import * as schema from "@shared/schema";
import ws from 'ws';

// Configure WebSocket for Neon
neonConfig.webSocketConstructor = ws;

// Check if DATABASE_URL environment variable is available
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL environment variable is not set.");
  process.exit(1);
}

// Create database pool and client
export const pool = new Pool({ 
  connectionString: process.env.DATABASE_URL
});

export const db = drizzle(pool, { schema });