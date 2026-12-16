import { existsSync, readFileSync } from 'node:fs'
import catalog from './src/stream/catalog.json' with { type: 'json' }
import { readLyrics } from './src/stream/lyrics.ts'
import react from '@vitejs/plugin-react'
import path from 'path'
import { defineConfig } from 'vite'
import dts from 'vite-plugin-dts'
import federation from '@originjs/vite-plugin-federation'
import { xriftDev } from '@xrift/sdk/vite'

export default defineConfig({
  optimizeDeps: { entries: ['index.html'] },
  plugins: [
    react(),
    // <Item itemId> をローカルでも本番と同じバンドルで動かすための中継（要 xrift login）
    xriftDev(),
    dts({
      insertTypesEntry: true,
    }),
    federation({
      name: 'xrift_xrift_world_nova_rokku',
      filename: 'remoteEntry.js',
      exposes: {
        './World': './src/index.tsx',
      },
      shared: {
        react: {
          singleton: true,
          import: false,
          generate: false,
          requiredVersion: '*',
        },
        'react-dom': {
          singleton: true,
          import: false,
          generate: false,
          requiredVersion: '*',
        },
        'react-dom/client': {
          singleton: true,
          import: false,
          generate: false,
        },
        'react/jsx-runtime': {
          singleton: true,
          import: false,
          generate: false,
        },
        three: {
          singleton: true,
          import: false,
          generate: false,
          requiredVersion: '*',
        },
        'three/addons/loaders/GLTFLoader.js': {
          singleton: true,
          import: false,
          generate: false,
        },
        'three/addons/loaders/DRACOLoader.js': {
          singleton: true,
          import: false,
          generate: false,
        },
        'three/addons/loaders/KTX2Loader.js': {
          singleton: true,
          import: false,
          generate: false,
        },
        '@react-three/fiber': {
          singleton: true,
          import: false,
          generate: false,
          requiredVersion: '*',
        },
        '@react-three/rapier': {
          singleton: true,
          import: false,
          generate: false,
          requiredVersion: '*',
        },
        '@react-three/drei': {
          singleton: true,
          import: false,
          generate: false,
          requiredVersion: '*',
        },
        '@react-three/uikit': {
          singleton: true,
          import: false,
          generate: false,
          requiredVersion: '*',
        },
        '@pmndrs/uikit': {
          singleton: true,
          import: false,
          generate: false,
          requiredVersion: '*',
        },
        '@xrift/world-components': {
          singleton: true,
          import: false,
          generate: false,
          requiredVersion: '*',
        },
      },
    }),
  ],
  build: {
    // Only the federated XRift world ships. The dev shell includes VR emulators.
    rollupOptions: { input: 'src/remote.ts' },
    target: 'esnext',
    minify: false,
    cssCodeSplit: false,
    assetsDir: '',
  },
  resolve: {
    alias: {
      '~': path.resolve(import.meta.dirname, './src'),
    },
  },
  define: {
    __STREAM_MUSIC__: JSON.stringify(
      Object.fromEntries(
        catalog.tracks.flatMap(({ id }) => {
          const prefix = 'local/music/' + id
          const audio = ['.ogg', '.mp3']
            .map((ext) => prefix + ext)
            .find((file) => existsSync(path.join(import.meta.dirname, 'public', file)))
          if (!audio) return []
          const read = (extension: string) => {
            const file = path.join(import.meta.dirname, 'public', prefix + extension)
            return existsSync(file) ? readFileSync(file, 'utf8') : ''
          }
          return [[id, { path: audio, lyrics: readLyrics(read('.lrc'), read('.md')) }]]
        }),
      ),
    ),
    __ROKKU_MEDIA__: JSON.stringify(
      Object.fromEntries(
        [
          'vending.glb',
          'poster.webp',
          'rain.mp3',
          'rail.mp3',
          'street.mp3',
          'lead.mp3',
          'river.mp3',
          'arcade.mp3',
        ]
          .filter((name) => existsSync(path.join(import.meta.dirname, 'public/local', name)))
          .map((name) => [name.split('.')[0], 'local/' + name]),
      ),
    ),
    global: 'globalThis',
  },
})
