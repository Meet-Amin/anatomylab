// Keep the same recognizer across turns. Some browsers end a continuous
// session after silence, so re-arm it unless muted or reading an answer.
export function listen(Recognition, signal, { onText, status, fail }) {
  const mic = new Recognition()
  mic.lang = 'en-US'
  mic.continuous = true
  mic.interimResults = true
  let running = false,
    reading = false,
    retry,
    early,
    pending,
    handled = -1,
    failures = 0
  const restart = () => {
    clearTimeout(retry)
    if (!signal.aborted && !reading && !running) {
      retry = setTimeout(start, failures ? 500 * 2 ** failures : 100)
    }
  }
  function start() {
    if (signal.aborted || running || reading) return
    handled = -1
    running = true
    status('Listening')
    try {
      mic.start()
    } catch {
      fail('Could not start the microphone. Check site permissions.')
    }
  }
  function deliver(index, text) {
    if (signal.aborted || reading || index <= handled) return
    failures = 0
    handled = index
    onText(text)
  }
  mic.onresult = (e) => {
    for (let i = e.resultIndex ?? 0; i < e.results.length; i++) {
      const result = e.results[i]
      const text = result[0].transcript.trim()
      if (!text || i <= handled) continue
      if (result.isFinal === false && pending === text) continue
      clearTimeout(early)
      pending = ''
      if (result.isFinal !== false) deliver(i, text)
      // Only short unambiguous commands are safe to act on before finalization.
      else if (
        /^(zoom in|zoom out|go back|pause|resume|stop listening|mute microphone|(show( me)?|open|play) (the )?(brain|cerebrum|heart|lungs|blood flow|breathing|full body|neuron))$/i.test(
          text,
        )
      ) {
        pending = text
        early = setTimeout(() => deliver(i, text), text.length > 10 ? 350 : 230)
      }
    }
  }
  mic.onerror = (e) => {
    if (signal.aborted || reading || e.error === 'aborted' || e.error === 'no-speech') return
    if (e.error === 'network' && ++failures <= 3) {
      status('Reconnecting')
      return
    }
    fail(
      e.error === 'network'
        ? 'Speech service unavailable. Check your connection and retry.'
        : 'Microphone unavailable. Allow microphone access and retry.',
    )
  }
  mic.onend = () => {
    clearTimeout(early)
    pending = ''
    running = false
    restart()
  }
  signal.addEventListener(
    'abort',
    () => {
      clearTimeout(retry)
      clearTimeout(early)
      if (running) mic.abort()
    },
    { once: true },
  )
  start()
  return (text) => {
    if (signal.aborted || !window.speechSynthesis) return
    reading = true
    status('Speaking')
    if (running) mic.abort()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.rate = 1.1
    utterance.onend = utterance.onerror = () => {
      if (signal.aborted) return
      reading = false
      restart()
    }
    speechSynthesis.speak(utterance)
  }
}
