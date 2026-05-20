// プロトタイプ styles.css は 1280×780 のウィンドウを前提に全 px 値を固定して
// いる(README L74)。本番では OS ウィンドウが任意サイズになるため、UI 全体を
// ビューポート比でスケールして「大画面ではフォント/盤/パネルが大きく、小画面
// では縮む」レスポンシブ挙動にする。board cell の zoom(+/-/=、03 §6)は
// セル単位の overview 機能で別軸。
//
// `zoom` を採用した理由(他案を捨てた):
// - transform: scale() はレイアウトに反映されず親に元寸残り overflow が起きる
// - rem 化は styles.css 全 px 値の書換が必要で逐語移植性(NFR-2)を損なう
// - CSS zoom は Safari/WebKit/Chromium で安定動作、Tauri(WebKit)で動く

const REF_W = 1280
const REF_H = 780
const SCALE_MIN = 0.75
const SCALE_MAX = 1.5

function compute(): number {
  const w = window.innerWidth
  const h = window.innerHeight
  const fit = Math.min(w / REF_W, h / REF_H)
  return Math.max(SCALE_MIN, Math.min(SCALE_MAX, fit))
}

export function installUiScale(): void {
  const apply = () => {
    document.documentElement.style.setProperty('--ui-scale', String(compute()))
  }
  apply()
  window.addEventListener('resize', apply)
}
