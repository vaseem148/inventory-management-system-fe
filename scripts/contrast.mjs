/**
 * The text of a page that WCAG AA calls too pale: under 4.5:1, or 3:1 for large text, in the theme in view.
 * The colours of the app are oklch with see-through layers and gradients, so the browser mixes them itself: one
 * pixel of a canvas for each colour, then every layer between the text and the first solid ground.
 */
export const paleTexts = (page) =>
  page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const pen = canvas.getContext('2d', { willReadFrequently: true })
    const known = new Map()
    const rgba = (color) => {
      if (!known.has(color)) {
        pen.clearRect(0, 0, 1, 1)
        pen.fillStyle = color
        pen.fillRect(0, 0, 1, 1)
        const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data
        known.set(color, [r, g, b, a / 255])
      }
      return known.get(color)
    }
    const over = (top, ground, opacity = 1) =>
      [0, 1, 2].map((i) => top[i] * top[3] * opacity + ground[i] * (1 - top[3] * opacity))
    const luminance = (color) => {
      const [r, g, b] = color
        .map((v) => v / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const ratio = (a, b) => {
      const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
      return (light + 0.05) / (dark + 0.05)
    }

    /** What the text stands on. A gradient gives several answers, and the text has to be readable on all of them. */
    const grounds = (el) => {
      const layers = []
      let solid = [[255, 255, 255]]
      for (let e = el; e; e = e.parentElement) {
        const style = getComputedStyle(e)
        const color = rgba(style.backgroundColor)
        if (style.backgroundImage.includes('linear-gradient(')) {
          const stops = style.backgroundImage.match(/(?:oklch|oklab|rgba?|color)\([^)]*\)/g) ?? []
          const below = color[3] === 1 ? color : [255, 255, 255]
          solid = stops.map((stop) => over(rgba(stop), below))
          if (stops.every((stop) => rgba(stop)[3] === 1)) break
        }
        if (color[3] === 1) {
          solid = [color]
          break
        }
        if (color[3] > 0) layers.push(color)
      }
      return solid.map((ground) => layers.reduceRight((below, layer) => over(layer, below), ground))
    }

    const found = new Set()
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement
      if (!node.textContent.trim() || !el || el.closest('.sr-only, option, [aria-hidden=true]')) continue
      // WCAG leaves out what cannot be used at the moment.
      if (el.closest(':disabled, [aria-disabled=true]') || el.closest('label')?.querySelector(':disabled'))
        continue
      const box = el.getBoundingClientRect()
      const style = getComputedStyle(el)
      if (!box.width || !box.height || style.visibility === 'hidden') continue
      let opacity = 1
      for (let e = el; e; e = e.parentElement) opacity *= Number(getComputedStyle(e).opacity)
      if (opacity === 0) continue
      const color = rgba(el.closest('svg') ? style.fill : style.color)
      const worst = Math.min(...grounds(el).map((ground) => ratio(over(color, ground, opacity), ground)))
      const size = parseFloat(style.fontSize)
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700)
      if (worst < (large ? 3 : 4.5))
        found.add(`${worst.toFixed(2)}:1 "${node.textContent.trim().slice(0, 30)}"`)
    }
    return [...found]
  })
