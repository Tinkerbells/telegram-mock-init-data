# telegram-mock-init-data

**English** | [Русский](./README.md)

Mock Telegram Mini App environment with **cryptographically valid init data signatures** for development and testing.

## 🎯 Motivation

The original [@tma.js/bridge](https://github.com/Telegram-Mini-Apps/tma.js) library provides the `mockTelegramEnv` method, but it doesn't generate valid HMAC-SHA256 signatures for init data. This makes it impossible to test the server-side part of your application that validates data authenticity from Telegram.

**telegram-mock-init-data** solves this problem by providing fully valid signatures using the Web Crypto API.

## 🌟 Features

- 🔐 **Proper Init Data Signing** - Cryptographically correct HMAC-SHA256 signatures using Web Crypto API
- 🎨 **Theme Customization** - Includes dark theme by default with customization options
- 🔄 **Event Interception** - Ability to intercept and handle Telegram Mini Apps events
- 💾 **Storage Support** - Automatic parameter saving to sessionStorage
- 🌐 **iframe Support** - Works in both iframe and standalone environments
- 🧪 **Testing Ready** - Specifically designed for use in tests
- 📦 **Zero Config** - Works out of the box with sensible defaults
- 🔧 **TypeScript First** - Full TypeScript support with type definitions
- 🌐 **Browser-First** - No Node.js dependencies, works in any modern browser

## 📦 Installation

```bash
npm install telegram-mock-init-data
# or
pnpm add telegram-mock-init-data
# or
yarn add telegram-mock-init-data
```

### Peer Dependencies

This package requires the following peer dependencies:

```bash
npm install @tma.js/sdk @tma.js/types @tma.js/toolkit @tma.js/transformers @tma.js/bridge
```

## 🚀 Usage

### Basic Example

Simple generation of launch parameters without environment setup:

```typescript
import { mockTelegramEnvExtended } from 'telegram-mock-init-data'

// Generate only launch parameters
const launchParams = await mockTelegramEnvExtended({
  user: {
    id: 123456,
    first_name: 'John',
    last_name: 'Doe',
    username: 'johndoe',
    language_code: 'en',
    is_premium: true,
  },
  botToken: 'YOUR_BOT_TOKEN',
})

console.log('Launch params:', launchParams)
// Now you can use this string to initialize your app
```

### With Automatic Environment Setup

Parameter generation + automatic environment setup (storage + TelegramWebviewProxy):

```typescript
import { mockTelegramEnvExtended } from 'telegram-mock-init-data'

// Generate parameters + setup environment
await mockTelegramEnvExtended({
  user: {
    id: 123456,
    first_name: 'John',
    username: 'johndoe',
  },
  botToken: 'YOUR_BOT_TOKEN',
  setupEnvironment: true, // 👈 Automatically saves to storage and sets up environment
})

// Now you can use @tma.js/sdk
import { retrieveLaunchParams } from '@tma.js/sdk'
const params = retrieveLaunchParams() // Parameters will be available from storage!
```

### With Custom Configuration

```typescript
import { mockTelegramEnvExtended, DEFAULT_MOCK_USER } from '@bazaar/telegram-mock'

await mockTelegramEnvExtended({
  user: {
    id: 99281932,
    first_name: 'Andrew',
    last_name: 'Rogue',
    username: 'rogue',
    language_code: 'en',
    is_premium: true,
    allows_write_to_pm: true,
    photo_url: 'https://telegram.org/img/t_logo.png',
  },
  botToken: process.env.TELEGRAM_BOT_TOKEN,
  queryId: 'custom_query_id',
  chatInstance: '1234567890',
  chatType: 'private',
  startParam: 'debug_mode',
  platform: 'ios',
  version: '7.2',
  themeParams: {
    bg_color: '#ffffff',
    text_color: '#000000',
    button_color: '#0088cc',
  },
  setupEnvironment: true,
})
```

### Intercepting Telegram Mini Apps Events

You can intercept events that your app sends to Telegram:

```typescript
import { mockTelegramEnvExtended } from 'telegram-mock-init-data'

await mockTelegramEnvExtended({
  user: { id: 123456, first_name: 'John' },
  botToken: 'YOUR_BOT_TOKEN',
  setupEnvironment: true,
  onEvent: (event, next) => {
    console.log('📤 Event:', event.name)
    console.log('📦 Parameters:', event.params)

    // You can modify behavior or add logging
    if (event.name === 'web_app_data_send') {
      console.log('✉️ Sending data to bot:', event.params)
    }

    if (event.name === 'web_app_close') {
      console.log('❌ App is closing')
    }

    // Call the original handler
    next()
  },
})

// Now all postEvent calls will be intercepted
```

### Usage in Tests

```typescript
import { describe, it, expect, beforeEach } from 'vitest'
import { mockTelegramEnvExtended } from '@bazaar/telegram-mock'
import { retrieveLaunchParams } from '@tma.js/sdk'

describe('Telegram Mini App', () => {
  beforeEach(async () => {
    // Setup mock environment before each test
    await mockTelegramEnvExtended({
      user: {
        id: 123456,
        first_name: 'Test',
        username: 'test_user',
      },
      botToken: 'test_bot_token',
      setupEnvironment: true,
    })
  })

  it('should retrieve launch parameters', () => {
    const params = retrieveLaunchParams()
    expect(params.tgWebAppPlatform).toBe('tdesktop')
    expect(params.tgWebAppData?.user?.id).toBe(123456)
  })
})
```

## 📖 API

### `mockTelegramEnvExtended(config)`

Generates launch parameters for Telegram Mini App with optional automatic environment setup.

#### Parameters

**User Data:**

- `config.user` (optional) - User data for mock environment
  - `id` (number) - Telegram user ID
  - `first_name` (string) - User's first name
  - `last_name` (string, optional) - User's last name
  - `username` (string, optional) - User's username
  - `language_code` (string, optional) - Language code (IETF), e.g. 'en', 'ru'
  - `is_premium` (boolean, optional) - Premium status
  - `is_bot` (boolean, optional) - Whether user is a bot
  - `allows_write_to_pm` (boolean, optional) - Permission for bot to write private messages
  - `photo_url` (string, optional) - Profile photo URL

**Environment Configuration:**

- `config.botToken` (string, **required**) - Telegram bot token for signing init data
- `config.queryId` (string, optional) - Query ID for mock session
  - Default: `'AAF4s85OAAAAALizzk7h'`
- `config.chatInstance` (string, optional) - Chat instance ID
  - Default: `'8428209589180549439'`
- `config.chatType` (string, optional) - Chat type
  - Default: `'sender'`
  - Options: `'sender' | 'private' | 'group' | 'supergroup' | 'channel'`
- `config.startParam` (string, optional) - Start parameter from direct link
- `config.platform` (string, optional) - Platform identifier
  - Default: `'tdesktop'`
  - Options: `'tdesktop' | 'android' | 'ios' | 'macos' | 'web'`
- `config.version` (string, optional) - Telegram Mini App version
  - Default: `'7.0'`
- `config.themeParams` (object, optional) - Custom theme parameters
  - `bg_color` - Background color
  - `text_color` - Text color
  - `hint_color` - Hint color
  - `link_color` - Link color
  - `button_color` - Button color
  - And other Telegram theme parameters

**Advanced Options:**

- `config.setupEnvironment` (boolean, optional) - Automatically setup environment
  - Default: `false`
  - What it does:
    - ✅ Saves launch parameters to `sessionStorage`
    - ✅ Sets up `TelegramWebviewProxy.postEvent` (for non-iframe)
    - ✅ Intercepts `window.parent.postMessage` (for iframe)
    - ✅ Validates launch parameters

- `config.onEvent` (function, optional) - Callback for intercepting Telegram Mini Apps events
  ```typescript
  onEvent: (event: { name: string, params: unknown }, next: () => void) => void
  ```
  - `event.name` - Event name (e.g.: 'web_app_data_send', 'web_app_close')
  - `event.params` - Event parameters
  - `next()` - Function to call the original handler

- `config.resetPostMessage` (boolean, optional) - Reset previous `postMessage` modifications
  - Default: `false`

#### Returns

`Promise<string>` - URL-encoded string with launch parameters

Example return value:
```
tgWebAppData=user%3D%7B%22id%22%3A123456...&tgWebAppThemeParams=%7B%22bg_color%22...&tgWebAppVersion=7.0&tgWebAppPlatform=tdesktop
```

### Constants

#### `DEFAULT_MOCK_USER`

Default user for quick start:

```typescript
{
  id: 512345678,
  is_bot: false,
  first_name: 'John',
  last_name: 'Doe',
  username: 'johndoe',
  language_code: 'en',
  is_premium: true,
  allows_write_to_pm: true,
  photo_url: 'https://t.me/i/userpic/320/abc123.png',
}
```

#### `DEFAULT_THEME_PARAMS`

Default dark theme parameters:

```typescript
{
  accent_text_color: '#6ab2f2',
  bg_color: '#17212b',
  button_color: '#5288c1',
  button_text_color: '#ffffff',
  destructive_text_color: '#ec3942',
  header_bg_color: '#17212b',
  hint_color: '#708499',
  link_color: '#6ab3f3',
  secondary_bg_color: '#232e3c',
  section_bg_color: '#17212b',
  section_header_text_color: '#6ab3f3',
  subtitle_text_color: '#708499',
  text_color: '#f5f5f5',
}
```

### Exceptions

#### `InvalidLaunchParamsError`

Thrown when generated launch parameters are invalid:

```typescript
try {
  await mockTelegramEnvExtended({
    botToken: 'invalid_token',
    setupEnvironment: true,
  })
} catch (error) {
  if (error instanceof InvalidLaunchParamsError) {
    console.error('Invalid launch parameters:', error.message)
    console.error('Cause:', error.cause)
  }
}
```

## 🔧 TypeScript

The package is fully written in TypeScript and provides all necessary types:

```typescript
import type {
  MockUser,
  MockTelegramConfig,
  MockTelegramEnvExtendedOptions,
  InvalidLaunchParamsError,
} from 'telegram-mock-init-data'

// Example of using types
const user: MockUser = {
  id: 123456,
  first_name: 'John',
  username: 'johndoe',
}

const config: MockTelegramEnvExtendedOptions = {
  user,
  botToken: 'token',
  setupEnvironment: true,
  onEvent: (event, next) => {
    console.log(event.name)
    next()
  },
}
```

## 🔗 Compatibility with @tma.js

The library is fully compatible with [@tma.js](https://docs.telegram-mini-apps.com/packages/tma-js-sdk):

✅ **Uses the same libraries:**
- `@tma.js/toolkit` - for storage operations
- `@tma.js/transformers` - for parsing and validation
- `@tma.js/bridge` - for environment detection

✅ **Function compatibility:**
- `retrieveLaunchParams()` from `@tma.js/sdk` - works out of the box
- `postEvent()` - intercepted via `onEvent`
- `miniAppsMessage()` - used for message validation

✅ **Environment support:**
- iframe (with `window.parent.postMessage`)
- standalone (with `TelegramWebviewProxy`)

## 🧪 Usage Examples

### Integration with Vitest

```typescript
// vitest.setup.ts
import { beforeAll } from 'vitest'
import { mockTelegramEnvExtended } from '@bazaar/telegram-mock'

beforeAll(async () => {
  await mockTelegramEnvExtended({
    user: {
      id: 123456,
      first_name: 'Test User',
      username: 'test_user',
    },
    botToken: process.env.TEST_BOT_TOKEN || 'test_token',
    setupEnvironment: true,
  })
})
```

### Usage in Vite Application

```typescript
// src/main.ts
import { mockTelegramEnvExtended } from '@bazaar/telegram-mock'

// In development mode, setup mock environment
if (import.meta.env.DEV) {
  await mockTelegramEnvExtended({
    botToken: import.meta.env.VITE_BOT_TOKEN,
    setupEnvironment: true,
    onEvent: (event, next) => {
      console.log('[Mock] Event:', event.name, event.params)
      next()
    },
  })
}

// Continue with normal app initialization
import { init } from '@tma.js/sdk'
init()
```

## 🛠️ Development

```bash
# Install dependencies
pnpm install

# Build the package
pnpm build

# Run tests
pnpm test

# Watch mode for development
pnpm dev

# Type checking
pnpm typecheck
```

## 📝 License

MIT

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request or create an Issue.

## 🔗 Useful Links

- [@tma.js Documentation](https://docs.telegram-mini-apps.com/)
- [Telegram Mini Apps Guide](https://core.telegram.org/bots/webapps)
- [Web Crypto API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API)
