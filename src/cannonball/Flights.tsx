// Aircraft over the airport (phase 8): landing airliners crossing low over the road at marks.airport.approach,
// a transport taking off from the garrison, and their navigation and landing lights. Timed from the player's s and
// speed (Δs/Δt) so a landing jet passes overhead; without a view (?course= preview) it just repeats.
// Owner from phase 8 stage 1: south. Stage 0: an empty frame, already placed in CourseScene.
// Load models with useModels from ./Props, and only ids listed in the meshy report (a missing file is a 404).
import type { Tracker } from './CourseSky'
import type { SceneView } from './Hideout'

export function Flights(_props: { view?: SceneView; track: Tracker }) {
  return <group />
}
