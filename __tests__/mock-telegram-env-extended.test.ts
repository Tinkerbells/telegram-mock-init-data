import { describe, expect, it } from 'vitest'
import { parse, validate } from '@tma.js/init-data-node'

import type { MockUser } from '../src/types'

import { DEFAULT_MOCK_USER } from '../src/constants'
import { mockTelegramEnvExtended } from '../src/mock-telegram-env-extended'

describe('mockTelegramEnvExtended', () => {
  // Тестовый токен (формат: id:secret)
  const TEST_BOT_TOKEN = '123456789:ABCdefGHIjklMNOpqrsTUVwxyz'
  const WRONG_BOT_TOKEN = '987654321:ZyXwVuTsRqPoNmLkJiHgFeDcBA'

  const mockUser: MockUser = {
    id: 99281932,
    first_name: 'Andrew',
    last_name: 'Rogue',
    is_bot: false,
    username: 'rogue',
    language_code: 'en',
    is_premium: true,
    allows_write_to_pm: true,
    photo_url: 'https://telegram.org/img/t_logo.png',
  }

  it('должна генерировать валидную строку параметров запуска (Launch Params)', async () => {
    // Генерируем параметры
    const launchParamsStr = await mockTelegramEnvExtended({
      botToken: TEST_BOT_TOKEN,
      user: mockUser,
      platform: 'tdesktop',
      version: '7.0',
      startParam: 'debug_mode',
    })

    // Проверяем, что вернулась строка
    expect(typeof launchParamsStr).toBe('string')

    // Парсим строку параметров
    const searchParams = new URLSearchParams(launchParamsStr)

    // Проверяем наличие основных ключей
    expect(searchParams.has('tgWebAppData')).toBe(true)
    expect(searchParams.has('tgWebAppPlatform')).toBe(true)
    expect(searchParams.has('tgWebAppVersion')).toBe(true)
    expect(searchParams.get('tgWebAppStartParam')).toBe('debug_mode')

    // Проверяем тему
    const themeParams = JSON.parse(searchParams.get('tgWebAppThemeParams') || '{}')
    expect(themeParams.bg_color).toBeDefined()
  })

  it('сгенерированные initData должны проходить криптографическую валидацию', async () => {
    const launchParamsStr = await mockTelegramEnvExtended({
      botToken: TEST_BOT_TOKEN,
      user: mockUser,
    })

    const searchParams = new URLSearchParams(launchParamsStr)
    const initDataRaw = searchParams.get('tgWebAppData')

    if (!initDataRaw)
      throw new Error('tgWebAppData отсутствует')

    // ВАЛИДАЦИЯ: Проверяем подпись
    // validate не должна выбрасывать ошибку
    expect(() => {
      validate(initDataRaw, TEST_BOT_TOKEN, {
        expiresIn: 3600, // 1 час
      })
    }).not.toThrow()
  })

  it('должна корректно кодировать данные пользователя', async () => {
    const launchParamsStr = await mockTelegramEnvExtended({
      botToken: TEST_BOT_TOKEN,
      user: mockUser,
      chatType: 'private',
      startParam: 'referral_123',
    })

    const searchParams = new URLSearchParams(launchParamsStr)
    const initDataRaw = searchParams.get('tgWebAppData')!

    // ПАРСИНГ: Проверяем, что данные восстанавливаются корректно
    try {
      const parsed = parse(initDataRaw)

      // Проверяем parsed данные
      expect(parsed.startParam).toBe('referral_123')
    }
    catch (error: any) {
      // Выводим подробности ошибки валидации
      if (error && error.issues) {
        console.error('\n!!! ОШИБКА ВАЛИДАЦИИ (ValiError) !!!')
        console.error(JSON.stringify(error.issues, null, 2))
        console.error('!!! ----------------------------- !!!\n')
      }
      else {
        console.error('Произошла ошибка, но это не ValiError:', error)
      }
      throw error // Пробрасываем ошибку, чтобы тест всё равно упал
    }
  })

  it('использует дефолтного пользователя, если user не передан', async () => {
    const launchParamsStr = await mockTelegramEnvExtended({
      botToken: TEST_BOT_TOKEN,
    })

    const searchParams = new URLSearchParams(launchParamsStr)
    const initDataRaw = searchParams.get('tgWebAppData')!
    const parsed = parse(initDataRaw)

    expect(parsed.user).toMatchObject({
      id: DEFAULT_MOCK_USER.id,
      first_name: DEFAULT_MOCK_USER.first_name,
      username: DEFAULT_MOCK_USER.username,
    })
  })

  it('дублирует поля пользователя в camelCase', async () => {
    const launchParamsStr = await mockTelegramEnvExtended({
      botToken: TEST_BOT_TOKEN,
      user: mockUser,
      startParam: 'referral_camel',
    })

    const initDataRaw = new URLSearchParams(launchParamsStr).get('tgWebAppData')!
    const parsed = parse(initDataRaw)

    expect(parsed.user?.firstName).toBe(mockUser.first_name)
    expect(parsed.user?.lastName).toBe(mockUser.last_name)
    expect(parsed.user?.isPremium).toBe(true)
    expect(parsed.user?.allowsWriteToPm).toBe(true)
  })

  it('валидация должна падать при использовании неверного токена', async () => {
    const launchParamsStr = await mockTelegramEnvExtended({
      botToken: TEST_BOT_TOKEN, // Подписываем правильным токеном
      user: mockUser,
    })

    const initDataRaw = new URLSearchParams(launchParamsStr).get('tgWebAppData')!

    // НЕГАТИВНЫЙ ТЕСТ: Проверяем с неправильным токеном
    expect(() => {
      validate(initDataRaw, WRONG_BOT_TOKEN, { expiresIn: 3600 })
    }).toThrow()
    // Ожидаем ошибку типа: "Signature is invalid"
  })
})
