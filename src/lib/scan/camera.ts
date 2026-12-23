/**
 * Reading barcodes from the camera. The browser's own BarcodeDetector when it has one (Chrome on Android);
 * otherwise zxing-wasm, whose WebAssembly file is served by this site rather than a CDN, and only loaded the
 * first time someone opens the camera.
 */

export interface Detector {
  /** The codes seen in this frame, if any. */
  detect(frame: HTMLCanvasElement): Promise<string[]>
  readonly engine: 'native' | 'zxing'
}

const nativeFormats = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'itf', 'qr_code', 'data_matrix']

export async function createDetector(): Promise<Detector> {
  if (typeof BarcodeDetector !== 'undefined') {
    const supported = await BarcodeDetector.getSupportedFormats().catch(() => [] as string[])
    const formats = nativeFormats.filter((f) => supported.includes(f))
    if (formats.length) {
      const detector = new BarcodeDetector({ formats })
      return {
        engine: 'native',
        detect: async (frame) => (await detector.detect(frame)).map((b) => b.rawValue),
      }
    }
  }
  const [{ readBarcodes, prepareZXingModule }, { default: wasm }] = await Promise.all([
    import('zxing-wasm/reader'),
    import('zxing-wasm/reader/zxing_reader.wasm?url'),
  ])
  prepareZXingModule({
    overrides: {
      locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasm : prefix + path),
    },
  })
  return {
    engine: 'zxing',
    detect: async (frame) => {
      const context = frame.getContext('2d', { willReadFrequently: true })
      if (!context) return []
      const image = context.getImageData(0, 0, frame.width, frame.height)
      const results = await readBarcodes(image, {
        formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE', 'Code128', 'ITF', 'QRCode', 'DataMatrix'],
        tryHarder: true,
        maxNumberOfSymbols: 1,
      })
      return results.filter((r) => r.isValid).map((r) => r.text)
    },
  }
}
