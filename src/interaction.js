import { parts, ids, isCar } from './parts'

export function localAnswer(text, view, act) {
  const q = text.toLowerCase().replaceAll('_', ' ')
  const named =
    ids.find((id) =>
      parts[id][0]
        .toLowerCase()
        .split(' & ')
        .some((name) => q.includes(name.replace(/s$/, ''))),
    ) ||
    (isCar && /v6|engine|motor/.test(q) ? 'engine' : null) ||
    (isCar && /steering/.test(q) ? 'steering' : null) ||
    (isCar && /cooling/.test(q) ? 'radiators' : null) ||
    (isCar && /battery/.test(q) ? 'battery' : null) ||
    (isCar
      ? /tyre|tire/.test(q)
        ? 'wheels'
        : /wing/.test(q)
          ? 'front_wing'
          : null
      : q.includes('valve')
        ? 'aortic_valve'
        : q.includes('aort')
          ? 'aorta'
          : q.includes('pulmonary')
            ? 'pulmonary_artery'
            : null)
  if (/^(please )?(remove|hide|take off)\b/.test(q)) {
    const id = named || view.active
    if (!id) return 'Select a part or tell me which one to remove.'
    act({ action: 'remove', target_component: id })
    return `Removed: ${parts[id][0]}. Select another part or choose Show all.`
  }
  if (/^(restore|show) all/.test(q)) {
    act({ action: 'highlight', target_component: 'all' })
    return 'All parts are visible again.'
  }
  const target =
    named || (/what|this|it\b|that|isolate|rotate|highlight|explain/.test(q) ? view.active : null)
  const action = /reset|reassemble|put .*back/.test(q)
    ? 'reset_view'
    : /explode|pull apart|separate/.test(q)
      ? 'explode_layer'
      : /isolate|show only/.test(q)
        ? 'isolate'
        : /rotate|turn to/.test(q)
          ? 'rotate_to'
          : target
            ? 'highlight'
            : null
  if (action) {
    const id = action === 'reset_view' || (action === 'explode_layer' && !named) ? 'all' : target
    if (!id) return 'Which part should I focus on? Select one or name it here.'
    act({ action, target_component: id })
    if (action === 'reset_view') return 'The model is back in its starting position.'
    if (isCar && action === 'explode_layer')
      return 'The parts are separated. Notice how the suspension connects the wheels to the chassis.'
    if (action === 'explode_layer')
      return 'I’ve separated the structures. Look at how the aortic valve sits between the left ventricle and the aorta.'
    return parts[id][3]
  }
  if (isCar)
    return 'This is a simplified 2026 Red Bull RB22. Select a part and ask what it does, or try “Isolate the rear wing.”'
  if (/blood|heart|flow|pump/.test(q))
    return 'The right side sends blood to the lungs for oxygen. The left side then pumps it out to your body through the aorta.'
  return 'Select a structure and ask what it does, or try “Isolate the aortic valve.”'
}

export async function voice(context, act, reply, status, fail, { atlas = false, signal } = {}) {
  if (!atlas && !(await (await fetch('/api/status')).json()).voice) return fail('key')
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true },
  })
  if (signal?.aborted) {
    stream.getTracks().forEach((t) => t.stop())
    return
  }
  const pc = new RTCPeerConnection()
  const audio = new Audio()
  let closed = false,
    snapshot,
    transcript = ''
  function close() {
    if (closed) return
    closed = true
    stream.getTracks().forEach((t) => t.stop())
    pc.close()
    audio.srcObject = null
    status('')
  }
  signal?.addEventListener('abort', close, { once: true })
  const stop = () => {
    if (!closed) {
      close()
      fail('voice')
    }
  }
  pc.onconnectionstatechange = () => {
    if (['disconnected', 'failed'].includes(pc.connectionState)) stop()
  }
  pc.ontrack = (e) => {
    audio.srcObject = e.streams[0]
    audio.play().catch(stop)
  }
  pc.addTrack(stream.getAudioTracks()[0], stream)
  stream.getAudioTracks()[0].addEventListener('ended', stop, { once: true })
  const channel = pc.createDataChannel('oai-events')
  const send = (event) => channel.send(JSON.stringify(event))
  channel.onopen = () => status('Listening')
  channel.onclose = stop
  channel.onmessage = (e) => {
    const msg = JSON.parse(e.data)
    switch (msg.type) {
      case 'input_audio_buffer.speech_started':
        snapshot = context()
        status('Listening')
        break
      case 'input_audio_buffer.committed':
        send({
          type: 'conversation.item.create',
          item: {
            type: 'message',
            role: 'user',
            content: [{ type: 'input_text', text: `[SYSTEM CONTEXT: ${snapshot || context()}]` }],
          },
        })
        send({ type: 'response.create' })
        status('Thinking')
        break
      case 'response.created':
        transcript = ''
        break
      case 'response.output_audio_transcript.delta':
        transcript += msg.delta
        reply(transcript)
        status('Speaking')
        break
      case 'response.done': {
        if (msg.response.status === 'failed') {
          stop()
          break
        }
        const calls = msg.response.output.filter(
          (item) => item.type === 'function_call' && item.status === 'completed',
        )
        for (const call of calls) {
          let result = false
          try {
            if (call.name === 'manipulate_3d_model') result = act(JSON.parse(call.arguments))
          } catch {}
          send({
            type: 'conversation.item.create',
            item: {
              type: 'function_call_output',
              call_id: call.call_id,
              output: JSON.stringify({ success: result }),
            },
          })
        }
        if (calls.length) send({ type: 'response.create' })
        break
      }
      case 'output_audio_buffer.stopped':
        status('Listening')
        break
      case 'error':
        stop()
        break
    }
  }
  try {
    const offer = await pc.createOffer()
    await pc.setLocalDescription(offer)
    const res = await fetch(atlas ? '/api/session?atlas=1' : '/api/session', {
      signal,
      method: 'POST',
      headers: { 'Content-Type': 'application/sdp' },
      body: offer.sdp,
    })
    if (!res.ok) throw Error()
    await pc.setRemoteDescription({ type: 'answer', sdp: await res.text() })
    close.ask = (text) => {
      send({
        type: 'conversation.item.create',
        item: {
          type: 'message',
          role: 'user',
          content: [{ type: 'input_text', text: `[SYSTEM CONTEXT: ${context()}]\n${text}` }],
        },
      })
      send({ type: 'response.create' })
    }
    return close
  } catch {
    stop()
  }
}

export async function hands(video, update, failed, signal) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: 480, height: 360, frameRate: 30 },
  })
  let worker,
    frame,
    busy = false,
    last = -1
  const close = () => {
    signal?.removeEventListener('abort', close)
    cancelAnimationFrame(frame)
    stream.getTracks().forEach((t) => t.stop())
    worker?.terminate()
    if (video.srcObject === stream) video.srcObject = null
  }
  if (signal?.aborted) {
    close()
    return close
  }
  signal?.addEventListener('abort', close, { once: true })
  try {
    video.srcObject = stream
    await video.play()
    if (signal?.aborted) return close
    worker = new Worker(new URL('./tracker.worker.js', import.meta.url), { type: 'module' })
    await new Promise((resolve, reject) => {
      signal?.addEventListener('abort', resolve, { once: true })
      worker.onerror = reject
      worker.onmessage = ({ data }) => (data.ready ? resolve() : reject(new Error(data.error)))
      worker.postMessage({ init: true })
    })
    if (signal?.aborted) return close
    const fail = () => {
      if (video.srcObject === stream) {
        close()
        failed()
      }
    }
    worker.onerror = fail
    stream.getVideoTracks()[0].addEventListener('ended', fail, { once: true })
    worker.onmessage = ({ data }) => {
      busy = false
      if (data.error) return fail()
      update(
        data.landmarks.map((hand) =>
          hand.map((p) => ({ x: (1 - p.x) * innerWidth, y: p.y * innerHeight })),
        ),
        performance.now(),
      )
    }
    const loop = async (time) => {
      frame = requestAnimationFrame(loop)
      if (busy || video.currentTime === last || video.readyState < 2) return
      busy = true
      last = video.currentTime
      try {
        const image = await createImageBitmap(video)
        if (video.srcObject !== stream) return image.close()
        worker.postMessage({ image, time }, [image])
      } catch {
        fail()
      }
    }
    frame = requestAnimationFrame(loop)
    return close
  } catch (err) {
    if (signal?.aborted) return close
    console.error(err)
    close()
    throw err
  }
}
