const dotenv = require('dotenv');

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

if (isProduction && !process.env.JWT_SECRET) {
  throw new Error('[Config] JWT_SECRET environment variable is required in production.');
}

const env = {
  port: parseInt(process.env.PORT || '5000', 10) || 5000,
  nodeEnv,
  isProduction,
  mongodbUri: process.env.MONGODB_URI || '',
  redisUrl: process.env.REDIS_URL || '',
  jwtSecret:
    process.env.JWT_SECRET ||
    (isProduction ? '' : 'dev_fallback_secret_change_in_production'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  llmApiKey: process.env.LLM_API_KEY || '',
  llmApiUrl: process.env.LLM_API_URL || 'https://api.openai.com/v1/chat/completions',
  llmModel: process.env.LLM_MODEL || 'gpt-4o-mini',
  frontendUrl:
    process.env.FRONTEND_URL ||
    process.env.ALLOWED_ORIGINS ||
    (isProduction ? '' : 'http://localhost:5173'),
};

module.exports = env;
