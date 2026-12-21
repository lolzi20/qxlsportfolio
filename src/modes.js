/* Power styles. Each recolors the cursor powers, the cosmos and the site accents.
   c1/c2 = the two energies, c3 = their fusion, core = hottest highlight.
   bg = nebula palette for the background shader (0..1): inner, main, outer, accent.
   accent = CSS accents (--blue / --violet). */
export const MODES = {
  void: {
    name: 'Void', kanji: '空', key: '1',
    c1: [74, 168, 255], c2: [255, 59, 92], c3: [176, 75, 255], core: [235, 242, 255],
    bg: [[0.45, 0.85, 1.0], [0.10, 0.33, 1.0], [0.50, 0.22, 1.0], [1.0, 0.36, 0.78]],
    accent: ['#4aa8ff', '#b04bff'],
  },
  flame: {
    name: 'Flame', kanji: '炎', key: '2',
    c1: [255, 138, 36], c2: [255, 52, 28], c3: [255, 196, 70], core: [255, 244, 214],
    bg: [[1.0, 0.82, 0.45], [1.0, 0.33, 0.06], [0.55, 0.05, 0.08], [1.0, 0.68, 0.18]],
    accent: ['#ff9a3c', '#ff3d2e'],
  },
  sun: {
    name: 'Sun', kanji: '日', key: '3',
    c1: [255, 196, 72], c2: [222, 38, 58], c3: [255, 128, 44], core: [255, 250, 232],
    bg: [[1.0, 0.94, 0.68], [0.95, 0.55, 0.12], [0.68, 0.08, 0.18], [1.0, 0.32, 0.2]],
    accent: ['#ffc248', '#e0263a'],
  },
  blade: {
    name: 'Blade', kanji: '刃', key: '4',
    c1: [170, 224, 255], c2: [96, 214, 190], c3: [214, 236, 255], core: [255, 255, 255],
    bg: [[0.80, 0.95, 1.0], [0.22, 0.50, 0.62], [0.14, 0.22, 0.38], [0.55, 1.0, 0.88]],
    accent: ['#9fdcff', '#5fd6be'],
  },
}

export const MODE_KEYS = Object.keys(MODES)
