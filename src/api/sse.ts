import { apiUrl } from './client'

export type LiveEvent = {
  event: string
  data: string
}

export function openEventStream(
  path: string,
  headers: HeadersInit,
  onEvent: (event: LiveEvent) => void,
  onError: (error: Error) => void,
) {
  const controller = new AbortController()

  void (async () => {
    try {
      const response = await fetch(apiUrl(path), {
        headers: { Accept: 'text/event-stream', ...headers },
        signal: controller.signal,
      })
      if (!response.ok || !response.body) {
        const text = await response.text()
        throw new Error(text || response.statusText)
      }
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const chunks = buffer.split('\n\n')
        buffer = chunks.pop() ?? ''
        for (const chunk of chunks) {
          if (!chunk.trim()) continue
          let event = 'message'
          const dataLines: string[] = []
          for (const line of chunk.split('\n')) {
            if (line.startsWith('event:')) event = line.slice(6).trim()
            if (line.startsWith('data:')) dataLines.push(line.slice(5).trim())
          }
          if (dataLines.length) onEvent({ event, data: dataLines.join('\n') })
        }
      }
    } catch (error) {
      if (controller.signal.aborted) return
      onError(error instanceof Error ? error : new Error('Live updates stopped'))
    }
  })()

  return () => controller.abort()
}
