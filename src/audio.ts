/** Record up to `limit` seconds and return 16 kHz mono WAV as base64. */
export async function record(limit = 45): Promise<{ stop: () => void; done: Promise<{ data: string; mime: string }> }> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), rec = new MediaRecorder(stream), parts: Blob[] = []
  rec.ondataavailable = e => parts.push(e.data)
  const done = new Promise<{ data: string; mime: string }>((ok, bad) => {
    rec.onstop = async () => { stream.getTracks().forEach(t => t.stop()); try { ok({ data: await toWav(new Blob(parts, { type: rec.mimeType })), mime: 'audio/wav' }) } catch (e) { bad(e) } }
  })
  rec.start()
  const timer = setTimeout(() => rec.state !== 'inactive' && rec.stop(), limit * 1000)
  return { stop: () => { clearTimeout(timer); if (rec.state !== 'inactive') rec.stop() }, done }
}
async function toWav(blob: Blob): Promise<string> {
  const ctx = new AudioContext(), src = await ctx.decodeAudioData(await blob.arrayBuffer()); void ctx.close()
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(src.duration * 16000)), 16000), node = off.createBufferSource()
  node.buffer = src; node.connect(off.destination); node.start()
  const pcm = (await off.startRendering()).getChannelData(0), v = new DataView(new ArrayBuffer(44 + pcm.length * 2))
  const w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)
  v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, pcm.length * 2, true)
  pcm.forEach((x, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true))
  const b = new Uint8Array(v.buffer); let s = ''
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768))
  return btoa(s)
}
