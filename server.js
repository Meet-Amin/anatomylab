import 'dotenv/config'
import express from 'express'
import { tool } from './src/parts.js'

const app = express()
app.use(express.text({ type: 'application/sdp' }))
app.get('/api/status', (_, res) => res.json({ voice: !!process.env.OPENAI_API_KEY }))
const studyInstructions = `You are AnatomyLab, an anatomy tutor. Answer educational questions briefly in plain language using the current structure, its function and the supplied structures. Avoid personal diagnosis and treatment. Diagrams are schematic. For voice requests to navigate or demonstrate something use manipulate_3d_model, naming the exact structure. Confirm changes only when the tool succeeds. Available animations: Heart, Lungs, Blood circulation, Neuron, Asthma and Ischemic stroke. For a quiz use the quiz action.`
const studyTool = {
  type: 'function',
  name: 'manipulate_3d_model',
  description: 'Control the anatomy atlas.',
  parameters: {
    type: 'object',
    properties: {
      action: {
        type: 'string',
        enum: [
          'show',
          'highlight',
          'play',
          'pause',
          'back',
          'reset',
          'zoom in',
          'zoom out',
          'rotate',
          'separate',
          'quiz',
        ],
      },
      target: { type: 'string', description: 'English anatomical name or empty for current selection.' },
    },
    required: ['action', 'target'],
    additionalProperties: false,
  },
}
const string = { type: 'string' }
const quizSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['questions'],
  properties: {
    questions: {
      type: 'array',
      minItems: 5,
      maxItems: 5,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['prompt', 'options', 'correct', 'explanation'],
        properties: {
          prompt: string,
          options: { type: 'array', items: string, minItems: 4, maxItems: 4 },
          correct: { type: 'integer', minimum: 0, maximum: 3 },
          explanation: string,
        },
      },
    },
  },
}
app.post('/api/study', express.json({ limit: '10kb' }), async (req, res) => {
  if (!process.env.OPENAI_API_KEY) return res.sendStatus(503)
  const { context, question, quiz } = req.body || {}
  if (typeof context !== 'string' || typeof question !== 'string') return res.sendStatus(400)
  try {
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        model: 'gpt-4.1-mini',
        store: false,
        max_output_tokens: quiz ? 1700 : 350,
        instructions:
          studyInstructions +
          (quiz
            ? ' Generate five different multiple-choice questions about this topic. Use exactly one correct option and a zero-based correct index. Include a brief explanation for each.'
            : ' This is text mode. Answer only, without claiming to change the viewer.'),
        input: JSON.stringify({ context, question }),
        ...(quiz
          ? { text: { format: { type: 'json_schema', name: 'quiz', strict: true, schema: quizSchema } } }
          : {}),
      }),
    })
    if (!response.ok) return res.sendStatus(502)
    const data = await response.json()
    const answer = data.output
      .flatMap((o) => o.content || [])
      .find((c) => c.type === 'output_text')?.text
    if (!answer) return res.sendStatus(502)
    res.json(quiz ? JSON.parse(answer) : { answer })
  } catch {
    res.sendStatus(502)
  }
})
const instructions = `You are AnatomyLab, a friendly and encouraging spatial science and engineering tutor. The learner explores a simplified 3D teaching model identified in the latest SYSTEM CONTEXT. Only use the listed components of that model. Speak in one to three natural sentences unless asked for detail. Use everyday analogies and relate your explanation to the current gesture, geometry and function. Never respond to tracking alone or mention the context, text, JSON or data channels. Resolve "this" using the current target; if unclear, ask them to point. Use manipulate_3d_model for requested changes and confirm only on success.`
app.post('/api/session', async (req, res) => {
  if (!process.env.OPENAI_API_KEY) return res.sendStatus(503)
  if (!req.body?.startsWith('v=0')) return res.sendStatus(400)
  const form = new FormData()
  form.set('sdp', req.body)
  form.set(
    'session',
    JSON.stringify({
      type: 'realtime',
      model: 'gpt-realtime',
      instructions: req.query.atlas === '1' ? studyInstructions : instructions,
      tools: [req.query.atlas === '1' ? studyTool : tool],
      audio: {
        input: {
          turn_detection: {
            type: 'server_vad',
            create_response: false,
            interrupt_response: true,
            ...(req.query.atlas === '1' ? { silence_duration_ms: 320, prefix_padding_ms: 250 } : {}),
          },
        },
        output: { voice: 'marin' },
      },
    }),
  )
  try {
    const response = await fetch('https://api.openai.com/v1/realtime/calls', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: form,
    })
    if (!response.ok) return res.sendStatus(502)
    res.type('application/sdp').send(await response.text())
  } catch {
    res.sendStatus(502)
  }
})
if (process.argv.includes('--production')) app.use(express.static('dist'))
else {
  const { createServer } = await import('vite')
  app.use((await createServer({ server: { middlewareMode: true } })).middlewares)
}
app.listen(process.env.PORT || 5173, () =>
  console.log(`AnatomyLab: http://localhost:${process.env.PORT || 5173}`),
)
