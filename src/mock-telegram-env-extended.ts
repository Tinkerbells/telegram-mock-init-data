import type { MockTelegramConfig } from './types'
import { setStorageValue } from '@tma.js/toolkit'
import {
  miniAppsMessage,
  parseLaunchParamsQuery,
} from '@tma.js/transformers'
import { isIframe } from '@tma.js/bridge'
import type { MethodName, MethodParams } from '@tma.js/bridge'

import { DEFAULT_MOCK_USER, DEFAULT_THEME_PARAMS } from './constants'

const encoder = new TextEncoder()

function bufferToHex(buffer: Uint8Array): string {
  return Array.from(buffer)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

function toArrayBuffer(view: Uint8Array): ArrayBuffer {
  return view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength) as ArrayBuffer
}

async function hmacSha256(key: string | Uint8Array, data: string): Promise<Uint8Array> {
  const keyBytes = typeof key === 'string' ? encoder.encode(key) : key
  const dataBytes = encoder.encode(data)

  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(keyBytes),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )

  const signature = await crypto.subtle.sign('HMAC', cryptoKey, toArrayBuffer(dataBytes))
  return new Uint8Array(signature)
}

// -----------------------------------------------------------------------------
// Signing Logic
// -----------------------------------------------------------------------------

async function signInitData(
  params: Record<string, string>,
  botToken: string,
): Promise<string> {
  const dataCheckString = Object.keys(params)
    .sort()
    .filter(key => key !== 'hash' && params[key] !== undefined && params[key] !== null)
    .map(key => `${key}=${params[key]}`)
    .join('\n')

  const secretKey = await hmacSha256('WebAppData', botToken)
  const hashBytes = await hmacSha256(secretKey, dataCheckString)
  const hashHex = bufferToHex(hashBytes)

  return hashHex
}

/**
 * Ошибка, выбрасываемая при невалидных launch параметрах
 */
export class InvalidLaunchParamsError extends Error {
  public cause?: unknown

  constructor(launchParams: string, cause?: unknown) {
    super(`Invalid launch parameters: ${launchParams}`)
    this.name = 'InvalidLaunchParamsError'
    this.cause = cause
  }
}

// -----------------------------------------------------------------------------
// Mock Environment Generator
// -----------------------------------------------------------------------------

export interface MockTelegramEnvExtendedOptions extends MockTelegramConfig {
  /**
   * Function that will be called if a Mini Apps method call was requested by the mini app.
   */
  onEvent?: (
    event:
      | { [M in MethodName]: { name: M; params: MethodParams<M> } }[MethodName]
      | { name: string; params: unknown },
    next: () => void,
  ) => void
  /**
   * Removes all previously set enhancements of the `window.parent.postMessage` function set
   * by other `mockTelegramEnvExtended` calls.
   * @default false
   */
  resetPostMessage?: boolean
  /**
   * If true, saves launch params to storage and sets up the environment
   * @default false
   */
  setupEnvironment?: boolean
}

export async function mockTelegramEnvExtended(config: MockTelegramEnvExtendedOptions): Promise<string> {
  const {
    user = DEFAULT_MOCK_USER,
    botToken,
    queryId = 'AAF4s85OAAAAALizzk7h',
    chatInstance = '8428209589180549439',
    chatType = 'sender',
    themeParams = {},
    version = '7.0',
    platform = 'tdesktop',
    startParam,
    onEvent,
    resetPostMessage = false,
    setupEnvironment = false,
  } = config

  const authDate = Math.floor(Date.now() / 1000).toString()

  const userPayload = {
    ...user,
    firstName: user.first_name,
    lastName: user.last_name,
    languageCode: user.language_code,
    isPremium: user.is_premium,
    allowsWriteToPm: user.allows_write_to_pm,
    photoUrl: user.photo_url,
  }

  const userString = JSON.stringify(userPayload)

  const initDataPairs: Record<string, string> = {
    user: userString,
    query_id: queryId,
    auth_date: authDate,
    chat_instance: chatInstance,
    chat_type: chatType,
    signature: '',
  }

  if (startParam) {
    initDataPairs.start_param = startParam
    initDataPairs.startParam = startParam
  }

  const hash = await signInitData(initDataPairs, botToken)

  const initDataSearchParams = new URLSearchParams()
  Object.keys(initDataPairs).sort().forEach((key) => {
    initDataSearchParams.append(key, initDataPairs[key])
  })
  initDataSearchParams.append('hash', hash)

  const initDataRaw = initDataSearchParams.toString()
  const finalTheme = { ...DEFAULT_THEME_PARAMS, ...themeParams }

  const launchParams = new URLSearchParams()
  launchParams.append('tgWebAppData', initDataRaw)
  launchParams.append('tgWebAppThemeParams', JSON.stringify(finalTheme))
  launchParams.append('tgWebAppVersion', version)
  launchParams.append('tgWebAppPlatform', platform)

  if (startParam) {
    launchParams.append('tgWebAppStartParam', startParam)
  }

  const resultUrl = launchParams.toString()

  // Setup environment if requested
  if (setupEnvironment) {
    // Save launch params to storage
    try {
      parseLaunchParamsQuery(resultUrl)
    } catch (e) {
      throw new InvalidLaunchParamsError(resultUrl, e)
    }
    setStorageValue('launchParams', resultUrl)

    // Setup event handling
    if (isIframe()) {
      if (onEvent) {
        // Setup postMessage interception for iframe environment
        const originalPostMessage = window.parent.postMessage.bind(window.parent)

        if (resetPostMessage) {
          window.parent.postMessage = originalPostMessage
        }

        const currentPostMessage = window.parent.postMessage as any
        ;(window.parent as any).postMessage = function (message: any, targetOrigin: string) {
          const next = () => {
            currentPostMessage.call(window.parent, message, targetOrigin)
          }

          // Pass only Telegram Mini Apps events to the handler
          try {
            const parsedMessage = typeof message === 'string' ? JSON.parse(message) : message
            // Simple validation for Telegram Mini Apps message format
            if (parsedMessage && typeof parsedMessage.eventType === 'string') {
              onEvent({ name: parsedMessage.eventType, params: parsedMessage.eventData }, next)
            } else {
              next()
            }
          } catch {
            next()
          }
        }
      }
    } else {
      // Setup TelegramWebviewProxy for non-iframe environment
      const proxy = (window as any).TelegramWebviewProxy || {}
      const postEventDefaulted = proxy.postEvent || (() => undefined)
      ;(window as any).TelegramWebviewProxy = {
        ...proxy,
        postEvent(eventType: string, eventData: string) {
          const next = () => {
            postEventDefaulted(eventType, eventData)
          }
          onEvent
            ? onEvent(
              {
                name: eventType,
                params: eventData ? JSON.parse(eventData) : undefined,
              },
              next
            )
            : next()
        },
      }
    }

    if (typeof console !== 'undefined' && console.log) {
      console.log('[telegram-mock] Environment was mocked by mockTelegramEnvExtended')
    }
  }

  return resultUrl
}
