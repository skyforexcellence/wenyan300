export type Resources = { wood: number; ink: number; fame: number }
export type StudySave = {
  version: 1
  mastered: string[]
  wrong: string[]
  resources: Resources
  repairs: number
}
export const STORAGE_KEY = 'wenyan300.study.v1'
export const REPAIR_PLAN: Array<{ name: string; wood: number; ink: number; fame: number }> = [
  { name: '山門', wood: 6, ink: 3, fame: 3 },
  { name: '講堂', wood: 10, ink: 5, fame: 5 },
  { name: '藏書閣', wood: 14, ink: 7, fame: 7 },
  { name: '迴廊', wood: 18, ink: 9, fame: 9 },
  { name: '庭院', wood: 22, ink: 11, fame: 11 },
]
export const freshSave = (): StudySave => ({ version: 1, mastered: [], wrong: [], resources: { wood: 0, ink: 0, fame: 0 }, repairs: 0 })

export function parseStudySave(raw: string | null): StudySave {
  const base = freshSave()
  if (!raw) return base
  try {
    const d = JSON.parse(raw) as Partial<StudySave>
    if (!d || d.version !== 1) return base
    const r = d.resources as Partial<Resources> | undefined
    return {
      version: 1,
      mastered: Array.isArray(d.mastered) ? [...new Set(d.mastered.filter(x => typeof x === 'string'))].slice(0, 300) : [],
      wrong: Array.isArray(d.wrong) ? [...new Set(d.wrong.filter(x => typeof x === 'string'))].slice(0, 300) : [],
      resources: {
        wood: nonnegative(r?.wood), ink: nonnegative(r?.ink), fame: nonnegative(r?.fame),
      },
      repairs: Math.min(REPAIR_PLAN.length, Math.max(0, Math.floor(Number(d.repairs) || 0))),
    }
  } catch {
    return base
  }
}
function nonnegative(v: unknown): number { return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0 }

export function answerWord(save: StudySave, wordId: string, correct: boolean): StudySave {
  const mastered = new Set(save.mastered)
  const wrong = new Set(save.wrong)
  const resources = { ...save.resources }
  if (correct) {
    mastered.add(wordId)
    wrong.delete(wordId)
    resources.wood += 2
    resources.ink += 1
    resources.fame += 1
  } else {
    wrong.add(wordId)
  }
  return { ...save, mastered: [...mastered].slice(0, 300), wrong: [...wrong].slice(0, 300), resources }
}

export function canRepair(save: StudySave): boolean {
  const plan = REPAIR_PLAN[save.repairs]
  return !!plan && save.resources.wood >= plan.wood && save.resources.ink >= plan.ink && save.resources.fame >= plan.fame
}
export function repairAcademy(save: StudySave): StudySave {
  const plan = REPAIR_PLAN[save.repairs]
  if (!plan || !canRepair(save)) return save
  return {
    ...save,
    repairs: save.repairs + 1,
    resources: { wood: save.resources.wood - plan.wood, ink: save.resources.ink - plan.ink, fame: save.resources.fame - plan.fame },
  }
}

export class StudyStore {
  data: StudySave
  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage) {
    let raw: string | null = null
    try { raw = storage?.getItem(STORAGE_KEY) ?? null } catch { /* private browsing */ }
    this.data = parseStudySave(raw)
  }
  set(data: StudySave): void {
    this.data = data
    try { this.storage?.setItem(STORAGE_KEY, JSON.stringify(data)) } catch { /* keep the session playable */ }
  }
}
