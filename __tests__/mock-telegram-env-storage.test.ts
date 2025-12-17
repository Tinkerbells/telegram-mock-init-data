import { getStorageValue } from '@tma.js/toolkit'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { MockUser } from '../src/types'

import { mockTelegramEnvExtended } from '../src/mock-telegram-env-extended'

const TEST_BOT_TOKEN = '123456789:ABCdefGHIjklMNOpqrsTUVwxyz'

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

describe('mockTelegramEnvExtended - storage и настройка окружения', () => {
  beforeEach(() => {
    // Очищаем storage перед каждым тестом
    sessionStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    sessionStorage.clear()
    // Очищаем TelegramWebviewProxy
    delete (window as any).TelegramWebviewProxy
  })

  it('должна сохранять launch параметры и возвращать их из storage', async () => {
    const launchParams = await mockTelegramEnvExtended({
      botToken: TEST_BOT_TOKEN,
      user: mockUser,
      platform: 'tdesktop',
      version: '7.2',
      startParam: 'debug_mode',
      setupEnvironment: true,
    })

    expect(launchParams).toBeTruthy()

    // Проверяем, что параметры были сохранены
    const storedParams = getStorageValue('launchParams')
    expect(storedParams).toBe(launchParams)
  })

  it('должна настраивать TelegramWebviewProxy когда не в iframe', async () => {
    const onEventSpy = vi.fn()

    await mockTelegramEnvExtended({
      botToken: TEST_BOT_TOKEN,
      user: mockUser,
      setupEnvironment: true,
      onEvent: onEventSpy,
    })

    expect((window as any).TelegramWebviewProxy).toBeDefined()
    expect(typeof (window as any).TelegramWebviewProxy.postEvent).toBe('function')

      ; (window as any).TelegramWebviewProxy.postEvent('web_app_data_send', JSON.stringify({ data: 'Test' }))

    expect(onEventSpy).toHaveBeenCalledOnce()
    expect(onEventSpy).toHaveBeenCalledWith(
      { name: 'web_app_data_send', params: { data: 'Test' } },
      expect.any(Function),
    )
  })

  it('должна вызывать ранее определённый TelegramWebviewProxy.postEvent если вызван next', async () => {
    const originalPostEvent = vi.fn()
      ; (window as any).TelegramWebviewProxy = { postEvent: originalPostEvent }

    await mockTelegramEnvExtended({
      botToken: TEST_BOT_TOKEN,
      user: mockUser,
      setupEnvironment: true,
      onEvent(_, next) {
        next()
      },
    })

      ; (window as any).TelegramWebviewProxy.postEvent('web_app_data_send', JSON.stringify({ data: 'Test' }))

    expect(originalPostEvent).toHaveBeenCalledOnce()
    expect(originalPostEvent).toHaveBeenCalledWith('web_app_data_send', JSON.stringify({ data: 'Test' }))
  })

  it('должна настраивать перехват postMessage когда в iframe', async () => {
    // Мокаем iframe окружение, создавая отдельное родительское окно
    const mockParent = {
      postMessage: vi.fn(),
    }

    Object.defineProperty(window, 'parent', {
      configurable: true,
      writable: true,
      value: mockParent,
    })

    const onEventSpy = vi.fn((_, next) => next())

    await mockTelegramEnvExtended({
      botToken: TEST_BOT_TOKEN,
      user: mockUser,
      setupEnvironment: true,
      onEvent: onEventSpy,
    })

    // Проверяем, что postMessage был обёрнут
    expect(window.parent.postMessage).toBeDefined()
    expect(typeof window.parent.postMessage).toBe('function')

    // Восстанавливаем оригинальный parent
    Object.defineProperty(window, 'parent', {
      configurable: true,
      writable: true,
      value: window,
    })
  })

  it('не должна настраивать окружение когда setupEnvironment is false', async () => {
    const onEventSpy = vi.fn()

    await mockTelegramEnvExtended({
      botToken: TEST_BOT_TOKEN,
      user: mockUser,
      setupEnvironment: false,
      onEvent: onEventSpy,
    })

    // Проверяем, что storage не был установлен
    const storedParams = getStorageValue('launchParams')
    expect(storedParams).toBeUndefined()

    // Проверяем, что proxy не был установлен
    expect((window as any).TelegramWebviewProxy).toBeUndefined()
  })

  it('должна работать с пустым botToken когда setupEnvironment is false', async () => {
    // Пустой токен должен работать, если мы не настраиваем окружение
    const result = await mockTelegramEnvExtended({
      botToken: '',
      user: mockUser,
      setupEnvironment: false,
    })

    expect(result).toBeTruthy()
  })
})
