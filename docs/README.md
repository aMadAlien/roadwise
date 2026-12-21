# Документація Roadwise

- [Розгортання та база даних](./DEPLOY_DATABASE.md)
- [Правила тестування](./TEST_RULES.md)
- [Підсумок змін](./COMMIT_SUMMARY.md)
- [Звіт про завершене завдання](./TASK_COMPLETED.md)

Для створення повного каталогу з файлами сайту виконай `npm run prepare:deploy` у корені репозиторію. Папка `deployment/roadwise` містить застосунок, production- і test-збірки, зображення, питання, міграції та файли залежностей. Вона навмисно не містить `.env` і `analytics.json`.
