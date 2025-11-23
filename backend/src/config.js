export const DB_FILE = process.env.DB_FILE || './data/game.db';
export const PORT = Number(process.env.PORT || 4000);

// Для продакшена здесь должен быть реальный BOT_TOKEN и проверка initData.
// В локальной разработке мы позволяем упрощённую авторизацию.
export const BOT_TOKEN = process.env.BOT_TOKEN || 'TEST_BOT_TOKEN';
export const ADMIN_TELEGRAM_ID = process.env.ADMIN_TELEGRAM_ID || '';
export const ADMIN_API_KEY = process.env.ADMIN_API_KEY || '';
