// Génère une icône PNG placeholder (carré uni + lettre "E" simplifiée) sans dépendance externe.
// electron-builder convertira automatiquement build/icon.png en .ico pour la cible Windows.
const fs = require('fs')
const path = require('path')
const zlib = require('zlib')

const SIZE = 512
const BG = [79, 70, 229, 255] // indigo-600
const FG = [255, 255, 255, 255]

const pixels = Buffer.alloc(SIZE * SIZE * 4)
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    const i = (y * SIZE + x) * 4
    pixels[i] = BG[0]
    pixels[i + 1] = BG[1]
    pixels[i + 2] = BG[2]
    pixels[i + 3] = BG[3]
  }
}

// Dessine une lettre "E" grossière au centre à l'aide de rectangles.
function fillRect(x0, y0, x1, y1, color) {
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * SIZE + x) * 4
      pixels[i] = color[0]
      pixels[i + 1] = color[1]
      pixels[i + 2] = color[2]
      pixels[i + 3] = color[3]
    }
  }
}

const m = 140 // marge
const barH = 56
fillRect(m, m, m + barH, SIZE - m, FG) // barre verticale
fillRect(m, m, SIZE - m, m + barH, FG) // barre haut
fillRect(m, SIZE / 2 - barH / 2, SIZE - m - 40, SIZE / 2 + barH / 2, FG) // barre milieu
fillRect(m, SIZE - m - barH, SIZE - m, SIZE - m, FG) // barre bas

function crc32(buf) {
  let c
  const table = crc32.table || (crc32.table = (() => {
    const t = []
    for (let n = 0; n < 256; n++) {
      c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      t[n] = c
    }
    return t
  })())
  let crc = 0xffffffff
  for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii')
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([len, typeBuf, data, crcBuf])
}

const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(SIZE, 0)
ihdr.writeUInt32BE(SIZE, 4)
ihdr[8] = 8 // bit depth
ihdr[9] = 6 // color type RGBA
ihdr[10] = 0
ihdr[11] = 0
ihdr[12] = 0

const rawWithFilter = Buffer.alloc((SIZE * 4 + 1) * SIZE)
for (let y = 0; y < SIZE; y++) {
  rawWithFilter[y * (SIZE * 4 + 1)] = 0 // filter type: none
  pixels.copy(rawWithFilter, y * (SIZE * 4 + 1) + 1, y * SIZE * 4, (y + 1) * SIZE * 4)
}

const idatData = zlib.deflateSync(rawWithFilter)

const png = Buffer.concat([
  signature,
  chunk('IHDR', ihdr),
  chunk('IDAT', idatData),
  chunk('IEND', Buffer.alloc(0))
])

const outDir = path.join(__dirname, '..', 'build')
fs.mkdirSync(outDir, { recursive: true })
fs.writeFileSync(path.join(outDir, 'icon.png'), png)
console.log('Icône générée:', path.join(outDir, 'icon.png'))
