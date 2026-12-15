import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  databasePath: process.env.DATABASE_PATH || path.resolve(__dirname, '../../data/nike_inventory.sqlite'),
  jwtSecret: process.env.JWT_SECRET || 'dev-nike-human-jwt-secret-change-me',
  agentJwtSecret: process.env.AGENT_JWT_SECRET || 'dev-nike-agent-jwt-secret-change-me',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  agentKeys: {
    readonly: process.env.AGENT_KEY_READONLY || 'nike-agent-ro-2026-secret',
    operator: process.env.AGENT_KEY_OPERATOR || 'nike-agent-op-2026-secret',
    admin: process.env.AGENT_KEY_ADMIN || 'nike-agent-adm-2026-secret',
  },
};
