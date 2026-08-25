// Génère l'icône de l'app (courbe de l'oubli, même dessin que resources/logo.svg /
// src/renderer/src/components/Logo.tsx) en plusieurs résolutions, sans dépendance
// externe : rendu vectoriel "à la main" (distance à un polyligne échantillonné
// depuis les courbes de Bézier du SVG) + encodage PNG/ICO manuel via zlib.
const fs = require('fs')
const path = require('path')
const zlib = require('zlib')

// --- Couleurs (mêmes valeurs que le dégradé du logo) ---------------------
const BG_A = [99, 102, 241] // #6366f1
const BG_B = [67, 56, 202] // #4338ca
const CURVE_A = [199, 210, 254] // #c7d2fe
const CURVE_B = [255, 255, 255] // #ffffff
const DOT_BLANC = [255, 255, 255, 255]
const DOT_AMBRE = [251, 191, 36, 255] // #fbbf24

// --- Géométrie (coordonnées normalisées 0-100, comme le viewBox du SVG) ---
function echantillonnerCubique(p0, c1, c2, p1, nbPoints) {
  const points = []
  for (let i = 1; i <= nbPoints; i++) {
    const t = i / nbPoints
    const mt = 1 - t
    const x = mt ** 3 * p0[0] + 3 * mt ** 2 * t * c1[0] + 3 * mt * t ** 2 * c2[0] + t ** 3 * p1[0]
    const y = mt ** 3 * p0[1] + 3 * mt ** 2 * t * c1[1] + 3 * mt * t ** 2 * c2[1] + t ** 3 * p1[1]
    points.push([x, y])
  }
  return points
}

function construirePolyligneCourbe() {
  let courant = [14, 38]
  const points = [courant]
  const etapes = [
    { type: 'C', c1: [22, 50], c2: [26, 58], p: [30, 66] },
    { type: 'L', p: [32, 52] },
    { type: 'C', c1: [40, 58], c2: [45, 64], p: [50, 70] },
    { type: 'L', p: [53, 46] },
    { type: 'C', c1: [61, 51], c2: [67, 55], p: [72, 60] },
    { type: 'L', p: [75, 34] },
    { type: 'C', c1: [80, 37], c2: [84, 40], p: [87, 43] }
  ]
  for (const etape of etapes) {
    if (etape.type === 'L') {
      points.push(etape.p)
    } else {
      points.push(...echantillonnerCubique(courant, etape.c1, etape.c2, etape.p, 10))
    }
    courant = etape.p
  }
  return points
}

const POLYLIGNE = construirePolyligneCourbe()
const DOTS = [
  { c: [32, 52], r: 4.2, couleur: DOT_BLANC },
  { c: [53, 46], r: 4.2, couleur: DOT_BLANC },
  { c: [75, 34], r: 4.6, couleur: DOT_AMBRE }
]

function distancePointSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax
  const dy = by - ay
  const lenCarre = dx * dx + dy * dy
  let t = lenCarre === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lenCarre
  t = Math.max(0, Math.min(1, t))
  const projX = ax + t * dx
  const projY = ay + t * dy
  return Math.hypot(px - projX, py - projY)
}

function distancePolyligne(nx, ny) {
  let min = Infinity
  for (let i = 0; i < POLYLIGNE.length - 1; i++) {
    const [ax, ay] = POLYLIGNE[i]
    const [bx, by] = POLYLIGNE[i + 1]
    const d = distancePointSegment(nx, ny, ax, ay, bx, by)
    if (d < min) min = d
  }
  return min
}

/** Distance signée à un rectangle arrondi (négative à l'intérieur), formule classique. */
function distanceRectArrondi(nx, ny, x0, y0, x1, y1, rayon) {
  const cx = (x0 + x1) / 2
  const cy = (y0 + y1) / 2
  const hx = (x1 - x0) / 2 - rayon
  const hy = (y1 - y0) / 2 - rayon
  const px = Math.abs(nx - cx) - hx
  const py = Math.abs(ny - cy) - hy
  const distExterieure = Math.hypot(Math.max(px, 0), Math.max(py, 0))
  const distInterieure = Math.min(Math.max(px, py), 0)
  return distExterieure + distInterieure - rayon
}

function melanger(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

/** Dessine l'icône dans un buffer RGBA de `taille` x `taille` pixels. */
function rendreIcone(taille) {
  const pixels = Buffer.alloc(taille * taille * 4)
  const epaisseurTrait = taille <= 20 ? 7 : 5.5 // trait relativement plus épais aux petites tailles (lisibilité)

  for (let y = 0; y < taille; y++) {
    for (let x = 0; x < taille; x++) {
      const nx = (x / taille) * 100
      const ny = (y / taille) * 100
      const i = (y * taille + x) * 4

      const dRect = distanceRectArrondi(nx, ny, 2, 2, 98, 98, 24)
      if (dRect > 0.6) {
        // Hors de l'icône : transparent.
        continue
      }

      const t = Math.max(0, Math.min(1, (nx + ny) / 200))
      let couleur = melanger(BG_A, BG_B, t)
      let alpha = 255
      if (dRect > -0.6) alpha = Math.round(255 * (1 - (dRect + 0.6) / 1.2)) // anti-aliasing du bord

      let peintParUnPoint = false
      for (const dot of DOTS) {
        const d = Math.hypot(nx - dot.c[0], ny - dot.c[1]) - dot.r
        if (d < 0.4) {
          const a = d > -0.4 ? Math.round(255 * (1 - (d + 0.4) / 0.8)) : 255
          couleur = dot.couleur
          alpha = Math.min(alpha, 255)
          pixels[i] = couleur[0]
          pixels[i + 1] = couleur[1]
          pixels[i + 2] = couleur[2]
          pixels[i + 3] = a
          peintParUnPoint = true
          break
        }
      }
      if (peintParUnPoint) continue

      const dCurve = distancePolyligne(nx, ny) - epaisseurTrait / 2
      if (dCurve < 0.5) {
        const tCurve = Math.max(0, Math.min(1, nx / 100))
        couleur = melanger(CURVE_A, CURVE_B, tCurve)
        if (dCurve > -0.5) {
          const aTrait = Math.round(255 * (1 - (dCurve + 0.5) / 1))
          alpha = Math.min(alpha, Math.max(aTrait, 0))
        }
      }

      pixels[i] = Math.round(couleur[0])
      pixels[i + 1] = Math.round(couleur[1])
      pixels[i + 2] = Math.round(couleur[2])
      pixels[i + 3] = alpha
    }
  }
  return pixels
}

// --- Encodage PNG (identique en esprit à l'ancienne version du script) ---
function crc32(buf) {
  let table = crc32.table
  if (!table) {
    table = crc32.table = []
    for (let n = 0; n < 256; n++) {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      table[n] = c
    }
  }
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

function encoderPNG(pixels, taille) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(taille, 0)
  ihdr.writeUInt32BE(taille, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // color type RGBA
  const rawAvecFiltre = Buffer.alloc((taille * 4 + 1) * taille)
  for (let y = 0; y < taille; y++) {
    rawAvecFiltre[y * (taille * 4 + 1)] = 0
    pixels.copy(rawAvecFiltre, y * (taille * 4 + 1) + 1, y * taille * 4, (y + 1) * taille * 4)
  }
  const idat = zlib.deflateSync(rawAvecFiltre)
  return Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))])
}

// --- Encodage ICO (répertoire d'images PNG, supporté depuis Windows Vista) ---
function encoderICO(pngsParTaille) {
  const nb = pngsParTaille.length
  const entete = Buffer.alloc(6)
  entete.writeUInt16LE(0, 0) // reserved
  entete.writeUInt16LE(1, 2) // type = icone
  entete.writeUInt16LE(nb, 4)

  const entrees = []
  const donnees = []
  let offset = 6 + nb * 16
  for (const { taille, png } of pngsParTaille) {
    const entree = Buffer.alloc(16)
    entree[0] = taille >= 256 ? 0 : taille
    entree[1] = taille >= 256 ? 0 : taille
    entree[2] = 0 // palette
    entree[3] = 0 // reserved
    entree.writeUInt16LE(1, 4) // color planes
    entree.writeUInt16LE(32, 6) // bits per pixel
    entree.writeUInt32LE(png.length, 8)
    entree.writeUInt32LE(offset, 12)
    entrees.push(entree)
    donnees.push(png)
    offset += png.length
  }
  return Buffer.concat([entete, ...entrees, ...donnees])
}

const TAILLES_ICO = [16, 24, 32, 48, 64, 128, 256]
const pngsParTaille = TAILLES_ICO.map((taille) => ({ taille, png: encoderPNG(rendreIcone(taille), taille) }))

const outDir = path.join(__dirname, '..', 'build')
fs.mkdirSync(outDir, { recursive: true })

// icon.png : grande résolution unique (utilisée par Tray/nativeImage et par
// certains outils qui préfèrent un PNG source, ex. icônes Linux/macOS futures).
fs.writeFileSync(path.join(outDir, 'icon.png'), encoderPNG(rendreIcone(512), 512))
console.log('Icône PNG générée:', path.join(outDir, 'icon.png'))

// icon.ico : multi-résolution, utilisée pour la fenêtre/barre des tâches Windows
// et l'exécutable packagé (voir src/main/icon.ts et electron-builder.yml).
fs.writeFileSync(path.join(outDir, 'icon.ico'), encoderICO(pngsParTaille))
console.log('Icône ICO générée:', path.join(outDir, 'icon.ico'))
