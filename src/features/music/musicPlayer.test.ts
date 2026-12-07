import { describe, expect, it } from 'vitest'
import { shuffledOrder, titleFromFile } from './musicPlayer'

describe('music', () => {
  it('turns file names into titles', () => {
    expect(titleFromFile('../../assets/music/late_night-study.mp3')).toBe('Late Night Study')
    expect(titleFromFile('Rainy Window.mp3')).toBe('Rainy Window')
    expect(titleFromFile('massobeats - honey jam.mp3')).toBe('Massobeats - Honey Jam')
  })

  it('shuffles every song exactly once', () => {
    const order = shuffledOrder(9, null)
    expect([...order].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
  })

  it('never repeats the song that just played', () => {
    for (let i = 0; i < 50; i++) expect(shuffledOrder(9, 4)[0]).not.toBe(4)
    // rng that would keep the order as-is puts 0 first; it must be swapped away.
    expect(shuffledOrder(3, 0, () => 0.999)[0]).not.toBe(0)
  })
})
