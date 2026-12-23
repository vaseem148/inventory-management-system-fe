import { describe, expect, it } from 'vitest'
import { serialsIn, serialsThere } from './serials'

describe('serial numbers', () => {
  it('reads what was typed or scanned, however it is separated', () => {
    expect(serialsIn(' RCK1  RCK2,RCK3\nRCK4,\n')).toEqual(['RCK1', 'RCK2', 'RCK3', 'RCK4'])
    expect(serialsIn('  ')).toEqual([])
  })

  it('adds the ones that were found to the ticked ones, each once', () => {
    expect(serialsThere(['RCK1', 'RCK2'], 'rck2 rck9')).toEqual(['RCK1', 'RCK2', 'RCK9'])
    expect(serialsThere(['RCK1'], '')).toEqual(['RCK1'])
  })
})
