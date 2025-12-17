import type { Platform, ThemeParams } from '@tma.js/types'

export interface MockUser {
  id: number
  is_bot?: boolean
  first_name: string
  last_name?: string
  username?: string
  language_code?: string
  is_premium?: boolean
  allows_write_to_pm?: boolean
  photo_url?: string
}

export interface MockTelegramConfig {
  user?: MockUser
  botToken: string
  queryId?: string
  themeParams?: Partial<ThemeParams>
  version?: string
  platform?: Platform
  startParam?: string
  chatInstance?: string
  chatType?: 'sender' | 'private' | 'group' | 'supergroup' | 'channel'
}
