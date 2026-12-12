# PostgreSQL на VPS для Roadwise

1. На VPS з Ubuntu встановіть PostgreSQL: `sudo apt update && sudo apt install postgresql postgresql-contrib`.
2. Створіть окремого користувача й базу:
   ```bash
   sudo -u postgres psql
   ```

   ```
   sudo su - postgres
   psql
   ```

   У консолі PostgreSQL виконайте, замінивши пароль на довгий випадковий:
   ```sql
   CREATE ROLE roadwise_app WITH LOGIN PASSWORD 'b4a39281726354';
   CREATE DATABASE roadwise OWNER roadwise_app;
   \q
   ```
3. Переконайтеся, що PostgreSQL слухає лише локальне з'єднання (`127.0.0.1`), і не відкривайте порт `5432` у firewall. У `.env` на VPS задайте `DATABASE_URL=postgresql://roadwise_app:ВАШ_ПАРОЛЬ@127.0.0.1:5432/roadwise`. Якщо пароль містить спеціальні символи, URL-кодуйте його. Не зберігайте `.env` у Git.
4. У BotFather створіть/виберіть бота, виконайте `/setdomain` із доменом сайту. У `.env` додайте `TELEGRAM_LOGIN_BOT_USERNAME` без `@` та `TELEGRAM_BOT_TOKEN` цього бота. Не публікуйте токен.
5. У каталозі проєкту виконайте `npm ci`, потім `npm run db:migrate`. Міграції створять таблиці профілів, сесій і синхронізованого сховища; повторний запуск безпечний.
6. Для першого розгортання виконайте `npm run build:client`, `pm2 start ecosystem.config.cjs`; для наступних релізів — `npm run db:migrate` перед `pm2 restart roadwise --update-env`. PM2 запускає Node.js із `.env` і перевіряє з'єднання з БД на старті.
7. Налаштуйте регулярні резервні копії PostgreSQL поза VPS і періодично перевіряйте відновлення. Наприклад, дамп створюється командою `pg_dump "$DATABASE_URL" > roadwise-backup.sql`.

До входу дані тренувань лишаються лише в браузері. Після успішного входу через Telegram застосунок переносить і об’єднує збережені дані Roadwise (історію, прогрес, помилки, збережені питання, незавершені тести та налаштування) з акаунтом і надалі синхронізує зміни між пристроями. Не пов’язані з акаунтом браузерні дані не передаються.
