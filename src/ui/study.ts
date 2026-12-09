import { BANK_TOTAL, CATEGORY_NAMES, CHAPTERS, WORDS, type WordEntry } from '../data/wordbank'
import { answerWord, canRepair, REPAIR_PLAN, repairAcademy, StudyStore } from '../game/study-save'

type Choice = { text: string; correct: boolean }
type QuizState = { title: string; items: WordEntry[]; index: number; choices: Choice[]; answered: boolean; isCorrect: boolean }
type TabName = 'lessons' | 'repairs' | 'wrong'

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
const shuffle = <T,>(list: T[]): T[] => {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]] }
  return out
}

export class StudyApp {
  private store = new StudyStore()
  private tab: TabName = 'lessons'
  private query = ''
  private quiz: QuizState | null = null
  private modal: HTMLElement
  private root: HTMLElement

  constructor(root: HTMLElement) {
    this.root = root
    this.root.innerHTML = this.shell()
    this.modal = this.root.querySelector<HTMLElement>('#modal-layer')!
    this.root.addEventListener('click', e => this.onClick(e))
    this.root.addEventListener('input', e => this.onInput(e))
    window.addEventListener('academy:model-ready', () => this.root.querySelector('.academy-loader')?.classList.add('is-hidden'))
    window.addEventListener('academy:model-progress', e => { const bar=this.root.querySelector<HTMLElement>('.academy-progress i'); if(bar) bar.style.width=`${Math.max(10,Math.round(Number((e as CustomEvent).detail)*100))}%` })
    window.addEventListener('academy:model-error', () => this.root.querySelector('.academy-loader')?.classList.add('is-error'))
    this.root.addEventListener('click', e => { if ((e.target as HTMLElement).closest('[data-action=retry-model]')) window.dispatchEvent(new Event('academy:model-retry')) })
    this.root.addEventListener('keydown', e => {
      if ((e as KeyboardEvent).key === 'Escape' && this.modal.classList.contains('is-open')) this.closeModal()
    })
    this.renderContent()
    this.renderStats()
    window.dispatchEvent(new CustomEvent('academy:repair', { detail: this.store.data.repairs }))
  }

  private shell(): string {
    return `<div class="app-shell">
      <header class="topbar"><a class="brand" href="#top" aria-label="文言三百書院首頁"><span class="seal">文</span><span>卓星書院</span></a>
        <div class="resources" aria-label="書院資源"><span>木材 <b data-stat="wood">0</b></span><span>墨點 <b data-stat="ink">0</b></span><span>聲望 <b data-stat="fame">0</b></span></div>
        <span class="top-count"><b>${BANK_TOTAL}</b> 字詞</span>
      </header>
      <main id="top">
        <section class="hero">
          <div class="hero-copy"><p class="eyebrow">中文・文言文研習</p><h1>文言三百<br><em>書院修復記</em></h1>
            <p class="hero-text">研讀常見文言字詞，答題累積資源，逐步修復書院。答錯的題目會收入重溫冊，隨時再練。</p>
            <div class="hero-actions"><button class="button button-primary" data-action="start-all">開始研讀 <span>→</span></button><button class="button button-quiet" data-action="tab-wrong">重溫錯題 <span data-wrong-count>0</span></button></div>
            <div class="progress-line"><div class="progress-label"><span>字詞研讀進度</span><b data-progress-label>0 / ${BANK_TOTAL}</b></div><div class="progress-track"><i data-progress-bar></i></div></div>
          </div>
          <div class="scene-wrap"><canvas id="academy" aria-label="3D 書院修復場景"></canvas><div class="academy-loader"><span class="loader-seal">文</span><strong>文言三百・書院修復記</strong><div class="academy-progress"><i></i></div><small>書院場景載入中</small><button class="loader-retry" data-action="retry-model">重新載入場景</button></div><span class="scene-note">書院修復 <b data-repairs>0 / 5</b></span><div class="scene-caption"><span>山門未啟</span><small data-scene-caption>研讀字詞，逐步修復書院</small></div></div>
        </section>
        <nav class="tabs" aria-label="學習內容"><button class="tab" data-action="tab-lessons">篇章研讀</button><button class="tab" data-action="tab-repairs">修復書院</button><button class="tab" data-action="tab-wrong">錯題重溫 <span data-wrong-tab>0</span></button></nav>
        <section id="view" class="content-grid" aria-live="polite"></section>
      </main>
      <footer class="site-footer">文言文學習練習・進度只儲存於此裝置的瀏覽器。解釋以課堂教材與老師講解為準。</footer>
    </div><div id="modal-layer" class="modal-layer" aria-live="polite"></div>`
  }

  private renderStats(): void {
    const s = this.store.data
    for (const key of ['wood', 'ink', 'fame'] as const) this.root.querySelector<HTMLElement>(`[data-stat="${key}"]`)!.textContent = String(s.resources[key])
    this.root.querySelector<HTMLElement>('[data-progress-label]')!.textContent = `${s.mastered.length} / ${BANK_TOTAL}`
    this.root.querySelector<HTMLElement>('[data-progress-bar]')!.style.width = `${BANK_TOTAL ? Math.min(100, s.mastered.length / BANK_TOTAL * 100) : 0}%`
    this.root.querySelector<HTMLElement>('[data-repairs]')!.textContent = `${s.repairs} / ${REPAIR_PLAN.length}`
    const wrong = this.root.querySelector<HTMLElement>('[data-wrong-count]')!
    wrong.textContent = String(s.wrong.length)
    this.root.querySelector<HTMLElement>('[data-wrong-tab]')!.textContent = String(s.wrong.length)
    this.root.querySelector<HTMLElement>('[data-scene-caption]')!.textContent = s.repairs >= 5 ? '書院已復修完成，請繼續研讀' : s.repairs ? `已修復 ${REPAIR_PLAN[s.repairs - 1].name}，繼續累積資源` : '研讀字詞，逐步修復書院'
    window.dispatchEvent(new CustomEvent('academy:repair', { detail: s.repairs }))
  }

  private renderContent(): void {
    const view = this.root.querySelector<HTMLElement>('#view')!
    this.root.querySelectorAll('.tab').forEach(el => el.classList.toggle('active', (el as HTMLElement).dataset.action === `tab-${this.tab}`))
    if (this.tab === 'repairs') { view.innerHTML = this.repairsView(); return }
    if (this.tab === 'wrong') { view.innerHTML = this.wrongView(); return }
    view.innerHTML = this.lessonsView()
  }

  private heading(kicker: string, title: string, right = ''): string {
    return `<div class="section-heading"><div><p class="eyebrow">${esc(kicker)}</p><h2>${esc(title)}</h2></div>${right}</div>`
  }
  private lessonsView(): string {
    const q = this.query.trim().toLowerCase()
    if (q) {
      const found = WORDS.filter(w => `${w.term} ${w.meaning} ${w.modern} ${w.category}`.toLowerCase().includes(q)).slice(0, 60)
      return `${this.heading('字詞索引', `搜尋「${this.query}」`, `<button class="text-button" data-action="clear-search">清除搜尋</button>`)}<div class="word-grid">${found.map((w, i) => this.wordCard(w, i)).join('') || '<p class="empty-state">沒有找到符合的字詞。</p>'}</div>`
    }
    const categoryCards = CATEGORY_NAMES.map(c => {
      const done = WORDS.filter(w => w.categoryId === c.id && this.store.data.mastered.includes(w.id)).length
      return `<button class="category-card cat-${c.id}" data-action="filter-category" data-category="${c.id}"><span class="cat-dot"></span><b>${esc(c.name)}</b><small>${c.count} 個字詞・已研讀 ${done}</small><span class="category-arrow">→</span></button>`
    }).join('')
    const chapterCards = CHAPTERS.map((c, i) => {
      const complete = c.items.filter(id => this.store.data.mastered.includes(id)).length
      const label = String(i + 1).padStart(2, '0')
      return `<button class="lesson-card" data-action="start-chapter" data-chapter="${i}"><span class="code">第 ${label} 冊</span><span class="lesson-count">${complete}/${c.items.length}</span><h3>${esc(c.title)}</h3><p>${esc(c.category)}・${c.items.length} 個字詞</p><span class="card-open">開始研讀 →</span></button>`
    }).join('')
    return `${this.heading('TWELVE STUDY BOOKS', '選一冊開始研讀', '<span class="small-note">12 個關卡・每關 25 題</span>')}<div class="lesson-grid">${chapterCards}</div><div class="word-index">${this.heading('字詞索引', '文言字詞研讀', `<label class="search"><span aria-hidden="true">⌕</span><input type="search" data-search placeholder="搜尋 300 個字詞" value="${esc(this.query)}" aria-label="搜尋字詞"></label>`)}<div class="category-grid">${categoryCards}</div>${this.heading('快速查字', '詞條一覽')}<div class="word-chips">${WORDS.slice(0, 40).map(w => `<button data-action="show-word" data-word="${esc(w.id)}">${esc(w.term)}</button>`).join('')}<span>共 ${BANK_TOTAL} 筆，使用上方搜尋更多字詞</span></div></div>`
  }
  private wordCard(w: WordEntry, i: number): string {
    return `<button class="word-card" data-action="show-word" data-word="${esc(w.id)}"><span class="code">${esc(w.category)}</span><span class="word-number">${String(i + 1).padStart(2, '0')}</span><h3>${esc(w.term)}</h3><p>${esc(w.meaning)}</p><small>${esc(w.modern)}</small></button>`
  }
  private repairsView(): string {
    const s = this.store.data
    const cards = REPAIR_PLAN.map((p, i) => {
      const done = i < s.repairs
      const current = i === s.repairs
      return `<article class="repair-card ${done ? 'done' : current ? 'current' : 'locked'}"><span class="repair-index">${done ? '已修復' : `修復階段 ${i + 1}`}</span><h3>${esc(p.name)}</h3><p>${this.repairDescription(i)}</p><div class="cost-row"><span class="${s.resources.wood >= p.wood ? 'ready' : ''}">木材 ${p.wood}</span><span class="${s.resources.ink >= p.ink ? 'ready' : ''}">墨點 ${p.ink}</span><span class="${s.resources.fame >= p.fame ? 'ready' : ''}">聲望 ${p.fame}</span></div>${done ? '<span class="done-label">修復完成</span>' : current ? `<button class="button ${canRepair(s) ? 'button-primary' : 'button-disabled'}" data-action="repair" ${canRepair(s) ? '' : 'disabled'}>投入資源修復</button>` : '<span class="locked-label">完成前一階段後開放</span>'}</article>`
    }).join('')
    return `${this.heading('RESTORE THE ACADEMY', '逐步修復書院', '<span class="small-note">答對題目可獲得木材、墨點與聲望</span>')}<div class="repair-grid">${cards}</div><p class="helper-note">每答對一題，獲得木材 2、墨點 1、聲望 1。累積足夠資源後，在此投入修復。</p>`
  }
  private repairDescription(i: number): string {
    return ['修補書院入口，重新打開研讀之門。', '整修講堂，供學子研讀古籍。', '重建藏書閣，整理典籍篇章。', '修復迴廊，連通書院各處。', '整理庭院，完成書院復修。'][i]
  }
  private wrongView(): string {
    const wrong = this.store.data.wrong.map(id => WORDS.find(w => w.id === id)).filter((w): w is WordEntry => !!w)
    if (!wrong.length) return `${this.heading('REVIEW BOOK', '錯題重溫', '<span class="small-note">答錯的題目會自動收錄</span>')}<div class="empty-panel"><span class="empty-icon">卷</span><h3>重溫冊目前是空的</h3><p>開始研讀後，答錯的字詞會出現在這裡。</p><button class="button button-primary" data-action="tab-lessons">前往篇章研讀</button></div>`
    return `${this.heading('REVIEW BOOK', '錯題重溫', `<button class="button button-primary" data-action="start-wrong">開始重練 ${wrong.length} 題</button>`)}<div class="word-grid">${wrong.map((w, i) => this.wordCard(w, i)).join('')}</div>`
  }

  private onClick(e: MouseEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-action]')
    if (!el || el.hasAttribute('disabled')) return
    const action = el.dataset.action
    if (action === 'tab-lessons' || action === 'tab-repairs' || action === 'tab-wrong') { this.tab = action.slice(4) as TabName; this.renderContent(); return }
    if (action === 'start-all') { this.beginQuiz(WORDS, '自由研讀'); return }
    if (action === 'start-chapter') {
      const chapter = CHAPTERS[Number(el.dataset.chapter)]
      if (chapter) this.beginQuiz(chapter.items.map(id => WORDS.find(w => w.id === id)).filter((w): w is WordEntry => !!w), `第 ${String(Number(el.dataset.chapter) + 1).padStart(2, '0')} 關・${chapter.title}`, 25)
      return
    }
    if (action === 'start-wrong') {
      const items = this.store.data.wrong.map(id => WORDS.find(w => w.id === id)).filter((w): w is WordEntry => !!w)
      this.beginQuiz(items, '錯題重練'); return
    }
    if (action === 'show-word') {
      const word = WORDS.find(w => w.id === el.dataset.word)
      if (word) this.showWord(word)
      return
    }
    if (action === 'answer') { this.choose(Number(el.dataset.choice)); return }
    if (action === 'next') { this.nextQuestion(); return }
    if (action === 'close-modal') { this.closeModal(); return }
    if (action === 'quiz-word') {
      const word = WORDS.find(w => w.id === el.dataset.word)
      if (word) this.beginQuiz([word], `${word.term}・單字練習`)
      return
    }
    if (action === 'repair') {
      const next = repairAcademy(this.store.data)
      if (next !== this.store.data) { this.store.set(next); this.renderStats(); this.renderContent() }
      return
    }
    if (action === 'filter-category') {
      const id = el.dataset.category ?? ''
      this.query = CATEGORY_NAMES.find(c => c.id === id)?.name ?? ''
      this.renderContent()
      this.root.querySelector<HTMLInputElement>('[data-search]')?.focus()
      return
    }
    if (action === 'clear-search') { this.query = ''; this.renderContent(); return }
  }
  private onInput(e: Event): void {
    const el = e.target as HTMLInputElement
    if (!el.matches('[data-search]')) return
    this.query = el.value
    const pos = el.selectionStart
    this.renderContent()
    const next = this.root.querySelector<HTMLInputElement>('[data-search]')
    if (next) { next.focus(); next.setSelectionRange(pos, pos) }
  }

  private beginQuiz(source: WordEntry[], title: string, limit = 10): void {
    if (!source.length) return
    this.quiz = { title, items: shuffle(source).slice(0, Math.min(limit, source.length)), index: 0, choices: [], answered: false, isCorrect: false }
    this.prepareChoices()
    this.renderQuiz()
    this.modal.classList.add('is-open')
  }
  private prepareChoices(): void {
    if (!this.quiz) return
    const item = this.quiz.items[this.quiz.index]
    const distractors = shuffle(WORDS.filter(w => w.id !== item.id && w.meaning !== item.meaning)).slice(0, 3).map(w => ({ text: w.meaning, correct: false }))
    this.quiz.choices = shuffle([{ text: item.meaning, correct: true }, ...distractors])
    this.quiz.answered = false
  }
  private renderQuiz(): void {
    if (!this.quiz) return
    const q = this.quiz
    const item = q.items[q.index]
    const answered = q.answered
    const choiceHtml = q.choices.map((c, i) => `<button class="answer-option ${answered && c.correct ? 'is-correct' : ''} ${answered && !c.correct && q.isCorrect === false && this.selectedChoice === i ? 'is-wrong' : ''}" data-action="answer" data-choice="${i}" ${answered ? 'disabled' : ''}><span class="option-letter">${String.fromCharCode(65 + i)}</span><span>${esc(c.text)}</span></button>`).join('')
    const feedback = answered ? `<div class="answer-feedback ${q.isCorrect ? 'feedback-good' : 'feedback-wrong'}"><b>${q.isCorrect ? '答對了，資源已入帳。' : '再記一遍。正確解釋已標示。'}</b><p>${esc(item.modern)}</p><small>出處：${esc(item.source)}</small></div><button class="button button-primary" data-action="next">${q.index + 1 >= q.items.length ? '完成本次研讀' : '下一題 →'}</button>` : ''
    this.modal.innerHTML = `<div class="modal-backdrop" data-action="close-modal"><section class="quiz-panel" role="dialog" aria-modal="true" aria-labelledby="quiz-title"><button class="modal-close" data-action="close-modal" aria-label="關閉">×</button><p class="eyebrow">${esc(q.title)}・第 ${q.index + 1} / ${q.items.length} 題</p><h2 id="quiz-title">字詞研讀</h2><div class="quote-card"><span class="quote-label">${esc(item.category)}・${esc(item.term)}</span><blockquote>「${esc(item.example)}」</blockquote><small>${esc(item.source)}</small></div><p class="question">「${esc(item.term)}」在這句中的意思是？</p><div class="answer-list">${choiceHtml}</div>${feedback}</section></div>`
    this.modal.classList.add('is-open')
  }
  private selectedChoice = -1
  private choose(index: number): void {
    if (!this.quiz || this.quiz.answered) return
    const q = this.quiz
    const item = q.items[q.index]
    this.selectedChoice = index
    q.isCorrect = q.choices[index]?.correct === true
    q.answered = true
    this.store.set(answerWord(this.store.data, item.id, q.isCorrect))
    this.renderStats()
    this.renderQuiz()
  }
  private nextQuestion(): void {
    if (!this.quiz) return
    this.quiz.index += 1
    this.selectedChoice = -1
    if (this.quiz.index >= this.quiz.items.length) {
      const q = this.quiz
      this.modal.innerHTML = `<div class="modal-backdrop"><section class="quiz-panel completion" role="dialog" aria-modal="true"><p class="eyebrow">${esc(q.title)}</p><h2>本次研讀完成</h2><p>這次完成 ${q.items.length} 題。答對的字詞已計入研讀進度；錯題已存入重溫冊。</p><div class="completion-stats"><span>累積研讀 <b>${this.store.data.mastered.length} / ${BANK_TOTAL}</b></span><span>錯題重溫 <b>${this.store.data.wrong.length}</b></span></div><button class="button button-primary" data-action="close-modal">返回書院</button></section></div>`
      this.quiz = null
      return
    }
    this.prepareChoices()
    this.renderQuiz()
  }
  private showWord(word: WordEntry): void {
    this.modal.innerHTML = `<div class="modal-backdrop" data-action="close-modal"><section class="quiz-panel word-detail" role="dialog" aria-modal="true"><button class="modal-close" data-action="close-modal" aria-label="關閉">×</button><p class="eyebrow">${esc(word.category)}・${esc(word.source)}</p><h2>${esc(word.term)}</h2><div class="quote-card"><blockquote>「${esc(word.example)}」</blockquote><small>${esc(word.source)}</small></div><p><b>文言義：</b>${esc(word.meaning)}</p><p><b>今義／辨析：</b>${esc(word.modern)}</p><button class="button button-primary" data-action="quiz-word" data-word="${esc(word.id)}">測驗此字 →</button></section></div>`
    this.modal.classList.add('is-open')
  }
  private closeModal(): void { this.modal.classList.remove('is-open'); this.modal.innerHTML = ''; this.quiz = null; this.selectedChoice = -1; this.renderContent(); this.renderStats() }
}
