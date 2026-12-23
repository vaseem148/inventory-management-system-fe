import { describe, expect, it } from 'vitest'
import { createWedge } from './wedge'

function type(wedge: ReturnType<typeof createWedge>, text: string, start: number, gap: number) {
  let time = start
  for (const key of text) {
    wedge.key(key, time)
    time += gap
  }
  return { enter: () => wedge.key('Enter', time), time }
}

describe('keyboard wedge', () => {
  it('hears a scanner: fast keys ended by Enter', () => {
    const codes: string[] = []
    const wedge = createWedge((code) => codes.push(code))
    expect(type(wedge, '2901003000746', 1000, 8).enter()).toBe(true)
    expect(codes).toEqual(['2901003000746'])
  })

  it('ignores a person typing the same digits', () => {
    const codes: string[] = []
    const wedge = createWedge((code) => codes.push(code))
    expect(type(wedge, '2901003000746', 1000, 180).enter()).toBe(false)
    expect(codes).toEqual([])
  })

  it('ignores short bursts such as a quantity', () => {
    const codes: string[] = []
    const wedge = createWedge((code) => codes.push(code))
    expect(type(wedge, '24', 1000, 5).enter()).toBe(false)
    expect(codes).toEqual([])
  })

  it('starts afresh after a pause, so earlier typing does not stick to a scan', () => {
    const codes: string[] = []
    const wedge = createWedge((code) => codes.push(code))
    type(wedge, 'abc', 0, 200)
    type(wedge, 'JAFZ-A01-09-2', 5000, 6).enter()
    expect(codes).toEqual(['JAFZ-A01-09-2'])
  })

  it('skips keys that are not characters', () => {
    const codes: string[] = []
    const wedge = createWedge((code) => codes.push(code))
    wedge.key('Shift', 0)
    const { enter } = type(wedge, 'SGC261219-01', 2, 4)
    enter()
    expect(codes).toEqual(['SGC261219-01'])
  })
})
