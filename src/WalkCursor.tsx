import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import type { Mesh } from 'three'

// A small square in clip space keeps the ring circular and the same size in CSS pixels.
const size = 32

export function WalkCursor() {
  const { width, height } = useThree((state) => state.size)
  const cursor = useRef<Mesh>(null)
  useFrame(({ gl }) => {
    if (cursor.current) cursor.current.visible = !gl.xr.isPresenting
  })

  if (!width || !height) return null
  return (
    <mesh ref={cursor} name="walk-cursor" frustumCulled={false} raycast={() => {}} renderOrder={1000}>
      <planeGeometry args={[(2 * size) / width, (2 * size) / height]} />
      <shaderMaterial
        transparent
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
        vertexShader={`varying vec2 offset;
          void main() {
            offset = (uv - 0.5) * float(${size});
            gl_Position = vec4(position.xy, 0.0, 1.0);
          }`}
        fragmentShader={`varying vec2 offset;
          void main() {
            float radius = length(offset);
            float dotEdge = radius - 2.0;
            float ringEdge = abs(radius - 12.5) - 1.0;
            float edge = min(dotEdge, ringEdge);
            float aa = max(0.5 * fwidth(radius), 0.01);
            vec3 ink = dotEdge < ringEdge ? vec3(1.0) : vec3(0.03, 0.88, 1.0);
            vec3 color = ink * (1.0 - smoothstep(-aa, aa, edge));
            float alpha = 1.0 - smoothstep(1.5 - aa, 1.5 + aa, edge);
            gl_FragColor = vec4(color, alpha);
            #include <colorspace_fragment>
          }`}
      />
    </mesh>
  )
}
