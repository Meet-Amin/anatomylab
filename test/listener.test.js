import assert from 'node:assert/strict'
import test from 'node:test'
import { listen } from '../src/atlas/listener.js'

test('continuous listening executes a stable partial once, recovers from silence and respects mute', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const session = new AbortController()
  let mic,
    starts = 0
  const commands = []
  class Recognition {
    start() {
      mic = this
      starts++
    }
    abort() {
      this.onend()
    }
    emit(index, transcript, isFinal) {
      this.onresult({
        resultIndex: index,
        results: { length: index + 1, [index]: { 0: { transcript }, isFinal } },
      })
    }
  }
  listen(Recognition, session.signal, {
    onText: (text) => commands.push(text),
    status: () => {},
    fail: assert.fail,
  })
  assert.equal(mic.continuous, true)
  mic.emit(0, 'zoom in', false)
  t.mock.timers.tick(400)
  assert.deepEqual(commands, ['zoom in'])
  mic.emit(0, 'zoom in', true)
  mic.emit(1, 'show the heart', true)
  mic.onerror({ error: 'no-speech' })
  mic.onend()
  t.mock.timers.tick(150)
  assert.equal(starts, 2)
  mic.emit(0, 'go back', true)
  mic.emit(1, 'pause', false)
  session.abort()
  t.mock.timers.tick(2000)
  assert.equal(starts, 2)
  assert.deepEqual(commands, ['zoom in', 'show the heart', 'go back'])
})
