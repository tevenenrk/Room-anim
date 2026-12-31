// Plik .gz z sieci → rozpakowane bajty. Jedne serwery podają go spakowany, inne każą przeglądarce rozpakować go od razu; rozpoznajemy to po pierwszych dwóch bajtach.
export async function rozpakuj(u) {
  const o = await fetch(u); if (!o.ok) throw new Error(u + ' ' + o.status);
  const b = await o.arrayBuffer(), g = new Uint8Array(b, 0, Math.min(2, b.byteLength));
  return g[0] === 0x1f && g[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b;
}
