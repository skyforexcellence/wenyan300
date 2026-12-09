import gm from './gm.json'
import tj from './tj.json'
import hf from './hf.json'
import sc from './sc.json'

export type WordEntry = {
  id: string
  term: string
  meaning: string
  modern: string
  example: string
  source: string
  category: string
  categoryId: string
}
type SourceCategory = { category: string; entries: Omit<WordEntry, 'category' | 'categoryId'>[] }
const GROUPS: Array<{ id: string; data: SourceCategory }> = [
  { id: 'gm', data: gm as SourceCategory },
  { id: 'tj', data: tj as SourceCategory },
  { id: 'hf', data: hf as SourceCategory },
  { id: 'sc', data: sc as SourceCategory },
]
export const WORDS: WordEntry[] = GROUPS.flatMap(({ id, data }) => data.entries.map(entry => ({ ...entry, category: data.category, categoryId: id })))
export const CATEGORY_NAMES = GROUPS.map(({ id, data }) => ({ id, name: data.category, count: data.entries.length }))
export const BANK_TOTAL = WORDS.length

export const CHAPTERS = GROUPS.flatMap(({ id, data }) => {
  const chunks: Array<typeof data.entries> = []
  for (let i = 0; i < data.entries.length; i += 25) chunks.push(data.entries.slice(i, i + 25))
  return chunks.map((entries, index) => ({
    id: `${id}-${index + 1}`,
    categoryId: id,
    category: data.category,
    title: `${data.category}・第${index + 1}冊`,
    start: index * 25 + 1,
    items: entries.map(item => `${id}${item.id}`),
  }))
})
