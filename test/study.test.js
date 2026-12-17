import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildTree } from '../src/atlas/data.js'
import { command, paths, localQuiz } from '../src/atlas/study.js'

const data = (name) => JSON.parse(readFileSync(new URL(`../public/atlas/${name}.json`, import.meta.url)))
const { parts, concepts } = data('atlas')
const { nodes } = buildTree([...parts, ...data('supplement')], concepts)

test('micro paths lead to nonempty structures without changing physical body bounds', () => {
  for (const track of paths) {
    for (const id of track) {
      const node = nodes[id]
      assert.ok(node.parts.length, id)
      assert.ok(node.parts.every((p) => p.bounds.flat().every(Number.isFinite)))
      for (const link of [...(node.links || []), ...Object.keys(node.callouts || {})])
        assert.ok(nodes[link], link)
    }
  }
  assert.ok(nodes.body.parts.every((p) => !p.geometry))
})
test('spoken commands distinguish similarly named structures and choose a motion', () => {
  assert.deepEqual(command('Show me the big brain.', nodes, 'body'), { action: 'show', id: 'cerebrum' })
  assert.equal(command('Explain the frontal lobe', nodes, 'brain').id, 'frontal')
  assert.equal(command('What does this do?', nodes, 'kidneys').id, 'kidneys')
  for (const [q, id] of [
    ['Play blood flow', 'circulation'],
    ['Show a stroke', 'stroke'],
    ['Animate breathing', 'lungs'],
  ]) {
    const action = command(q, nodes, 'body')
    assert.equal(action.action, 'play')
    assert.equal(action.id, id)
  }
})
test('atlas review includes the selected topic and keeps answers matched after shuffling', () => {
  const quiz = localQuiz(nodes, 'heart')
  assert.equal(quiz[0].id, 'heart')
  assert.equal(new Set(quiz.map((q) => q.id)).size, 5)
  for (const q of quiz) {
    assert.equal(new Set(q.options).size, 4)
    assert.equal(q.options[q.correct], nodes[q.id].name)
  }
})
