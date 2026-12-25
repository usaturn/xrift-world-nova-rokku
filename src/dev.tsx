import { DevEnvironment } from '@xrift/world-components/dev'
/**
 * 開発環境用エントリーポイント
 *
 * ローカル開発時（npm run dev）に使用されます。
 * 本番ビルド（npm run build）では使用されません。
 */

import { XRiftProvider } from '@xrift/world-components'
import type { CameraConfig, PhysicsConfig } from '@xrift/world-components'
import { createRoot } from 'react-dom/client'
import { World } from './World'
import { VoicePreview } from './cannonball/VoicePreview'
import { devShift } from './cannonball/secondaryInput'
import xriftConfig from '../xrift.json'

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Root element not found')

const worldConfig = xriftConfig.world as {
  physics?: PhysicsConfig
  camera?: CameraConfig
  outputBufferType?: string
}

const voice = new URLSearchParams(window.location.search).get('voices')
// PhysicsPlayer stops keyboard events in window capture, so install first.
const stopShift = voice === null && devShift?.listen()
if (import.meta.hot && stopShift) import.meta.hot.dispose(stopShift)

createRoot(rootElement).render(
  <XRiftProvider baseUrl="/">
    {voice !== null ? <VoicePreview initial={voice} /> : (
      <DevEnvironment
        physicsConfig={worldConfig.physics}
        camera={{ ...worldConfig.camera, fov: 68 }}
        spawnPosition={[0, 1.6, 11.6]}
        shadows={false}
        outputBufferType={worldConfig.outputBufferType}
      >
        <World />
      </DevEnvironment>
    )}
  </XRiftProvider>,
)
