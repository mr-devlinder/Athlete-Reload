export type ProviderResult = { output: any; operationalModel: string }

const models = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash']
const transientStatusCodes = new Set([429, 500, 502, 503, 504])

export async function requestProviderJson(apiKey: string, instruction: string, packet: any): Promise<ProviderResult> {
  let lastResponse: Response | null = null
  const attempts = models.flatMap((model) => [model, model])
  for (const [attemptIndex, model] of attempts.entries()) {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: `${instruction}\n\nDecision packet:\n${JSON.stringify(packet)}` }] }], generationConfig: { responseMimeType: 'application/json', temperature: .3 } }),
    })
    lastResponse = response
    if (response.ok) {
      const data = await response.json()
      const text = data?.candidates?.[0]?.content?.parts?.map((part: any) => part?.text ?? '').join('').trim()
      if (!text) throw new Error('Provider returned no structured output')
      return { output: JSON.parse(text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim()), operationalModel: model }
    }
    if (!transientStatusCodes.has(response.status)) break
    if (attemptIndex < attempts.length - 1) await delay(250 * (attemptIndex + 1))
  }
  throw new Error(`Provider request failed (${lastResponse?.status ?? 'no response'})`)
}

function delay(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

export async function transcribeProviderAudio(apiKey: string, audioBase64: string, mimeType: string) {
  if (!audioBase64 || audioBase64.length > 20_000_000 || !mimeType.startsWith('audio/')) throw new Error('Invalid or oversized audio recording')
  const model = models[0]
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Transcribe this athlete voice note faithfully. Return only the spoken words.' }, { inline_data: { data: audioBase64, mime_type: mimeType } }] }] }),
  })
  if (!response.ok) throw new Error('Audio transcription failed')
  const data = await response.json()
  return String(data?.candidates?.[0]?.content?.parts?.map((part: any) => part?.text ?? '').join('') ?? '').trim()
}
