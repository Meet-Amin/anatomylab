import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'

let tracker
self.onmessage = async ({ data }) => {
  try {
    if (data.init) {
      const files = await FilesetResolver.forVisionTasks(`${self.location.origin}/wasm`, true)
      tracker = await HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: `${self.location.origin}/hand_landmarker.task` },
        runningMode: 'VIDEO',
        numHands: 2,
      })
      self.postMessage({ ready: true })
    } else {
      const { landmarks } = tracker.detectForVideo(data.image, data.time)
      self.postMessage({ landmarks })
    }
  } catch (error) {
    self.postMessage({ error: String(error) })
  } finally {
    data.image?.close()
  }
}
