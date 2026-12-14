import { configApp } from '@adonisjs/eslint-config'
import { react } from '@adonisjs/eslint-config/react'

export default configApp(
  // macOS AppleDouble files created on exFAT/FAT volumes
  { ignores: ['**/._*', 'database/schema.ts'] },
  ...react,
  {
    files: ['inertia/**/*.{ts,tsx}'],
    rules: {
      // Pure text function, without server code: the back office checks the
      // translations with the same splitting as the set page
      '@adonisjs/no-backend-import-in-frontend': [
        'error',
        { allowed: ['../../app/helpers/description_blocks'] },
      ],
    },
  }
)
