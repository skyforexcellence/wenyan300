import './styles/main.css'
import { AcademyScene } from './game/academy'
import { StudyApp } from './ui/study'

document.documentElement.lang = 'zh-Hant'
document.title = '文言三百・書院修復記'

const root = document.querySelector<HTMLElement>('#ui')
if (!root) throw new Error('找不到書院介面容器。')
const app = new StudyApp(root)
const canvas = root.querySelector<HTMLCanvasElement>('#academy')
if (!canvas) throw new Error('找不到書院場景畫布。')
const scene = new AcademyScene(canvas)
window.addEventListener('academy:repair', event => scene.setRepair(Number((event as CustomEvent).detail)))
window.addEventListener('academy:model-retry', () => window.location.reload())
window.addEventListener('pagehide', () => scene.dispose(), { once: true })
;(window as unknown as { __study: unknown }).__study = { app, scene }
