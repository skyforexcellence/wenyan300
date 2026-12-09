import { describe, expect, it } from 'vitest'
import { BANK_TOTAL, CHAPTERS, WORDS } from '../src/data/wordbank'

describe('文言三百關卡題庫', () => {
  it('有 300 個唯一字詞，分為 12 關，每關 25 題', () => {
    expect(BANK_TOTAL).toBe(300)
    expect(new Set(WORDS.map(w => w.id)).size).toBe(300)
    expect(CHAPTERS).toHaveLength(12)
    expect(CHAPTERS.every(c => c.items.length === 25)).toBe(true)
  })
  it('每個關卡的題目 ID 都可以找到對應詞條', () => {
    const ids = new Set(WORDS.map(w => w.id))
    for (const chapter of CHAPTERS) {
      expect(chapter.items.every(id => ids.has(id)), chapter.title).toBe(true)
    }
  })
})
