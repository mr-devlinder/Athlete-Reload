export type ProviderResult = { output: any; operationalModel: string }

const models = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']

export async function requestProviderJson(apiKey: string, instruction: string, packet: any): Promise<ProviderResult> {
  let lastResponse: Response | null = null
  for (const model of models) {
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
    if (![429, 503].includes(response.status)) break
  }
  throw new Error(`Provider request failed (${lastResponse?.status ?? 'no response'})`)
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
