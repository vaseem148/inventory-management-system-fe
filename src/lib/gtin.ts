/**
 * GS1 numbers: the check digit, and turning what a scanner sends into the code the API looks up.
 * Najma's own items use restricted-circulation numbers that start with 2 (valid inside the company only).
 */

/** The GS1 check digit for the digits before it: weights 3 and 1, from the right, modulo 10. */
export function checkDigit(body: string): number {
  let sum = 0
  for (let i = 0; i < body.length; i++) {
    const digit = body.charCodeAt(body.length - 1 - i) - 48
    if (digit < 0 || digit > 9) return -1
    sum += digit * (i % 2 === 0 ? 3 : 1)
  }
  return (10 - (sum % 10)) % 10
}

/** GTIN-8, -12, -13 or -14 with a correct check digit. */
export function isGtin(code: string): boolean {
  if (!/^(\d{8}|\d{12,14})$/.test(code)) return false
  return checkDigit(code.slice(0, -1)) === code.charCodeAt(code.length - 1) - 48
}

/** Restricted circulation (GS1 prefixes 20–29): numbers a company gives its own items. */
export function isRestricted(code: string): boolean {
  return code.length === 13 && code.startsWith('2')
}

/**
 * Cleans what a camera or a keyboard-wedge scanner read: whitespace, an AIM symbology identifier such as ]E0
 * or ]C1, and a GS1 element string that starts with (01) and a GTIN-14. UPC-A becomes its GTIN-13.
 */
export function normalizeScan(raw: string): string {
  // GS1 scanners put the group separator (0x1D) between the fields of an element string.
  // eslint-disable-next-line no-control-regex
  let code = raw.replace(/[\s\u001d]+/g, ' ').trim()
  code = code.replace(/^\][A-Za-z]\d/, '')
  const element = /^\(?01\)?(\d{14})/.exec(code)
  if (element && code.length > 14) {
    const gtin = element[1]!
    return gtin.startsWith('0') && isGtin(gtin) ? gtin.slice(1) : gtin
  }
  if (/^\d{12}$/.test(code) && isGtin(code)) return '0' + code
  return code
}
