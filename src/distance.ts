/** Distance from every pixel to the nearest wet one, exact (Felzenszwalb and Huttenlocher, 2012). */
export function distances(wet: Uint8Array, w: number, h: number): Float32Array {
  const INF = 1e12, out = new Float32Array(w * h), most = Math.max(w, h), f = new Float64Array(most), v = new Int32Array(most), z = new Float64Array(most + 1)
  for (let i = 0; i < w * h; i++) out[i] = wet[i] ? 0 : INF
  const line = (n: number, at: (i: number) => number) => {
    for (let i = 0; i < n; i++) f[i] = out[at(i)]
    let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity
    for (let q = 1; q < n; q++) {
      let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k])
      while (s <= z[k]) { k--; s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]) }
      v[++k] = q; z[k] = s; z[k + 1] = Infinity
    }
    k = 0
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; out[at(q)] = Math.min(INF, (q - v[k]) ** 2 + f[v[k]]) }
  }
  for (let x = 0; x < w; x++) line(h, i => i * w + x)
  for (let y = 0; y < h; y++) line(w, i => y * w + i)
  return out.map(d => Math.sqrt(d))
}
