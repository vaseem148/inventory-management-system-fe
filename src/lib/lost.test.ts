import { describe, expect, it } from 'vitest'
import { LostAnswers } from './lost'

describe('lost answers', () => {
  it('sends the same change with the same key until the API answers', () => {
    const lost = new LostAnswers()
    expect(lost.keyFor('POST /a {}', 'one')).toBe('one')
    lost.lost('POST /a {}', 'one')
    expect(lost.keyFor('POST /a {}', 'two')).toBe('one')
    lost.answered('POST /a {}')
    expect(lost.keyFor('POST /a {}', 'three')).toBe('three')
  })

  it('does not mix up changes that differ', () => {
    const lost = new LostAnswers()
    lost.lost('POST /a {"qty":1}', 'one')
    expect(lost.keyFor('POST /a {"qty":2}', 'two')).toBe('two')
  })

  it('forgets a key after a while', () => {
    let now = 0
    const lost = new LostAnswers(() => now, 1000)
    lost.lost('POST /a', 'one')
    now = 1001
    expect(lost.keyFor('POST /a', 'two')).toBe('two')
  })
})
