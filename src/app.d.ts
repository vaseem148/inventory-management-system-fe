// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
  namespace App {
    interface Error {
      message: string
      code?: string
    }
  }

  /** Chrome on Android and some desktops have it; elsewhere the scanner falls back to zxing-wasm. */
  interface DetectedBarcode {
    rawValue: string
    format: string
  }
  class BarcodeDetector {
    constructor(options?: { formats?: string[] })
    static getSupportedFormats(): Promise<string[]>
    detect(source: CanvasImageSource | ImageData | Blob): Promise<DetectedBarcode[]>
  }
}

export {}
