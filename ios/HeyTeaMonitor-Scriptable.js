// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-gray; icon-glyph: mug-hot;

/*
 * HeyTeaMonitor for iPhone (Scriptable Standalone Edition)
 * --------------------------------------------------------
 * 导入 iOS 免费应用「Scriptable」即可独立运行，无需电脑。
 * 支持：特定门店状态关注（1s-3600s可调）、地区门店在售查询、门店实时菜单与本地提醒。
 */

const INLINE_HTML = "<!DOCTYPE html>\n<html lang=\"zh-CN\">\n<head>\n  <meta charset=\"UTF-8\" />\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover\" />\n  <meta name=\"apple-mobile-web-app-capable\" content=\"yes\" />\n  <meta name=\"mobile-web-app-capable\" content=\"yes\" />\n  <meta name=\"apple-mobile-web-app-status-bar-style\" content=\"default\" />\n  <meta name=\"apple-mobile-web-app-title\" content=\"喜茶监控\" />\n  <meta name=\"theme-color\" content=\"#ffffff\" />\n      <title>喜茶库存监控</title>\n  <script>try{if(localStorage.getItem(\"heytea_theme\")===\"dark\"){document.documentElement.setAttribute(\"data-theme\",\"dark\");var m=document.querySelector('meta[name=\"theme-color\"]');if(m)m.setAttribute(\"content\",\"#1b1a18\");}}catch(e){}</script>\n  <meta name=\"color-scheme\" content=\"light dark\" />\n  <script>\n    window.__IOS_SCRIPTABLE__ = true;\n    window.__bridgeOutbox = [];\n    window.addEventListener('error', function(e) {\n      var d = document.createElement('div');\n      d.style.cssText = 'position:fixed;left:8px;right:8px;top:60px;z-index:9999;background:#faf2e3;color:#82530d;border:1px solid #ead6b0;padding:8px 10px;border-radius:8px;font-size:12px;';\n      d.textContent = '页面脚本错误: ' + (e.message || e);\n      if (document.body) document.body.appendChild(d);\n    });\n  </script>\n  <style>\n:root {\n  color-scheme: light;\n  --bg: #f6f5f2;\n  --surface: #ffffff;\n  --surface-subtle: #faf9f6;\n  --row-divider: #f0eee9;\n  --border: #e6e3dc;\n  --border-strong: #d3cec4;\n  --ink: #1a1918;\n  --ink-secondary: #5c5851;\n  --ink-muted: #8a847a;\n  --accent: #1a1918;\n  --accent-ink: #ffffff;\n  --ok-bg: #ebf4ee;\n  --ok-surface: #f4faf6;\n  --ok-border: #cde2d4;\n  --ok-card-border: #b5d2bf;\n  --ok-ink: #1e5b38;\n  --ok-dot: #2f7d52;\n  --sold-bg: #f1efe9;\n  --sold-border: #e0ddd5;\n  --sold-ink: #6a655d;\n  --warn-bg: #faf2e3;\n  --warn-border: #ead6b0;\n  --warn-ink: #82530d;\n  --danger-ink: #a1342c;\n  --toast-bg: rgba(26, 25, 24, 0.92);\n  --toast-ink: #ffffff;\n}\n\nhtml[data-theme=\"dark\"] {\n  color-scheme: dark;\n  --bg: #121211;\n  --surface: #1b1a18;\n  --surface-subtle: #22211e;\n  --row-divider: #292723;\n  --border: #2e2c28;\n  --border-strong: #413e38;\n  --ink: #eceae4;\n  --ink-secondary: #aba69d;\n  --ink-muted: #7b766e;\n  --accent: #eceae4;\n  --accent-ink: #141312;\n  --ok-bg: #192b21;\n  --ok-surface: #16231c;\n  --ok-border: #284736;\n  --ok-card-border: #2f5440;\n  --ok-ink: #7ec49b;\n  --ok-dot: #58b07f;\n  --sold-bg: #262522;\n  --sold-border: #36342f;\n  --sold-ink: #9c968c;\n  --warn-bg: #2d2416;\n  --warn-border: #4a3b20;\n  --warn-ink: #d9a75a;\n  --danger-ink: #d97a73;\n  --toast-bg: rgba(236, 234, 228, 0.94);\n  --toast-ink: #141312;\n}\n\n*,\n*::before,\n*::after {\n  box-sizing: border-box;\n  -webkit-tap-highlight-color: transparent;\n}\n\n[hidden] {\n  display: none !important;\n}\n\nhtml,\nbody {\n  margin: 0;\n  padding: 0;\n  background: var(--bg);\n  color: var(--ink);\n  font-family: -apple-system, BlinkMacSystemFont, \"PingFang SC\", \"Noto Sans CJK SC\", \"Microsoft YaHei UI\", sans-serif;\n  font-size: 14px;\n  line-height: 1.48;\n  overscroll-behavior-y: contain;\n}\n\nstrong,\n.mono-num {\n  font-variant-numeric: tabular-nums;\n}\n\n/* ==================== 顶部栏 ==================== */\n.m-header {\n  position: sticky;\n  top: 0;\n  z-index: 20;\n  height: calc(52px + env(safe-area-inset-top, 0px));\n  padding: env(safe-area-inset-top, 0px) 14px 0;\n  background: var(--surface);\n  border-bottom: 1px solid var(--border);\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n}\n\n.m-header-left {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  min-width: 0;\n}\n\n.m-brand-mark {\n  width: 26px;\n  height: 26px;\n  border-radius: 7px;\n  border: 1px solid var(--border);\n  background: var(--surface-subtle);\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  flex-shrink: 0;\n}\n\n.m-title {\n  font-size: 15.5px;\n  font-weight: 600;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.m-header-right {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  flex-shrink: 0;\n}\n\n.m-pill-btn {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  height: 28px;\n  padding: 0 9px;\n  border-radius: 99px;\n  border: 1px solid var(--border);\n  background: var(--surface-subtle);\n  color: var(--ink-secondary);\n  font: inherit;\n  font-size: 11.5px;\n  cursor: pointer;\n}\n\n.m-pill-btn.active {\n  background: var(--ok-bg);\n  border-color: var(--ok-border);\n  color: var(--ok-ink);\n}\n\n.pill-dot {\n  width: 6px;\n  height: 6px;\n  border-radius: 50%;\n  background: var(--ink-muted);\n}\n\n.m-pill-btn.active .pill-dot {\n  background: var(--ok-ink);\n}\n\n.m-icon-btn {\n  width: 28px;\n  height: 28px;\n  padding: 0;\n  border-radius: 7px;\n  border: 1px solid var(--border);\n  background: var(--surface-subtle);\n  color: var(--ink-secondary);\n  cursor: pointer;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  flex-shrink: 0;\n}\n\n.m-icon-btn .icon-sun {\n  display: none;\n}\n\nhtml[data-theme=\"dark\"] .m-icon-btn .icon-moon {\n  display: none;\n}\n\nhtml[data-theme=\"dark\"] .m-icon-btn .icon-sun {\n  display: block;\n}\n\n/* ==================== 主区域 ==================== */\n.m-main {\n  max-width: 640px;\n  margin: 0 auto;\n  padding: 12px 12px calc(78px + env(safe-area-inset-bottom, 0px));\n}\n\n.m-view {\n  display: none;\n}\n\n.m-view.active {\n  display: block;\n}\n\n.m-summary-strip {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  font-size: 12.5px;\n  color: var(--ink-muted);\n  padding: 2px 2px 10px;\n}\n\n.m-service-tag {\n  font-size: 11.5px;\n  color: var(--ok-ink);\n  background: var(--ok-bg);\n  border: 1px solid var(--ok-border);\n  padding: 1px 8px;\n  border-radius: 99px;\n}\n\n.m-card-stack {\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n}\n\n.m-card {\n  background: var(--surface);\n  border: 1px solid var(--border);\n  border-radius: 11px;\n  padding: 14px;\n}\n\n.m-card.has-available {\n  border-color: var(--ok-card-border);\n}\n\n/* ==================== 按钮与输入框 ==================== */\n.m-input {\n  width: 100%;\n  height: 38px;\n  padding: 0 10px;\n  font: inherit;\n  font-size: 13.5px;\n  color: var(--ink);\n  background: var(--surface);\n  border: 1px solid var(--border);\n  border-radius: 8px;\n  outline: none;\n}\n\n.m-input:focus {\n  border-color: var(--ink);\n}\n\n.m-input-num {\n  width: 62px;\n  height: 34px;\n  text-align: center;\n  padding: 0 6px;\n}\n\n.btn-primary,\n.btn-secondary,\n.btn-ghost {\n  font: inherit;\n  font-size: 13.5px;\n  font-weight: 500;\n  height: 38px;\n  padding: 0 14px;\n  border-radius: 8px;\n  cursor: pointer;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 5px;\n  white-space: nowrap;\n}\n\n.btn-primary {\n  background: var(--accent);\n  color: var(--accent-ink);\n  border: 1px solid var(--accent);\n}\n\n.btn-primary:disabled {\n  opacity: 0.45;\n}\n\n.btn-secondary {\n  background: var(--surface);\n  color: var(--ink);\n  border: 1px solid var(--border-strong);\n}\n\n.btn-secondary:disabled {\n  opacity: 0.45;\n}\n\n.btn-ghost {\n  background: transparent;\n  color: var(--ink-secondary);\n  border: 1px solid transparent;\n}\n\n.btn-danger-text {\n  color: var(--danger-ink);\n}\n\n.btn-sm {\n  height: 32px;\n  padding: 0 11px;\n  font-size: 12.5px;\n}\n\n.btn-xs {\n  height: 28px;\n  padding: 0 9px;\n  font-size: 12px;\n  border-radius: 6px;\n}\n\n.btn-full {\n  width: 100%;\n}\n\n.btn-grow {\n  flex: 1;\n}\n\n.m-label {\n  display: block;\n  font-size: 12.5px;\n  font-weight: 600;\n  color: var(--ink);\n  margin-bottom: 6px;\n}\n\n.m-sub-label {\n  font-size: 12px;\n  color: var(--ink-secondary);\n  margin-bottom: 6px;\n}\n\n.m-label-row {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  margin-bottom: 6px;\n}\n\n.m-hint {\n  font-size: 12px;\n  color: var(--ink-muted);\n  margin-top: 6px;\n}\n\n.m-grid-2 {\n  display: grid;\n  grid-template-columns: 1fr 1fr;\n  gap: 8px;\n  margin-bottom: 10px;\n}\n\n.m-field {\n  margin-bottom: 10px;\n}\n\n.m-inline-pair {\n  display: grid;\n  grid-template-columns: 1fr 1fr;\n  gap: 6px;\n}\n\n.m-check-bar {\n  display: flex;\n  align-items: center;\n  gap: 16px;\n  margin-bottom: 12px;\n}\n\n.m-check {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  font-size: 13px;\n  color: var(--ink-secondary);\n}\n\n.m-check input {\n  width: 16px;\n  height: 16px;\n  accent-color: var(--ink);\n}\n\n/* ==================== 蹲守任务卡 ==================== */\n.task-head {\n  display: flex;\n  align-items: flex-start;\n  justify-content: space-between;\n  gap: 8px;\n}\n\n.task-title-row {\n  display: flex;\n  align-items: center;\n  gap: 7px;\n  min-width: 0;\n}\n\n.status-dot {\n  width: 8px;\n  height: 8px;\n  border-radius: 50%;\n  background: var(--border-strong);\n  flex-shrink: 0;\n}\n\n.status-dot.running {\n  background: var(--ok-dot);\n}\n\n.status-dot.backoff {\n  background: #b56c18;\n}\n\n.task-name {\n  font-size: 14.5px;\n  font-weight: 600;\n  word-break: break-all;\n}\n\n.task-meta {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 8px;\n  margin-top: 6px;\n  font-size: 12px;\n  color: var(--ink-muted);\n}\n\n.task-toolbar {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  flex-wrap: wrap;\n  margin-top: 10px;\n  padding-top: 10px;\n  border-top: 1px solid var(--border);\n}\n\n.inline-freq {\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  height: 30px;\n  padding: 0 7px;\n  border: 1px solid var(--border);\n  border-radius: 7px;\n  background: var(--surface-subtle);\n  font-size: 12px;\n  color: var(--ink-secondary);\n}\n\n.inline-freq input {\n  width: 44px;\n  border: none;\n  background: transparent;\n  font: inherit;\n  font-weight: 600;\n  color: var(--ink);\n  text-align: center;\n  outline: none;\n}\n\n.task-btn-group {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n}\n\n.task-backoff-note {\n  margin-top: 8px;\n  padding: 7px 10px;\n  border-radius: 7px;\n  background: var(--warn-bg);\n  border: 1px solid var(--warn-border);\n  color: var(--warn-ink);\n  font-size: 12px;\n}\n\n.task-shops {\n  margin-top: 10px;\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n}\n\n.shop-state-box {\n  padding: 9px 10px;\n  border-radius: 8px;\n  background: var(--surface-subtle);\n  border: 1px solid var(--border);\n}\n\n.shop-state-box.state-available {\n  background: var(--ok-surface);\n  border-color: var(--ok-border);\n}\n\n.shop-state-top {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n}\n\n.shop-state-name {\n  font-size: 13px;\n  font-weight: 500;\n}\n\n.shop-state-sub {\n  margin-top: 3px;\n  font-size: 11.5px;\n  color: var(--ink-muted);\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n}\n\n/* ==================== 徽章与商品胶囊 ==================== */\n.badge {\n  display: inline-flex;\n  align-items: center;\n  padding: 1px 8px;\n  font-size: 11.5px;\n  font-weight: 500;\n  border-radius: 99px;\n  border: 1px solid transparent;\n  white-space: nowrap;\n}\n\n.badge-available {\n  background: var(--ok-bg);\n  border-color: var(--ok-border);\n  color: var(--ok-ink);\n}\n\n.badge-sold {\n  background: var(--sold-bg);\n  border-color: var(--sold-border);\n  color: var(--sold-ink);\n}\n\n.badge-unlisted {\n  background: var(--surface);\n  border: 1px dashed var(--border-strong);\n  color: var(--ink-muted);\n}\n\n.badge-warn {\n  background: var(--warn-bg);\n  border-color: var(--warn-border);\n  color: var(--warn-ink);\n}\n\n.items-wrap {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 6px;\n  margin-top: 7px;\n}\n\n.item-pill {\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  padding: 3px 8px;\n  border-radius: 6px;\n  font-size: 12px;\n  border: 1px solid var(--border);\n  background: var(--surface);\n}\n\n.item-pill.ok {\n  background: var(--ok-bg);\n  border-color: var(--ok-border);\n  color: var(--ok-ink);\n}\n\n.item-pill.sold {\n  background: var(--sold-bg);\n  color: var(--sold-ink);\n}\n\n/* ==================== 全城扫货 ==================== */\n.m-chips-block {\n  margin: 8px 0;\n}\n\n.m-chips {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 6px;\n}\n\n.m-district-scroll {\n  flex-wrap: nowrap;\n  overflow-x: auto;\n  padding-bottom: 4px;\n  -webkit-overflow-scrolling: touch;\n}\n\n.m-district-scroll::-webkit-scrollbar {\n  display: none;\n}\n\n.chip {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  padding: 4px 9px;\n  font-size: 12px;\n  background: var(--surface-subtle);\n  border: 1px solid var(--border-strong);\n  border-radius: 7px;\n}\n\n.chip-remove {\n  border: none;\n  background: none;\n  color: var(--ink-muted);\n  font-size: 15px;\n  line-height: 1;\n  padding: 0 2px;\n}\n\n.district-chip {\n  flex-shrink: 0;\n  height: 30px;\n  padding: 0 11px;\n  border-radius: 99px;\n  border: 1px solid var(--border);\n  background: var(--surface-subtle);\n  color: var(--ink-secondary);\n  font: inherit;\n  font-size: 12.5px;\n}\n\n.district-chip.active {\n  background: var(--accent);\n  color: var(--accent-ink);\n  border-color: var(--accent);\n}\n\n.m-scan-actions {\n  display: flex;\n  gap: 8px;\n}\n\n.m-progress-card {\n  margin: 10px 0;\n  padding: 12px 14px;\n}\n\n.m-progress-msg {\n  font-size: 13px;\n  margin-bottom: 8px;\n}\n\n.m-progress-track {\n  height: 4px;\n  border-radius: 99px;\n  background: var(--bg);\n  overflow: hidden;\n  margin-bottom: 8px;\n}\n\n.m-progress-fill {\n  height: 100%;\n  background: var(--ink);\n  transition: width 0.2s ease;\n}\n\n.m-metrics-row {\n  display: flex;\n  justify-content: space-between;\n  font-size: 12px;\n  color: var(--ink-secondary);\n}\n\n.m-ok strong {\n  color: var(--ok-ink);\n}\n\n.m-results-bar {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  margin-bottom: 8px;\n}\n\n.m-segmented {\n  display: inline-flex;\n  background: var(--surface);\n  border: 1px solid var(--border);\n  border-radius: 8px;\n  padding: 2px;\n}\n\n.m-seg-btn {\n  border: none;\n  background: transparent;\n  font: inherit;\n  font-size: 12px;\n  color: var(--ink-secondary);\n  padding: 5px 10px;\n  border-radius: 6px;\n}\n\n.m-seg-btn.active {\n  background: var(--accent);\n  color: var(--accent-ink);\n}\n\n.scan-res-card {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n}\n\n.scan-res-top {\n  display: flex;\n  align-items: flex-start;\n  justify-content: space-between;\n  gap: 8px;\n}\n\n.scan-res-name {\n  font-size: 14px;\n  font-weight: 600;\n}\n\n.scan-res-meta {\n  font-size: 12px;\n  color: var(--ink-muted);\n}\n\n.scan-res-actions {\n  display: flex;\n  justify-content: flex-end;\n  gap: 8px;\n  padding-top: 6px;\n  border-top: 1px solid var(--row-divider);\n}\n\n/* ==================== 事件记录 ==================== */\n.event-card {\n  padding: 11px 13px;\n}\n\n.event-card.kind-restocked {\n  background: var(--ok-surface);\n  border-color: var(--ok-border);\n  border-left: 3px solid var(--ok-ink);\n}\n\n.event-card.kind-error {\n  background: var(--warn-bg);\n  border-color: var(--warn-border);\n}\n\n.event-top {\n  display: flex;\n  justify-content: space-between;\n  gap: 8px;\n  font-size: 12.5px;\n  margin-bottom: 3px;\n}\n\n.event-shop {\n  font-weight: 600;\n}\n\n.event-time {\n  color: var(--ink-muted);\n}\n\n.event-summary {\n  font-size: 13px;\n  color: var(--ink-secondary);\n}\n\n/* ==================== 底部导航 ==================== */\n.m-tabbar {\n  position: fixed;\n  left: 0;\n  right: 0;\n  bottom: 0;\n  z-index: 25;\n  height: calc(58px + env(safe-area-inset-bottom, 0px));\n  background: var(--surface);\n  border-top: 1px solid var(--border);\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  padding-bottom: env(safe-area-inset-bottom, 0px);\n}\n\n.m-tab {\n  position: relative;\n  border: none;\n  background: transparent;\n  color: var(--ink-muted);\n  font: inherit;\n  font-size: 11px;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: center;\n  gap: 3px;\n  cursor: pointer;\n}\n\n.m-tab.active {\n  color: var(--ink);\n  font-weight: 600;\n}\n\n.m-tab-badge {\n  position: absolute;\n  top: 5px;\n  right: calc(50% - 24px);\n  min-width: 16px;\n  height: 16px;\n  padding: 0 4px;\n  border-radius: 99px;\n  background: var(--accent);\n  color: var(--accent-ink);\n  font-size: 10px;\n  line-height: 16px;\n  text-align: center;\n}\n\n.m-tab-dot {\n  position: absolute;\n  top: 7px;\n  right: calc(50% - 16px);\n  width: 7px;\n  height: 7px;\n  border-radius: 50%;\n  background: var(--ok-ink);\n}\n\n/* ==================== 全屏弹层 ==================== */\n.m-sheet {\n  position: fixed;\n  inset: 0;\n  z-index: 50;\n  background: var(--bg);\n  display: flex;\n  flex-direction: column;\n}\n\n.m-sheet-header {\n  height: calc(54px + env(safe-area-inset-top, 0px));\n  padding: env(safe-area-inset-top, 0px) 14px 0;\n  background: var(--surface);\n  border-bottom: 1px solid var(--border);\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 10px;\n  flex-shrink: 0;\n}\n\n.m-sheet-title-wrap {\n  min-width: 0;\n}\n\n.m-sheet-header h3 {\n  margin: 0;\n  font-size: 15px;\n  font-weight: 600;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.m-sheet-sub {\n  font-size: 11.5px;\n  color: var(--ink-muted);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.m-sheet-body {\n  flex: 1;\n  overflow-y: auto;\n  padding: 14px;\n  -webkit-overflow-scrolling: touch;\n}\n\n.m-sheet-footer {\n  padding: 10px 14px calc(10px + env(safe-area-inset-bottom, 0px));\n  background: var(--surface);\n  border-top: 1px solid var(--border);\n  flex-shrink: 0;\n}\n\n.m-section {\n  background: var(--surface);\n  border: 1px solid var(--border);\n  border-radius: 10px;\n  padding: 13px;\n  margin-bottom: 12px;\n}\n\n.m-search-row {\n  display: flex;\n  gap: 6px;\n  margin-bottom: 8px;\n}\n\n.m-shop-picker {\n  max-height: 220px;\n  overflow-y: auto;\n  border: 1px solid var(--border);\n  border-radius: 8px;\n  background: var(--surface-subtle);\n}\n\n.shop-pick-row {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  padding: 9px 10px;\n  border-bottom: 1px solid var(--border);\n}\n\n.shop-pick-row:last-child {\n  border-bottom: none;\n}\n\n.shop-pick-left {\n  display: flex;\n  align-items: flex-start;\n  gap: 8px;\n  flex: 1;\n  min-width: 0;\n}\n\n.shop-pick-left input {\n  width: 17px;\n  height: 17px;\n  margin-top: 2px;\n  accent-color: var(--ink);\n}\n\n.shop-pick-name {\n  font-size: 13.5px;\n  font-weight: 500;\n}\n\n.shop-pick-sub {\n  font-size: 11.5px;\n  color: var(--ink-muted);\n}\n\n.m-presets {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px;\n}\n\n.m-chip-btn {\n  height: 34px;\n  padding: 0 11px;\n  border-radius: 7px;\n  border: 1px solid var(--border);\n  background: var(--surface);\n  color: var(--ink-secondary);\n  font: inherit;\n  font-size: 13px;\n}\n\n.m-chip-btn.active {\n  background: var(--accent);\n  color: var(--accent-ink);\n  border-color: var(--accent);\n}\n\n.m-custom-sec {\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  margin-left: auto;\n  font-size: 12.5px;\n  color: var(--ink-muted);\n}\n\n.m-details {\n  margin-top: 10px;\n}\n\n.m-details summary {\n  font-size: 12.5px;\n  color: var(--ink-secondary);\n}\n\n.m-details-body {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  margin-top: 8px;\n}\n\n.m-menu-toolbar {\n  padding: 10px 14px;\n  background: var(--surface-subtle);\n  border-bottom: 1px solid var(--border);\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  flex-shrink: 0;\n}\n\n.menu-cat {\n  background: var(--surface);\n  border: 1px solid var(--border);\n  border-radius: 10px;\n  padding: 10px 12px;\n  margin-bottom: 10px;\n}\n\n.menu-cat-title {\n  font-size: 12.5px;\n  font-weight: 600;\n  color: var(--ink-secondary);\n  padding-bottom: 7px;\n  margin-bottom: 6px;\n  border-bottom: 1px solid var(--border);\n}\n\n.menu-item-row {\n  padding: 9px 0;\n  border-bottom: 1px solid var(--row-divider);\n}\n\n.menu-item-row:last-child {\n  border-bottom: none;\n  padding-bottom: 2px;\n}\n\n.menu-item-top {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n}\n\n.menu-item-head {\n  display: flex;\n  align-items: center;\n  flex-wrap: wrap;\n  gap: 5px;\n  min-width: 0;\n}\n\n.menu-item-name {\n  font-size: 13.5px;\n  font-weight: 500;\n}\n\n.menu-item-bottom {\n  margin-top: 6px;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n}\n\n.menu-item-sub {\n  font-size: 12px;\n  color: var(--ink-muted);\n}\n\n.menu-item-actions {\n  display: flex;\n  gap: 6px;\n}\n\n.sku-detail-line {\n  margin-top: 5px;\n  font-size: 12px;\n  color: var(--ink-secondary);\n}\n\n/* ==================== 空状态与 Toast ==================== */\n.m-empty {\n  text-align: center;\n  padding: 48px 20px;\n  background: var(--surface);\n  border: 1px solid var(--border);\n  border-radius: 11px;\n}\n\n.m-empty-title {\n  font-size: 15px;\n  font-weight: 600;\n  margin-bottom: 6px;\n}\n\n.m-empty-desc {\n  font-size: 13px;\n  color: var(--ink-muted);\n}\n\n.m-empty-compact {\n  text-align: center;\n  padding: 28px 14px;\n  font-size: 13px;\n  color: var(--ink-muted);\n}\n\n.m-toast-host {\n  position: fixed;\n  left: 50%;\n  bottom: calc(72px + env(safe-area-inset-bottom, 0px));\n  transform: translateX(-50%);\n  z-index: 90;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 6px;\n  pointer-events: none;\n}\n\n/* iOS Safari / WebKit: prevent auto-zoom on input focus and clean native select styling */\n@supports (-webkit-touch-callout: none) {\n  .m-input {\n    font-size: 16px;\n  }\n  select.m-input {\n    background-color: var(--surface);\n    color: var(--ink);\n  }\n}\n\n.m-toast {\n  background: var(--toast-bg);\n  color: var(--toast-ink);\n  font-size: 12.5px;\n  padding: 8px 14px;\n  border-radius: 8px;\n  max-width: 86vw;\n  text-align: center;\n}\n\nhtml, body { background: var(--bg); color: var(--ink); min-height: 100vh; }\n\n  </style>\n</head>\n<body style=\"background:var(--bg);color:var(--ink);margin:0;min-height:100vh;\">\n  <!-- 顶部栏 -->\n  <header class=\"m-header\">\n    <div class=\"m-header-left\">\n      <span class=\"m-brand-mark\" aria-hidden=\"true\">\n        <svg width=\"17\" height=\"17\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n          <path d=\"M5 7h14l-1.4 11.4a2 2 0 0 1-2 1.6H8.4a2 2 0 0 1-2-1.6L5 7z\"/>\n          <path d=\"M4 7h16\"/>\n          <path d=\"M12 3v4\"/>\n          <path d=\"M8.5 11.5h7\"/>\n        </svg>\n      </span>\n      <span class=\"m-title\" id=\"header-title\">特定门店蹲守</span>\n    </div>\n    <div class=\"m-header-right\">\n      <button class=\"m-pill-btn\" id=\"btn-notify-toggle\" title=\"补货时弹出系统通知\" hidden>\n        <span class=\"pill-dot\" id=\"notify-dot\"></span>\n        <span id=\"notify-label\">提醒关</span>\n      </button>\n      <button class=\"btn-primary btn-xs\" id=\"btn-open-create\">+ 新建</button>\n      <button class=\"m-icon-btn\" id=\"btn-theme-toggle\" type=\"button\" title=\"切换到暗黑模式\" aria-label=\"切换明暗主题\">\n        <svg class=\"icon-moon\" width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\">\n          <path d=\"M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z\"/>\n        </svg>\n        <svg class=\"icon-sun\" width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\">\n          <circle cx=\"12\" cy=\"12\" r=\"4\"/>\n          <path d=\"M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41\"/>\n        </svg>\n      </button>\n    </div>\n  </header>\n\n  <!-- 主内容区 -->\n  <main class=\"m-main\">\n    <!-- ==================== Tab 1: 特定门店蹲守 ==================== -->\n    <section id=\"tab-watch\" class=\"m-view active\">\n      <div class=\"m-summary-strip\" id=\"watch-summary-strip\">\n        <span id=\"tasks-summary-text\">暂无监控任务</span>\n        <span class=\"m-service-tag\" id=\"service-state-tag\" hidden>后台保活中</span>\n      </div>\n\n      <div id=\"tasks-list\" class=\"m-card-stack\">\n        <div class=\"m-empty\">\n          <div class=\"m-empty-title\">暂无门店蹲守任务</div>\n          <div class=\"m-empty-desc\">点击右上角「+ 新建」，选择 1 家或多家特定门店及商品/关键词，支持 1s–3600s 自由调频。</div>\n          <button class=\"btn-primary\" id=\"btn-empty-create\" style=\"margin-top:14px\">新建蹲守任务</button>\n        </div>\n      </div>\n    </section>\n\n    <!-- ==================== Tab 2: 全城扫货 ==================== -->\n    <section id=\"tab-scan\" class=\"m-view\">\n      <div class=\"m-card scan-form-card\">\n        <div class=\"m-grid-2\">\n          <div>\n            <label class=\"m-label\">省份</label>\n            <select id=\"s-province\" class=\"m-input\"></select>\n          </div>\n          <div>\n            <label class=\"m-label\">城市</label>\n            <select id=\"s-city\" class=\"m-input\"></select>\n          </div>\n        </div>\n\n        <div class=\"m-field\">\n          <label class=\"m-label\">商品关键词（空格或逗号分隔）</label>\n          <input id=\"s-keywords\" class=\"m-input\" type=\"text\" placeholder=\"如：联名 套餐 斜挎包 贴纸 小卡\" />\n        </div>\n\n        <div class=\"m-chips-block\" id=\"s-selected-products-wrap\" hidden>\n          <div class=\"m-sub-label\">已锁定精确商品 ID</div>\n          <div class=\"m-chips\" id=\"s-selected-products\"></div>\n        </div>\n\n        <div class=\"m-grid-2\">\n          <div>\n            <label class=\"m-label\">分类限定</label>\n            <select id=\"s-kind\" class=\"m-input\">\n              <option value=\"all\">全部商品</option>\n              <option value=\"combo\">仅套餐</option>\n              <option value=\"merch\">仅周边 / 活动</option>\n              <option value=\"drink\">仅饮品</option>\n              <option value=\"topping\">仅加料 / 小料</option>\n            </select>\n          </div>\n          <div>\n            <label class=\"m-label\">并发 / 定时</label>\n            <div class=\"m-inline-pair\">\n              <select id=\"s-concurrency\" class=\"m-input\">\n                <option value=\"2\">2并发</option>\n                <option value=\"4\" selected>4并发</option>\n                <option value=\"6\">6并发</option>\n              </select>\n              <select id=\"s-repeat\" class=\"m-input\">\n                <option value=\"0\" selected>单次</option>\n                <option value=\"180\">3分复扫</option>\n                <option value=\"300\">5分复扫</option>\n              </select>\n            </div>\n          </div>\n        </div>\n\n        <div class=\"m-field\">\n          <div class=\"m-label-row\">\n            <label class=\"m-label\" style=\"margin:0\">区县范围（默认全市）</label>\n            <button type=\"button\" class=\"btn-ghost btn-xs\" id=\"btn-sample-menu\">看样本店菜单</button>\n          </div>\n          <div class=\"m-chips m-district-scroll\" id=\"s-districts\"></div>\n        </div>\n\n        <div class=\"m-check-bar\">\n          <label class=\"m-check\"><input type=\"checkbox\" id=\"s-only-open\" checked /><span>仅扫营业中</span></label>\n          <label class=\"m-check\"><input type=\"checkbox\" id=\"s-match-all\" /><span>多词全命中</span></label>\n        </div>\n\n        <div class=\"m-scan-actions\">\n          <button class=\"btn-secondary\" id=\"btn-stop-scan\" hidden>停止扫描</button>\n          <button class=\"btn-primary btn-grow\" id=\"btn-start-scan\">开始全城扫描</button>\n        </div>\n      </div>\n\n      <!-- 扫描进度条 -->\n      <div class=\"m-card m-progress-card\">\n        <div class=\"m-progress-msg\" id=\"scan-message\">选择城市与关键词后开始扫描</div>\n        <div class=\"m-progress-track\">\n          <div class=\"m-progress-fill\" id=\"scan-progress-fill\" style=\"width:0%\"></div>\n        </div>\n        <div class=\"m-metrics-row\">\n          <span>进度 <strong id=\"m-progress\">0/0</strong></span>\n          <span class=\"m-ok\">有货 <strong id=\"m-avail\">0</strong></span>\n          <span>售罄 <strong id=\"m-sold\">0</strong></span>\n          <span>用时 <strong id=\"m-elapsed\">0.0s</strong></span>\n        </div>\n      </div>\n\n      <!-- 结果筛选条 -->\n      <div class=\"m-results-bar\">\n        <div class=\"m-segmented\" id=\"scan-result-filter\">\n          <button class=\"m-seg-btn active\" data-filter=\"available\">仅看有货</button>\n          <button class=\"m-seg-btn\" data-filter=\"all\">全部命中</button>\n          <button class=\"m-seg-btn\" data-filter=\"sold_out\">售罄</button>\n        </div>\n        <button class=\"btn-secondary btn-xs\" id=\"btn-copy-results\" disabled>复制清单</button>\n      </div>\n\n      <div class=\"m-field\" style=\"margin-bottom:10px\">\n        <input id=\"s-result-search\" class=\"m-input\" type=\"text\" placeholder=\"在结果中筛选店名、区县或商品名...\" />\n      </div>\n\n      <div id=\"scan-results-list\" class=\"m-card-stack\">\n        <div class=\"m-empty-compact\">尚未开始扫描</div>\n      </div>\n    </section>\n\n    <!-- ==================== Tab 3: 变更记录 ==================== -->\n    <section id=\"tab-events\" class=\"m-view\">\n      <div class=\"m-summary-strip\">\n        <span id=\"events-summary-text\">最近状态变更</span>\n        <button class=\"btn-ghost btn-xs\" id=\"btn-clear-events\">清空记录</button>\n      </div>\n      <div id=\"events-list\" class=\"m-card-stack\">\n        <div class=\"m-empty-compact\">检测到“售罄/未上架 → 重新上架”或“有货 → 售罄”时将记录于此。</div>\n      </div>\n    </section>\n  </main>\n\n  <!-- 底部固定导航 -->\n  <nav class=\"m-tabbar\" role=\"tablist\">\n    <button class=\"m-tab active\" data-tab=\"watch\" role=\"tab\">\n      <svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n        <circle cx=\"12\" cy=\"12\" r=\"9\"/>\n        <polyline points=\"12 7 12 12 15.5 14\"/>\n      </svg>\n      <span>门店蹲守</span>\n      <span class=\"m-tab-badge\" id=\"running-count-badge\" hidden>0</span>\n    </button>\n    <button class=\"m-tab\" data-tab=\"scan\" role=\"tab\">\n      <svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n        <circle cx=\"11\" cy=\"11\" r=\"7\"/>\n        <line x1=\"20\" y1=\"20\" x2=\"16.2\" y2=\"16.2\"/>\n      </svg>\n      <span>全城扫货</span>\n      <span class=\"m-tab-dot\" id=\"scan-running-dot\" hidden></span>\n    </button>\n    <button class=\"m-tab\" data-tab=\"events\" role=\"tab\">\n      <svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n        <path d=\"M4 6h16M4 12h16M4 18h10\"/>\n      </svg>\n      <span>变更记录</span>\n      <span class=\"m-tab-badge\" id=\"events-count-badge\" hidden>0</span>\n    </button>\n  </nav>\n\n  <!-- ==================== 全屏弹层：新建蹲守任务 ==================== -->\n  <div class=\"m-sheet\" id=\"create-sheet\" hidden>\n    <div class=\"m-sheet-header\">\n      <h3>新建特定门店蹲守</h3>\n      <button class=\"btn-ghost btn-sm\" id=\"btn-close-create\">关闭</button>\n    </div>\n    <div class=\"m-sheet-body\">\n      <div class=\"m-section\">\n        <label class=\"m-label\">1. 选择目标门店（可多选）</label>\n        <div class=\"m-grid-2\">\n          <select id=\"w-province\" class=\"m-input\"></select>\n          <select id=\"w-city\" class=\"m-input\"></select>\n        </div>\n        <div class=\"m-search-row\">\n          <input id=\"w-shop-search\" class=\"m-input\" type=\"text\" placeholder=\"搜索店名、区县或地址...\" />\n          <button class=\"btn-secondary btn-sm\" id=\"w-refresh-shops\">刷新</button>\n        </div>\n        <div class=\"m-shop-picker\" id=\"w-shop-list\">\n          <div class=\"m-empty-compact\">加载门店中...</div>\n        </div>\n        <div class=\"m-chips-block\" id=\"w-selected-shops-wrap\" hidden>\n          <div class=\"m-sub-label\">已选门店（<span id=\"w-selected-shops-count\">0</span>）</div>\n          <div class=\"m-chips\" id=\"w-selected-shops\"></div>\n        </div>\n      </div>\n\n      <div class=\"m-section\">\n        <label class=\"m-label\">2. 监控商品或关键词</label>\n        <div class=\"m-chips-block\" id=\"w-selected-products-wrap\" hidden>\n          <div class=\"m-sub-label\">已从菜单点选的商品</div>\n          <div class=\"m-chips\" id=\"w-selected-products\"></div>\n        </div>\n        <input id=\"w-keywords\" class=\"m-input\" type=\"text\" placeholder=\"关键词（未上架商品用此捕获，空格/逗号分隔）\" />\n        <div class=\"m-hint\">点击上方门店右侧「看菜单」可直接勾选本店商品；若商品已下架请填关键词。</div>\n\n        <details class=\"m-details\">\n          <summary>高级选项（排除词 / 任务名称）</summary>\n          <div class=\"m-details-body\">\n            <input id=\"w-exclude\" class=\"m-input\" type=\"text\" placeholder=\"排除词（可选，如：纸袋 保温袋）\" />\n            <label class=\"m-check\"><input type=\"checkbox\" id=\"w-match-all\" /><span>多关键词全部命中（默认任一命中）</span></label>\n            <input id=\"w-task-name\" class=\"m-input\" type=\"text\" placeholder=\"自定义任务名称（留空自动生成）\" />\n          </div>\n        </details>\n      </div>\n\n      <div class=\"m-section\">\n        <label class=\"m-label\">3. 问询频率（默认 30 秒，最低 1 秒）</label>\n        <div class=\"m-presets\" id=\"w-interval-presets\">\n          <button type=\"button\" class=\"m-chip-btn\" data-sec=\"1\">1s</button>\n          <button type=\"button\" class=\"m-chip-btn\" data-sec=\"5\">5s</button>\n          <button type=\"button\" class=\"m-chip-btn\" data-sec=\"15\">15s</button>\n          <button type=\"button\" class=\"m-chip-btn active\" data-sec=\"30\">30s</button>\n          <button type=\"button\" class=\"m-chip-btn\" data-sec=\"60\">60s</button>\n          <div class=\"m-custom-sec\">\n            <input id=\"w-interval\" class=\"m-input m-input-num\" type=\"number\" inputmode=\"numeric\" min=\"1\" max=\"3600\" value=\"30\" />\n            <span>秒</span>\n          </div>\n        </div>\n        <div class=\"m-hint\" id=\"w-freq-hint\" hidden>高频模式已内置限流自动退避，建议仅对少数重点门店短时开启。</div>\n      </div>\n    </div>\n    <div class=\"m-sheet-footer\">\n      <button class=\"btn-primary btn-full\" id=\"btn-create-task\">创建并开始监控</button>\n    </div>\n  </div>\n\n  <!-- ==================== 全屏弹层：门店实时菜单 ==================== -->\n  <div class=\"m-sheet\" id=\"menu-sheet\" hidden>\n    <div class=\"m-sheet-header\">\n      <div class=\"m-sheet-title-wrap\">\n        <h3 id=\"drawer-shop-name\">门店菜单</h3>\n        <div class=\"m-sheet-sub\" id=\"drawer-shop-meta\"></div>\n      </div>\n      <button class=\"btn-ghost btn-sm\" id=\"btn-close-menu\">关闭</button>\n    </div>\n    <div class=\"m-menu-toolbar\">\n      <input id=\"drawer-search\" class=\"m-input\" type=\"text\" placeholder=\"搜索本店商品名称或标签...\" />\n      <div class=\"m-segmented\" id=\"drawer-filter\">\n        <button class=\"m-seg-btn active\" data-filter=\"all\">全部</button>\n        <button class=\"m-seg-btn\" data-filter=\"available\">有货</button>\n        <button class=\"m-seg-btn\" data-filter=\"sold_out\">售罄</button>\n        <button class=\"m-seg-btn\" data-filter=\"special\">套餐·周边</button>\n      </div>\n    </div>\n    <div class=\"m-sheet-body\" id=\"drawer-body\">\n      <div class=\"m-empty-compact\">加载菜单中...</div>\n    </div>\n  </div>\n\n  <div class=\"m-toast-host\" id=\"toast-host\"></div>\n\n  <script>\n(() => {\n  \"use strict\";\n\n  const isAndroid = typeof window.AndroidBridge !== \"undefined\";\n  const isScriptable = Boolean(window.__IOS_SCRIPTABLE__);\n  const isNative = isAndroid || isScriptable;\n  const pendingCalls = new Map();\n  let nextReqId = 1;\n\n  if (isScriptable && !Array.isArray(window.__bridgeOutbox)) {\n    window.__bridgeOutbox = [];\n  }\n\n  window.__onNativeResponse = (reqId, ok, payload) => {\n    const entry = pendingCalls.get(reqId);\n    if (!entry) return;\n    pendingCalls.delete(reqId);\n    if (ok) entry.resolve(payload);\n    else entry.reject(new Error((payload && payload.error) || String(payload || \"请求失败\")));\n  };\n\n  function nativeCall(action, params = {}) {\n    return new Promise((resolve, reject) => {\n      const id = nextReqId++;\n      pendingCalls.set(id, { resolve, reject });\n      try {\n        if (isAndroid) {\n          window.AndroidBridge.invoke(id, action, JSON.stringify(params));\n        } else if (isScriptable) {\n          window.__bridgeOutbox.push({ id, action, params });\n        }\n      } catch (err) {\n        pendingCalls.delete(id);\n        reject(err);\n      }\n    });\n  }\n\n  async function webFetch(url, opts = {}) {\n    const res = await fetch(url, {\n      headers: { \"Content-Type\": \"application/json\", ...(opts.headers || {}) },\n      ...opts,\n    });\n    const txt = await res.text();\n    let data = null;\n    try {\n      data = txt ? JSON.parse(txt) : null;\n    } catch {\n      data = { detail: txt };\n    }\n    if (!res.ok) throw new Error((data && (data.detail || data.message)) || `HTTP ${res.status}`);\n    return data;\n  }\n\n  const backend = {\n    getAreas: (refresh = false) =>\n      isNative ? nativeCall(\"getAreas\", { refresh }) : webFetch(`/api/areas?refresh=${refresh}`),\n    getShops: (cityCode, refresh = false) =>\n      isNative\n        ? nativeCall(\"getShops\", { city_code: cityCode, refresh })\n        : webFetch(`/api/shops?city_code=${encodeURIComponent(cityCode)}&refresh=${refresh}`),\n    getShopMenu: (shopId) =>\n      isNative ? nativeCall(\"getShopMenu\", { shop_id: shopId }) : webFetch(`/api/shops/${shopId}/menu`),\n    getProductDetail: (shopId, productId) =>\n      isNative\n        ? nativeCall(\"getProductDetail\", { shop_id: shopId, product_id: productId })\n        : webFetch(`/api/shops/${shopId}/products/${productId}`),\n    getTasks: () => (isNative ? nativeCall(\"getTasks\") : webFetch(\"/api/tasks\")),\n    createTask: (body) =>\n      isNative ? nativeCall(\"createTask\", body) : webFetch(\"/api/tasks\", { method: \"POST\", body: JSON.stringify(body) }),\n    patchTask: (id, patch) =>\n      isNative\n        ? nativeCall(\"patchTask\", { id, ...patch })\n        : webFetch(`/api/tasks/${id}`, { method: \"PATCH\", body: JSON.stringify(patch) }),\n    checkTaskNow: (id) =>\n      isNative ? nativeCall(\"checkTaskNow\", { id }) : webFetch(`/api/tasks/${id}/check`, { method: \"POST\" }),\n    deleteTask: (id) =>\n      isNative ? nativeCall(\"deleteTask\", { id }) : webFetch(`/api/tasks/${id}`, { method: \"DELETE\" }),\n    clearEvents: () => (isNative ? nativeCall(\"clearEvents\") : webFetch(\"/api/events\", { method: \"DELETE\" })),\n    getScanStatus: () => (isNative ? nativeCall(\"getScanStatus\") : webFetch(\"/api/scan/status\")),\n    startScan: (cfg) =>\n      isNative\n        ? nativeCall(\"startScan\", cfg)\n        : webFetch(\"/api/scan/start\", { method: \"POST\", body: JSON.stringify(cfg) }),\n    stopScan: () => (isNative ? nativeCall(\"stopScan\") : webFetch(\"/api/scan/stop\", { method: \"POST\" })),\n    getSettings: () => (isNative ? nativeCall(\"getSettings\") : Promise.resolve({ notify_enabled: false, theme: null })),\n    setNotifyEnabled: (enabled) =>\n      isNative ? nativeCall(\"setNotifyEnabled\", { enabled }) : Promise.resolve({ notify_enabled: enabled }),\n    setTheme: (theme) =>\n      isNative ? nativeCall(\"setTheme\", { theme }) : Promise.resolve({ theme }),\n    copyText: (text) => {\n      if (isNative) return nativeCall(\"copyText\", { text });\n      if (navigator.clipboard && window.isSecureContext) {\n        return navigator.clipboard.writeText(text);\n      }\n      return new Promise((resolve, reject) => {\n        try {\n          const ta = document.createElement(\"textarea\");\n          ta.value = text;\n          ta.setAttribute(\"readonly\", \"\");\n          ta.style.position = \"fixed\";\n          ta.style.opacity = \"0\";\n          document.body.appendChild(ta);\n          ta.select();\n          ta.setSelectionRange(0, text.length);\n          const ok = document.execCommand(\"copy\");\n          ta.remove();\n          if (ok) resolve();\n          else reject(new Error(\"copy failed\"));\n        } catch (err) {\n          reject(err);\n        }\n      });\n    },\n  };\n\n  const state = {\n    currentTab: \"watch\",\n    areas: null,\n    watchShopsList: [],\n    watchSelectedShops: new Map(),\n    watchSelectedProducts: new Map(),\n    tasks: new Map(),\n    events: [],\n    scanState: null,\n    scanSelectedDistricts: new Set(),\n    scanSelectedProducts: new Map(),\n    scanResultFilter: \"available\",\n    drawerShop: null,\n    drawerMenu: null,\n    drawerFilter: \"all\",\n    notifyEnabled: true,\n  };\n\n  const $ = (s) => document.querySelector(s);\n  const $$ = (s) => Array.from(document.querySelectorAll(s));\n\n  function esc(str) {\n    return String(str ?? \"\")\n      .replace(/&/g, \"&amp;\")\n      .replace(/</g, \"&lt;\")\n      .replace(/>/g, \"&gt;\")\n      .replace(/\"/g, \"&quot;\");\n  }\n\n  function toast(msg) {\n    const host = $(\"#toast-host\");\n    const el = document.createElement(\"div\");\n    el.className = \"m-toast\";\n    el.textContent = msg;\n    host.appendChild(el);\n    setTimeout(() => el.remove(), 2400);\n  }\n\n  /* ==================== 返回键处理（供 Android MainActivity 调用） ==================== */\n  window.__handleBackPress = () => {\n    if (!$(\"#menu-sheet\").hidden) {\n      closeMenuSheet();\n      return true;\n    }\n    if (!$(\"#create-sheet\").hidden) {\n      closeCreateSheet();\n      return true;\n    }\n    return false;\n  };\n\n  /* ==================== 暗黑模式切换 ==================== */\n  function applyTheme(theme, persistNative = false) {\n    const isDark = theme === \"dark\";\n    const val = isDark ? \"dark\" : \"light\";\n    document.documentElement.setAttribute(\"data-theme\", val);\n    const meta = document.querySelector('meta[name=\"theme-color\"]');\n    if (meta) meta.setAttribute(\"content\", isDark ? \"#1b1a18\" : \"#ffffff\");\n    const btn = $(\"#btn-theme-toggle\");\n    if (btn) btn.title = isDark ? \"切换到浅色模式\" : \"切换到暗黑模式\";\n    try {\n      localStorage.setItem(\"heytea_theme\", val);\n    } catch {}\n    if (persistNative && isNative) {\n      backend.setTheme(val).catch(() => {});\n    }\n  }\n\n  function initTheme() {\n    let saved = \"light\";\n    try {\n      saved = localStorage.getItem(\"heytea_theme\") || \"light\";\n    } catch {}\n    applyTheme(saved === \"dark\" ? \"dark\" : \"light\", false);\n    const btn = $(\"#btn-theme-toggle\");\n    if (btn) {\n      btn.addEventListener(\"click\", () => {\n        const cur = document.documentElement.getAttribute(\"data-theme\") === \"dark\" ? \"dark\" : \"light\";\n        applyTheme(cur === \"dark\" ? \"light\" : \"dark\", true);\n      });\n    }\n  }\n\n  /* ==================== Tab 切换 ==================== */\n  const TAB_TITLES = { watch: \"特定门店蹲守\", scan: \"全城扫货\", events: \"状态变更记录\" };\n\n  function switchTab(tab) {\n    state.currentTab = tab;\n    $(\"#header-title\").textContent = TAB_TITLES[tab] || \"喜茶库存监控\";\n    $(\"#btn-open-create\").hidden = tab !== \"watch\";\n    $$(\".m-tab\").forEach((b) => b.classList.toggle(\"active\", b.dataset.tab === tab));\n    $(\"#tab-watch\").classList.toggle(\"active\", tab === \"watch\");\n    $(\"#tab-scan\").classList.toggle(\"active\", tab === \"scan\");\n    $(\"#tab-events\").classList.toggle(\"active\", tab === \"events\");\n  }\n\n  $$(\".m-tab\").forEach((b) => b.addEventListener(\"click\", () => switchTab(b.dataset.tab)));\n\n  /* ==================== 系统通知开关（Android 端可见） ==================== */\n  function renderNotifyToggle() {\n    if (!isNative) return;\n    const btn = $(\"#btn-notify-toggle\");\n    btn.hidden = false;\n    btn.classList.toggle(\"active\", state.notifyEnabled);\n    $(\"#notify-label\").textContent = state.notifyEnabled ? \"补货提醒开\" : \"补货提醒关\";\n  }\n\n  $(\"#btn-notify-toggle\").addEventListener(\"click\", async () => {\n    try {\n      const res = await backend.setNotifyEnabled(!state.notifyEnabled);\n      state.notifyEnabled = Boolean(res.notify_enabled);\n      renderNotifyToggle();\n      toast(state.notifyEnabled ? \"已开启补货系统通知\" : \"已关闭系统通知（仅记录日志）\");\n    } catch (err) {\n      toast(err.message);\n    }\n  });\n\n  /* ==================== 省市联动 ==================== */\n  function fillProvinces(el, defaultProv) {\n    el.innerHTML = \"\";\n    for (const p of state.areas.provinces) {\n      const opt = document.createElement(\"option\");\n      opt.value = p.name;\n      opt.textContent = `${p.name} (${p.cities.length})`;\n      el.appendChild(opt);\n    }\n    if (defaultProv && state.areas.provinces.some((p) => p.name === defaultProv)) el.value = defaultProv;\n  }\n\n  function fillCities(el, provName, defaultCityCode) {\n    const prov = state.areas.provinces.find((p) => p.name === provName) || state.areas.provinces[0];\n    el.innerHTML = \"\";\n    if (!prov) return null;\n    for (const c of prov.cities) {\n      const opt = document.createElement(\"option\");\n      opt.value = c.city_code;\n      opt.textContent = c.name;\n      el.appendChild(opt);\n    }\n    if (defaultCityCode && prov.cities.some((c) => c.city_code === defaultCityCode)) el.value = defaultCityCode;\n    return prov.cities.find((c) => c.city_code === el.value) || prov.cities[0] || null;\n  }\n\n  function findCityObj(cityCode) {\n    if (!state.areas) return null;\n    for (const p of state.areas.provinces) {\n      for (const c of p.cities) {\n        if (c.city_code === cityCode) return c;\n      }\n    }\n    return null;\n  }\n\n  function saveRegion(key, prov, city) {\n    try {\n      localStorage.setItem(`heytea_m_${key}_p`, prov);\n      localStorage.setItem(`heytea_m_${key}_c`, city);\n    } catch {}\n  }\n\n  function loadRegion(key) {\n    try {\n      return {\n        prov: localStorage.getItem(`heytea_m_${key}_p`) || \"广东省\",\n        city: localStorage.getItem(`heytea_m_${key}_c`) || \"156440300\",\n      };\n    } catch {\n      return { prov: \"广东省\", city: \"156440300\" };\n    }\n  }\n\n  /* ==================== 新建蹲守弹层 ==================== */\n  function openCreateSheet() {\n    $(\"#create-sheet\").hidden = false;\n    if (!state.watchShopsList.length) loadWatchCityShops(false);\n  }\n\n  function closeCreateSheet() {\n    $(\"#create-sheet\").hidden = true;\n  }\n\n  $(\"#btn-open-create\").addEventListener(\"click\", openCreateSheet);\n  $(\"#btn-empty-create\").addEventListener(\"click\", openCreateSheet);\n  $(\"#btn-close-create\").addEventListener(\"click\", closeCreateSheet);\n\n  async function loadWatchCityShops(refresh = false) {\n    const cityCode = $(\"#w-city\").value;\n    if (!cityCode) return;\n    $(\"#w-shop-list\").innerHTML = '<div class=\"m-empty-compact\">加载门店中...</div>';\n    try {\n      const data = await backend.getShops(cityCode, refresh);\n      state.watchShopsList = data.shops || [];\n      renderWatchShopPicker();\n    } catch (err) {\n      $(\"#w-shop-list\").innerHTML = `<div class=\"m-empty-compact\">${esc(err.message)}</div>`;\n    }\n  }\n\n  function renderWatchShopPicker() {\n    const q = ($(\"#w-shop-search\").value || \"\").trim().toLowerCase();\n    const list = state.watchShopsList.filter((s) =>\n      !q ? true : `${s.name} ${s.district} ${s.address} ${s.id}`.toLowerCase().includes(q)\n    );\n    if (!list.length) {\n      $(\"#w-shop-list\").innerHTML = '<div class=\"m-empty-compact\">无匹配门店</div>';\n      return;\n    }\n    $(\"#w-shop-list\").innerHTML = list\n      .slice(0, 120)\n      .map((s) => {\n        const checked = state.watchSelectedShops.has(s.id) ? \"checked\" : \"\";\n        const openTxt = s.is_open ? `<span style=\"color:var(--ok-ink)\">营业中</span>` : \"已打烊\";\n        const waitTxt = s.is_open && s.expect_time != null ? ` · 约${s.expect_time}分` : \"\";\n        return `\n          <div class=\"shop-pick-row\">\n            <label class=\"shop-pick-left\">\n              <input type=\"checkbox\" data-pick-shop=\"${s.id}\" ${checked} />\n              <div style=\"min-width:0\">\n                <div class=\"shop-pick-name\">${esc(s.name)}</div>\n                <div class=\"shop-pick-sub\">${esc(s.district || \"\")} ${openTxt}${waitTxt}</div>\n              </div>\n            </label>\n            <button type=\"button\" class=\"btn-ghost btn-xs\" data-open-menu=\"${s.id}\">看菜单</button>\n          </div>`;\n      })\n      .join(\"\");\n  }\n\n  function renderWatchSelectedChips() {\n    $(\"#w-selected-shops-count\").textContent = String(state.watchSelectedShops.size);\n    $(\"#w-selected-shops-wrap\").hidden = state.watchSelectedShops.size === 0;\n    $(\"#w-selected-shops\").innerHTML = Array.from(state.watchSelectedShops.values())\n      .map(\n        (s) => `\n        <span class=\"chip\">\n          <span>${esc(s.name)}</span>\n          <button type=\"button\" class=\"chip-remove\" data-rm-shop=\"${s.id}\">&times;</button>\n        </span>`\n      )\n      .join(\"\");\n\n    $(\"#w-selected-products-wrap\").hidden = state.watchSelectedProducts.size === 0;\n    $(\"#w-selected-products\").innerHTML = Array.from(state.watchSelectedProducts.values())\n      .map(\n        (p) => `\n        <span class=\"chip\">\n          <span>${esc(p.name)}</span>\n          <button type=\"button\" class=\"chip-remove\" data-rm-prod=\"${p.id}\">&times;</button>\n        </span>`\n      )\n      .join(\"\");\n  }\n\n  function syncFreqUI(val) {\n    const n = Math.max(1, Math.min(3600, Number(val) || 30));\n    $$(\"#w-interval-presets .m-chip-btn\").forEach((b) => b.classList.toggle(\"active\", Number(b.dataset.sec) === n));\n    $(\"#w-freq-hint\").hidden = n > 3;\n  }\n\n  $(\"#w-interval-presets\").addEventListener(\"click\", (e) => {\n    const b = e.target.closest(\".m-chip-btn\");\n    if (!b) return;\n    $(\"#w-interval\").value = b.dataset.sec;\n    syncFreqUI(b.dataset.sec);\n  });\n  $(\"#w-interval\").addEventListener(\"input\", (e) => syncFreqUI(e.target.value));\n  $(\"#w-shop-search\").addEventListener(\"input\", renderWatchShopPicker);\n  $(\"#w-refresh-shops\").addEventListener(\"click\", () => loadWatchCityShops(true));\n\n  $(\"#w-shop-list\").addEventListener(\"change\", (e) => {\n    const cb = e.target.closest(\"input[data-pick-shop]\");\n    if (!cb) return;\n    const id = Number(cb.dataset.pickShop);\n    const s = state.watchShopsList.find((x) => x.id === id);\n    if (!s) return;\n    if (cb.checked) state.watchSelectedShops.set(id, s);\n    else state.watchSelectedShops.delete(id);\n    renderWatchSelectedChips();\n  });\n\n  $(\"#w-shop-list\").addEventListener(\"click\", (e) => {\n    const btn = e.target.closest(\"button[data-open-menu]\");\n    if (!btn) return;\n    const s = state.watchShopsList.find((x) => x.id === Number(btn.dataset.openMenu));\n    if (s) openMenuSheet(s);\n  });\n\n  $(\"#w-selected-shops\").addEventListener(\"click\", (e) => {\n    const btn = e.target.closest(\"button[data-rm-shop]\");\n    if (!btn) return;\n    state.watchSelectedShops.delete(Number(btn.dataset.rmShop));\n    renderWatchSelectedChips();\n    renderWatchShopPicker();\n  });\n\n  $(\"#w-selected-products\").addEventListener(\"click\", (e) => {\n    const btn = e.target.closest(\"button[data-rm-prod]\");\n    if (!btn) return;\n    state.watchSelectedProducts.delete(Number(btn.dataset.rmProd));\n    renderWatchSelectedChips();\n  });\n\n  $(\"#btn-create-task\").addEventListener(\"click\", async () => {\n    const shops = Array.from(state.watchSelectedShops.values());\n    if (!shops.length) return toast(\"请至少勾选一家目标门店\");\n    const product_ids = Array.from(state.watchSelectedProducts.keys());\n    const product_names = {};\n    state.watchSelectedProducts.forEach((p, id) => {\n      product_names[String(id)] = p.name;\n    });\n    const keywords = ($(\"#w-keywords\").value || \"\").trim();\n    if (!product_ids.length && !keywords) return toast(\"请点选商品或输入关键词\");\n    const interval_sec = Math.max(1, Math.min(3600, Number($(\"#w-interval\").value) || 30));\n\n    const btn = $(\"#btn-create-task\");\n    btn.disabled = true;\n    try {\n      const res = await backend.createTask({\n        name: ($(\"#w-task-name\").value || \"\").trim(),\n        enabled: true,\n        interval_sec,\n        shops,\n        product_ids,\n        product_names,\n        keywords,\n        exclude_keywords: ($(\"#w-exclude\").value || \"\").trim(),\n        match_all: $(\"#w-match-all\").checked,\n      });\n      state.tasks.set(res.task.id, res.task);\n      renderTasks();\n      $(\"#w-task-name\").value = \"\";\n      closeCreateSheet();\n      toast(\"已创建并开始监控\");\n    } catch (err) {\n      toast(err.message);\n    } finally {\n      btn.disabled = false;\n    }\n  });\n\n  /* ==================== 渲染蹲守任务列表 ==================== */\n  function renderTasks() {\n    const list = Array.from(state.tasks.values()).sort((a, b) =>\n      String(b.created_at || \"\").localeCompare(String(a.created_at || \"\"))\n    );\n    const running = list.filter((t) => t.enabled).length;\n    const badge = $(\"#running-count-badge\");\n    badge.textContent = String(running);\n    badge.hidden = running === 0;\n    $(\"#service-state-tag\").hidden = running === 0;\n    $(\"#tasks-summary-text\").textContent = list.length ? `共 ${list.length} 个任务 · ${running} 个运行中` : \"暂无监控任务\";\n\n    const container = $(\"#tasks-list\");\n    if (!list.length) {\n      container.innerHTML = `\n        <div class=\"m-empty\">\n          <div class=\"m-empty-title\">暂无门店蹲守任务</div>\n          <div class=\"m-empty-desc\">点击右上角「+ 新建」，选择 1 家或多家特定门店及商品/关键词，支持 1s–3600s 自由调频。</div>\n          <button class=\"btn-primary\" id=\"btn-empty-create-dyn\" style=\"margin-top:14px\">新建蹲守任务</button>\n        </div>`;\n      const b = $(\"#btn-empty-create-dyn\");\n      if (b) b.addEventListener(\"click\", openCreateSheet);\n      return;\n    }\n\n    container.innerHTML = list\n      .map((t) => {\n        const states = t.shop_states || {};\n        const anyAvail = Object.values(states).some((st) => st && st.status === \"available\");\n        const dotCls = t.backoff_sec > 0 ? \"backoff\" : t.enabled ? \"running\" : \"\";\n        const cond = [\n          ...(t.product_ids || []).map((pid) => (t.product_names && t.product_names[String(pid)]) || `#${pid}`),\n          ...(t.keywords || []).map((k) => `词:${k}`),\n        ].join(\" · \");\n\n        const shopsHtml = (t.shops || [])\n          .map((s) => {\n            const st = states[String(s.id)];\n            let badgeHtml = '<span class=\"badge badge-unlisted\">等待首次检查</span>';\n            let cls = \"\";\n            let itemsHtml = \"\";\n            let subLeft = s.district || \"\";\n            if (st) {\n              if (st.status === \"available\") {\n                badgeHtml = `<span class=\"badge badge-available\">有货 (${st.available_count || 1})</span>`;\n                cls = \"state-available\";\n              } else if (st.status === \"sold_out\") {\n                badgeHtml = '<span class=\"badge badge-sold\">已售罄</span>';\n              } else if (st.status === \"unlisted\") {\n                badgeHtml = '<span class=\"badge badge-unlisted\">未上架</span>';\n              } else {\n                badgeHtml = '<span class=\"badge badge-warn\">异常</span>';\n              }\n              if (st.matched_items && st.matched_items.length) {\n                itemsHtml = `<div class=\"items-wrap\">${st.matched_items\n                  .map(\n                    (it) => `\n                    <span class=\"item-pill ${it.is_enable ? \"ok\" : \"sold\"}\">\n                      <span>${esc(it.name)}</span>\n                      ${it.price ? `<span>¥${esc(it.price)}</span>` : \"\"}\n                      <span>${it.is_enable ? \"有货\" : \"售罄\"}</span>\n                    </span>`\n                  )\n                  .join(\"\")}</div>`;\n              }\n              subLeft = st.error\n                ? `<span style=\"color:var(--warn-ink)\">${esc(st.error)}</span>`\n                : `<span class=\"mono-num\">${esc(st.updated_at || \"\")}${st.latency_ms ? ` · ${st.latency_ms}ms` : \"\"}</span>`;\n            }\n\n            return `\n              <div class=\"shop-state-box ${cls}\">\n                <div class=\"shop-state-top\">\n                  <span class=\"shop-state-name\">${esc(s.name)}</span>\n                  ${badgeHtml}\n                </div>\n                ${itemsHtml}\n                <div class=\"shop-state-sub\">\n                  <span>${subLeft}</span>\n                  <button type=\"button\" class=\"btn-ghost btn-xs\" data-task-menu=\"${s.id}\" data-task-id=\"${t.id}\">看菜单</button>\n                </div>\n              </div>`;\n          })\n          .join(\"\");\n\n        return `\n          <article class=\"m-card ${anyAvail ? \"has-available\" : \"\"}\">\n            <div class=\"task-head\">\n              <div class=\"task-title-row\">\n                <span class=\"status-dot ${dotCls}\"></span>\n                <span class=\"task-name\">${esc(t.name)}</span>\n              </div>\n              <button class=\"btn-ghost btn-xs btn-danger-text\" data-del-task=\"${t.id}\">删除</button>\n            </div>\n            <div class=\"task-meta\">\n              <span>${esc(cond)}</span>\n              <span class=\"mono-num\">已查 ${t.check_count || 0} 次</span>\n              ${t.last_check_at ? `<span class=\"mono-num\">${esc(t.last_check_at)}</span>` : \"\"}\n            </div>\n            ${\n              t.backoff_sec > 0\n                ? `<div class=\"task-backoff-note\">触发限流保护，暂缓至每 ${Math.round(t.backoff_sec)} 秒查一次</div>`\n                : \"\"\n            }\n            <div class=\"task-shops\">${shopsHtml}</div>\n            <div class=\"task-toolbar\">\n              <label class=\"inline-freq\">\n                <span>每</span>\n                <input type=\"number\" inputmode=\"numeric\" min=\"1\" max=\"3600\" value=\"${Math.round(t.interval_sec || 30)}\" data-freq-task=\"${t.id}\" />\n                <span>秒</span>\n              </label>\n              <div class=\"task-btn-group\">\n                <button class=\"btn-secondary btn-xs\" data-check-task=\"${t.id}\">立即查</button>\n                <button class=\"btn-primary btn-xs\" data-toggle-task=\"${t.id}\">${t.enabled ? \"暂停\" : \"开始\"}</button>\n              </div>\n            </div>\n          </article>`;\n      })\n      .join(\"\");\n  }\n\n  $(\"#tasks-list\").addEventListener(\"click\", async (e) => {\n    const toggleBtn = e.target.closest(\"button[data-toggle-task]\");\n    if (toggleBtn) {\n      const id = toggleBtn.dataset.toggleTask;\n      const t = state.tasks.get(id);\n      if (!t) return;\n      try {\n        const res = await backend.patchTask(id, { enabled: !t.enabled });\n        state.tasks.set(id, res.task);\n        renderTasks();\n      } catch (err) {\n        toast(err.message);\n      }\n      return;\n    }\n\n    const checkBtn = e.target.closest(\"button[data-check-task]\");\n    if (checkBtn) {\n      const id = checkBtn.dataset.checkTask;\n      checkBtn.disabled = true;\n      try {\n        const res = await backend.checkTaskNow(id);\n        state.tasks.set(id, res.task);\n        renderTasks();\n      } catch (err) {\n        toast(err.message);\n      } finally {\n        checkBtn.disabled = false;\n      }\n      return;\n    }\n\n    const delBtn = e.target.closest(\"button[data-del-task]\");\n    if (delBtn) {\n      const id = delBtn.dataset.delTask;\n      try {\n        await backend.deleteTask(id);\n        state.tasks.delete(id);\n        renderTasks();\n        toast(\"任务已删除\");\n      } catch (err) {\n        toast(err.message);\n      }\n      return;\n    }\n\n    const menuBtn = e.target.closest(\"button[data-task-menu]\");\n    if (menuBtn) {\n      const t = state.tasks.get(menuBtn.dataset.taskId);\n      const s = t && (t.shops || []).find((x) => x.id === Number(menuBtn.dataset.taskMenu));\n      if (s) openMenuSheet(s);\n    }\n  });\n\n  $(\"#tasks-list\").addEventListener(\"change\", async (e) => {\n    const inp = e.target.closest(\"input[data-freq-task]\");\n    if (!inp) return;\n    const id = inp.dataset.freqTask;\n    const sec = Math.max(1, Math.min(3600, Number(inp.value) || 30));\n    inp.value = String(sec);\n    try {\n      const res = await backend.patchTask(id, { interval_sec: sec });\n      state.tasks.set(id, res.task);\n      renderTasks();\n      toast(`已调整为每 ${sec} 秒查一次`);\n    } catch (err) {\n      toast(err.message);\n    }\n  });\n\n  /* ==================== Tab 2: 全城扫货 ==================== */\n  function renderScanDistricts() {\n    const cityObj = findCityObj($(\"#s-city\").value);\n    const wrap = $(\"#s-districts\");\n    state.scanSelectedDistricts.clear();\n    if (!cityObj || !cityObj.districts || !cityObj.districts.length) {\n      wrap.innerHTML = '<span style=\"font-size:12px;color:var(--ink-muted)\">全市门店</span>';\n      return;\n    }\n    wrap.innerHTML = [\n      `<button type=\"button\" class=\"district-chip active\" data-dist=\"__ALL__\">全市</button>`,\n      ...cityObj.districts.map(\n        (d) => `<button type=\"button\" class=\"district-chip\" data-dist=\"${esc(d.name)}\">${esc(d.name)}</button>`\n      ),\n    ].join(\"\");\n  }\n\n  $(\"#s-districts\").addEventListener(\"click\", (e) => {\n    const b = e.target.closest(\"button[data-dist]\");\n    if (!b) return;\n    const dist = b.dataset.dist;\n    if (dist === \"__ALL__\") state.scanSelectedDistricts.clear();\n    else if (state.scanSelectedDistricts.has(dist)) state.scanSelectedDistricts.delete(dist);\n    else state.scanSelectedDistricts.add(dist);\n\n    $$(\"#s-districts .district-chip\").forEach((chip) => {\n      const d = chip.dataset.dist;\n      chip.classList.toggle(\"active\", d === \"__ALL__\" ? state.scanSelectedDistricts.size === 0 : state.scanSelectedDistricts.has(d));\n    });\n  });\n\n  function renderScanSelectedProducts() {\n    $(\"#s-selected-products-wrap\").hidden = state.scanSelectedProducts.size === 0;\n    $(\"#s-selected-products\").innerHTML = Array.from(state.scanSelectedProducts.values())\n      .map(\n        (p) => `\n        <span class=\"chip\">\n          <span>${esc(p.name)} (#${p.id})</span>\n          <button type=\"button\" class=\"chip-remove\" data-rm-scan-prod=\"${p.id}\">&times;</button>\n        </span>`\n      )\n      .join(\"\");\n  }\n\n  $(\"#s-selected-products\").addEventListener(\"click\", (e) => {\n    const b = e.target.closest(\"button[data-rm-scan-prod]\");\n    if (!b) return;\n    state.scanSelectedProducts.delete(Number(b.dataset.rmScanProd));\n    renderScanSelectedProducts();\n  });\n\n  $(\"#btn-sample-menu\").addEventListener(\"click\", async () => {\n    const cityCode = $(\"#s-city\").value;\n    if (!cityCode) return;\n    const btn = $(\"#btn-sample-menu\");\n    btn.disabled = true;\n    try {\n      const data = await backend.getShops(cityCode, false);\n      const shops = data.shops || [];\n      const sample = shops.find((s) => s.is_open) || shops[0];\n      if (!sample) return toast(\"该城市暂无门店\");\n      openMenuSheet(sample);\n    } catch (err) {\n      toast(err.message);\n    } finally {\n      btn.disabled = false;\n    }\n  });\n\n  $(\"#btn-start-scan\").addEventListener(\"click\", async () => {\n    const cityCode = $(\"#s-city\").value;\n    const cityObj = findCityObj(cityCode);\n    const keywords = ($(\"#s-keywords\").value || \"\").trim();\n    const kind_filter = $(\"#s-kind\").value;\n    const product_ids = Array.from(state.scanSelectedProducts.keys());\n    if (!keywords && !product_ids.length && kind_filter === \"all\") {\n      return toast(\"请输入关键词，或选择“仅套餐 / 仅周边”分类\");\n    }\n    try {\n      const res = await backend.startScan({\n        province: $(\"#s-province\").value,\n        city_code: cityCode,\n        city_name: cityObj ? cityObj.name : cityCode,\n        districts: Array.from(state.scanSelectedDistricts),\n        only_open: $(\"#s-only-open\").checked,\n        keywords,\n        product_ids,\n        match_all: $(\"#s-match-all\").checked,\n        kind_filter,\n        concurrency: Number($(\"#s-concurrency\").value) || 4,\n        auto_repeat_sec: Number($(\"#s-repeat\").value) || 0,\n      });\n      state.scanState = res;\n      renderScanProgress();\n      renderScanResults();\n    } catch (err) {\n      toast(err.message);\n    }\n  });\n\n  $(\"#btn-stop-scan\").addEventListener(\"click\", async () => {\n    try {\n      state.scanState = await backend.stopScan();\n      renderScanProgress();\n    } catch (err) {\n      toast(err.message);\n    }\n  });\n\n  function renderScanProgress() {\n    const st = state.scanState;\n    if (!st) return;\n    const isRunning = st.status === \"running\";\n    const hasRepeat = Boolean(st.next_run_at);\n    $(\"#scan-running-dot\").hidden = !isRunning && !hasRepeat;\n    $(\"#btn-stop-scan\").hidden = !isRunning && !hasRepeat;\n    $(\"#btn-start-scan\").disabled = isRunning;\n\n    $(\"#scan-message\").textContent = st.message || \"就绪\";\n    $(\"#m-progress\").textContent = `${st.scanned || 0}/${st.total || 0}`;\n    $(\"#m-avail\").textContent = String(st.available_shops || 0);\n    $(\"#m-sold\").textContent = String(st.sold_out_shops || 0);\n    $(\"#m-elapsed\").textContent = `${Number(st.elapsed_sec || 0).toFixed(1)}s`;\n    const pct = st.total > 0 ? Math.min(100, Math.round((st.scanned / st.total) * 100)) : 0;\n    $(\"#scan-progress-fill\").style.width = `${pct}%`;\n    $(\"#btn-copy-results\").disabled = !(st.results && st.results.length);\n  }\n\n  function getFilteredScanRows() {\n    const rows = (state.scanState && state.scanState.results) || [];\n    const q = ($(\"#s-result-search\").value || \"\").trim().toLowerCase();\n    return rows.filter((r) => {\n      if (state.scanResultFilter === \"available\" && r.status !== \"available\") return false;\n      if (state.scanResultFilter === \"sold_out\" && r.status !== \"sold_out\") return false;\n      if (q) {\n        const itemsTxt = (r.matched_items || []).map((i) => i.name).join(\" \");\n        if (!`${r.shop_name} ${r.district} ${r.address} ${itemsTxt}`.toLowerCase().includes(q)) return false;\n      }\n      return true;\n    });\n  }\n\n  function renderScanResults() {\n    const listEl = $(\"#scan-results-list\");\n    const st = state.scanState;\n    const rows = getFilteredScanRows();\n\n    if (!rows.length) {\n      const msg =\n        st && st.status === \"running\"\n          ? \"正在扫描中，命中门店将实时显示...\"\n          : st && st.results && st.results.length\n            ? \"当前筛选下无门店，可切换“全部命中”查看\"\n            : \"尚未发现命中门店\";\n      listEl.innerHTML = `<div class=\"m-empty-compact\">${esc(msg)}</div>`;\n      return;\n    }\n\n    listEl.innerHTML = rows\n      .map((r) => {\n        const badge =\n          r.status === \"available\"\n            ? `<span class=\"badge badge-available\">有货 (${r.available_count})</span>`\n            : '<span class=\"badge badge-sold\">已售罄</span>';\n        const wait = r.is_open ? (r.expect_time != null ? `营业中 · 约${r.expect_time}分` : \"营业中\") : \"已打烊\";\n        const itemsHtml = (r.matched_items || [])\n          .map(\n            (it) => `\n            <span class=\"item-pill ${it.is_enable ? \"ok\" : \"sold\"}\">\n              <span>${esc(it.name)}</span>\n              ${it.price ? `<span>¥${esc(it.price)}</span>` : \"\"}\n              <span>${it.is_enable ? \"有货\" : \"售罄\"}</span>\n            </span>`\n          )\n          .join(\"\");\n\n        return `\n          <article class=\"m-card scan-res-card ${r.status === \"available\" ? \"has-available\" : \"\"}\">\n            <div class=\"scan-res-top\">\n              <div class=\"scan-res-name\">${esc(r.shop_name)}</div>\n              ${badge}\n            </div>\n            <div class=\"scan-res-meta\">${esc(r.district || \"\")} · ${esc(wait)}</div>\n            <div class=\"scan-res-meta\">${esc(r.address || \"\")}</div>\n            <div class=\"items-wrap\" style=\"margin-top:2px\">${itemsHtml}</div>\n            <div class=\"scan-res-actions\">\n              <button class=\"btn-ghost btn-xs\" data-scan-menu=\"${r.shop_id}\">看菜单</button>\n              <button class=\"btn-secondary btn-xs\" data-scan-watch=\"${r.shop_id}\">加入蹲守</button>\n            </div>\n          </article>`;\n      })\n      .join(\"\");\n  }\n\n  $(\"#scan-result-filter\").addEventListener(\"click\", (e) => {\n    const b = e.target.closest(\".m-seg-btn\");\n    if (!b) return;\n    state.scanResultFilter = b.dataset.filter;\n    $$(\"#scan-result-filter .m-seg-btn\").forEach((x) => x.classList.toggle(\"active\", x === b));\n    renderScanResults();\n  });\n  $(\"#s-result-search\").addEventListener(\"input\", renderScanResults);\n\n  $(\"#btn-copy-results\").addEventListener(\"click\", async () => {\n    const rows = getFilteredScanRows();\n    if (!rows.length) return toast(\"当前列表为空\");\n    const cityName = (state.scanState.config && state.scanState.config.city_name) || \"\";\n    const lines = [`【喜茶库存扫描 · ${cityName}】（共 ${rows.length} 家）`];\n    for (const r of rows) {\n      const items = (r.matched_items || [])\n        .filter((i) => state.scanResultFilter !== \"available\" || i.is_enable)\n        .map((i) => `${i.name}(${i.is_enable ? \"有货\" : \"售罄\"})`)\n        .join(\"、\");\n      lines.push(`- ${r.shop_name} [${r.district}]：${items}`);\n    }\n    try {\n      await backend.copyText(lines.join(\"\\n\"));\n      toast(`已复制 ${rows.length} 家门店清单到剪贴板`);\n    } catch {\n      toast(\"复制失败\");\n    }\n  });\n\n  $(\"#scan-results-list\").addEventListener(\"click\", async (e) => {\n    const menuBtn = e.target.closest(\"button[data-scan-menu]\");\n    if (menuBtn) {\n      const row = (state.scanState.results || []).find((r) => r.shop_id === Number(menuBtn.dataset.scanMenu));\n      if (row) {\n        openMenuSheet({\n          id: row.shop_id,\n          name: row.shop_name,\n          city: row.city,\n          city_code: row.city_code,\n          district: row.district,\n          address: row.address,\n        });\n      }\n      return;\n    }\n\n    const watchBtn = e.target.closest(\"button[data-scan-watch]\");\n    if (watchBtn) {\n      const row = (state.scanState.results || []).find((r) => r.shop_id === Number(watchBtn.dataset.scanWatch));\n      if (!row) return;\n      const cfg = (state.scanState && state.scanState.config) || {};\n      const matchedPids = (row.matched_items || []).map((i) => i.id);\n      const product_names = {};\n      (row.matched_items || []).forEach((i) => {\n        product_names[String(i.id)] = i.name;\n      });\n      try {\n        const res = await backend.createTask({\n          enabled: true,\n          interval_sec: 30,\n          shops: [\n            {\n              id: row.shop_id,\n              name: row.shop_name,\n              city: row.city,\n              city_code: row.city_code,\n              district: row.district,\n              address: row.address,\n            },\n          ],\n          product_ids: cfg.product_ids && cfg.product_ids.length ? cfg.product_ids : matchedPids.slice(0, 5),\n          product_names,\n          keywords: cfg.keywords || [],\n          match_all: Boolean(cfg.match_all),\n        });\n        state.tasks.set(res.task.id, res.task);\n        renderTasks();\n        toast(`已加入蹲守：${row.shop_name}`);\n      } catch (err) {\n        toast(err.message);\n      }\n    }\n  });\n\n  /* ==================== Tab 3: 变更记录 ==================== */\n  function renderEvents() {\n    const badge = $(\"#events-count-badge\");\n    const restockedCnt = state.events.filter((e) => e.kind === \"restocked\").length;\n    badge.textContent = String(restockedCnt);\n    badge.hidden = restockedCnt === 0;\n    $(\"#events-summary-text\").textContent = state.events.length ? `共 ${state.events.length} 条变更记录` : \"最近状态变更\";\n\n    const listEl = $(\"#events-list\");\n    if (!state.events.length) {\n      listEl.innerHTML = '<div class=\"m-empty-compact\">检测到“售罄/未上架 → 重新上架”或“有货 → 售罄”时将记录于此。</div>';\n      return;\n    }\n    listEl.innerHTML = state.events\n      .slice(0, 100)\n      .map(\n        (ev) => `\n        <article class=\"m-card event-card kind-${esc(ev.kind)}\">\n          <div class=\"event-top\">\n            <span class=\"event-shop\">${esc(ev.shop_name)}</span>\n            <span class=\"event-time mono-num\">${esc(ev.time || ev.short_time)}</span>\n          </div>\n          <div class=\"event-summary\">${esc(ev.summary)}</div>\n        </article>`\n      )\n      .join(\"\");\n  }\n\n  $(\"#btn-clear-events\").addEventListener(\"click\", async () => {\n    await backend.clearEvents();\n    state.events = [];\n    renderEvents();\n  });\n\n  /* ==================== 全屏门店实时菜单弹层 ==================== */\n  async function openMenuSheet(shop) {\n    state.drawerShop = shop;\n    state.drawerMenu = null;\n    $(\"#drawer-shop-name\").textContent = shop.name || `门店 ${shop.id}`;\n    $(\"#drawer-shop-meta\").textContent = `${shop.district || \"\"} ${shop.address || \"\"} · ID ${shop.id}`.trim();\n    $(\"#drawer-search\").value = \"\";\n    $(\"#drawer-body\").innerHTML = '<div class=\"m-empty-compact\">正在拉取实时菜单...</div>';\n    $(\"#menu-sheet\").hidden = false;\n\n    try {\n      state.drawerMenu = await backend.getShopMenu(shop.id);\n      renderMenuSheet();\n    } catch (err) {\n      $(\"#drawer-body\").innerHTML = `<div class=\"m-empty-compact\">${esc(err.message)}</div>`;\n    }\n  }\n\n  function closeMenuSheet() {\n    $(\"#menu-sheet\").hidden = true;\n  }\n\n  $(\"#btn-close-menu\").addEventListener(\"click\", closeMenuSheet);\n  $(\"#drawer-search\").addEventListener(\"input\", renderMenuSheet);\n  $(\"#drawer-filter\").addEventListener(\"click\", (e) => {\n    const b = e.target.closest(\".m-seg-btn\");\n    if (!b) return;\n    state.drawerFilter = b.dataset.filter;\n    $$(\"#drawer-filter .m-seg-btn\").forEach((x) => x.classList.toggle(\"active\", x === b));\n    renderMenuSheet();\n  });\n\n  function renderMenuSheet() {\n    if (!state.drawerMenu) return;\n    const q = ($(\"#drawer-search\").value || \"\").trim().toLowerCase();\n    const filter = state.drawerFilter;\n    const html = (state.drawerMenu.categories || [])\n      .map((cat) => {\n        const items = (cat.items || []).filter((it) => {\n          if (filter === \"available\" && !it.is_enable) return false;\n          if (filter === \"sold_out\" && it.is_enable) return false;\n          if (filter === \"special\" && ![\"combo\", \"merch\"].includes(it.kind)) return false;\n          if (q && !`${it.name} ${it.label} ${cat.name} ${it.id}`.toLowerCase().includes(q)) return false;\n          return true;\n        });\n        if (!items.length) return \"\";\n        return `\n          <div class=\"menu-cat\">\n            <div class=\"menu-cat-title\">${esc(cat.name)} (${items.length})</div>\n            ${items\n              .map(\n                (it) => `\n                <div class=\"menu-item-row\">\n                  <div class=\"menu-item-top\">\n                    <div class=\"menu-item-head\">\n                      <span class=\"menu-item-name\">${esc(it.name)}</span>\n                      ${it.label ? `<span class=\"badge badge-unlisted\">${esc(it.label)}</span>` : \"\"}\n                    </div>\n                    ${it.is_enable ? '<span class=\"badge badge-available\">有货</span>' : '<span class=\"badge badge-sold\">售罄</span>'}\n                  </div>\n                  <div class=\"menu-item-bottom\">\n                    <div class=\"menu-item-sub mono-num\">\n                      ${it.price ? `¥${esc(it.price)} · ` : \"\"}#${it.id}\n                      <button type=\"button\" class=\"btn-ghost btn-xs\" style=\"height:22px;padding:0 5px\" data-sku-detail=\"${it.id}\">查限购</button>\n                    </div>\n                    <div class=\"menu-item-actions\">\n                      <button type=\"button\" class=\"btn-secondary btn-xs\" data-pick-watch=\"${it.id}\" data-prod-name=\"${esc(it.name)}\">选为蹲守</button>\n                      <button type=\"button\" class=\"btn-ghost btn-xs\" data-pick-scan=\"${it.id}\" data-prod-name=\"${esc(it.name)}\">全城搜</button>\n                    </div>\n                  </div>\n                  <div class=\"sku-detail-line\" id=\"sku-detail-${it.id}\" hidden></div>\n                </div>`\n              )\n              .join(\"\")}\n          </div>`;\n      })\n      .filter(Boolean)\n      .join(\"\");\n    $(\"#drawer-body\").innerHTML = html || '<div class=\"m-empty-compact\">无匹配商品</div>';\n  }\n\n  $(\"#drawer-body\").addEventListener(\"click\", async (e) => {\n    const wBtn = e.target.closest(\"button[data-pick-watch]\");\n    if (wBtn) {\n      const pid = Number(wBtn.dataset.pickWatch);\n      const pname = wBtn.dataset.prodName;\n      state.watchSelectedProducts.set(pid, { id: pid, name: pname });\n      if (state.drawerShop && !state.watchSelectedShops.has(state.drawerShop.id)) {\n        state.watchSelectedShops.set(state.drawerShop.id, state.drawerShop);\n      }\n      renderWatchSelectedChips();\n      renderWatchShopPicker();\n      closeMenuSheet();\n      openCreateSheet();\n      toast(`已选商品：${pname}`);\n      return;\n    }\n\n    const sBtn = e.target.closest(\"button[data-pick-scan]\");\n    if (sBtn) {\n      const pid = Number(sBtn.dataset.pickScan);\n      const pname = sBtn.dataset.prodName;\n      state.scanSelectedProducts.clear();\n      state.scanSelectedProducts.set(pid, { id: pid, name: pname });\n      $(\"#s-keywords\").value = \"\";\n      $(\"#s-kind\").value = \"all\";\n      renderScanSelectedProducts();\n      closeMenuSheet();\n      closeCreateSheet();\n      switchTab(\"scan\");\n      toast(`已锁定全城搜索：${pname}`);\n      return;\n    }\n\n    const skuBtn = e.target.closest(\"button[data-sku-detail]\");\n    if (skuBtn && state.drawerShop) {\n      const pid = Number(skuBtn.dataset.skuDetail);\n      const line = $(`#sku-detail-${pid}`);\n      line.hidden = false;\n      line.textContent = \"查询中...\";\n      try {\n        const d = await backend.getProductDetail(state.drawerShop.id, pid);\n        const parts = (d.skus || []).map((sk) => `SKU ${sk.sku_id}: ${sk.is_enable ? \"可售\" : \"售罄\"}${sk.limit != null ? `，限购${sk.limit}` : \"\"}`);\n        line.textContent = parts.length ? `${parts.join(\"；\")} (${d.latency_ms}ms)` : \"无额外限购信息\";\n      } catch (err) {\n        line.textContent = err.message;\n      }\n    }\n  });\n\n  /* ==================== 实时事件接收（原生推流 / Web SSE） ==================== */\n  function handleIncomingEvent(type, data) {\n    if (type === \"task_update\") {\n      state.tasks.set(data.id, data);\n      renderTasks();\n    } else if (type === \"task_deleted\") {\n      state.tasks.delete(data.id);\n      renderTasks();\n    } else if (type === \"watch_event\") {\n      state.events.unshift(data);\n      if (state.events.length > 150) state.events.length = 150;\n      renderEvents();\n    } else if (type === \"events_cleared\") {\n      state.events = [];\n      renderEvents();\n    } else if (type === \"scan_progress\") {\n      state.scanState = { ...(state.scanState || {}), ...data };\n      renderScanProgress();\n    } else if (type === \"scan_reset\") {\n      state.scanState = { ...data, results: [] };\n      renderScanProgress();\n      renderScanResults();\n    } else if (type === \"scan_result\") {\n      if (!state.scanState) state.scanState = { results: [] };\n      state.scanState = { ...state.scanState, ...data.progress };\n      state.scanState.results = state.scanState.results || [];\n      state.scanState.results.push(data.row);\n      state.scanState.results.sort((a, b) => {\n        if (a.status !== b.status) return a.status === \"available\" ? -1 : 1;\n        return (a.expect_time ?? 999) - (b.expect_time ?? 999);\n      });\n      renderScanProgress();\n      renderScanResults();\n    } else if (type === \"scan_done\") {\n      state.scanState = { ...(state.scanState || {}), ...data };\n      renderScanProgress();\n      backend.getScanStatus().then((full) => {\n        state.scanState = full;\n        renderScanProgress();\n        renderScanResults();\n      }).catch(() => {});\n    }\n  }\n\n  window.__onNativeEvent = (type, payload) => handleIncomingEvent(type, payload);\n\n  function connectWebSSE() {\n    const es = new EventSource(\"/api/stream\");\n    [\"task_update\", \"task_deleted\", \"watch_event\", \"events_cleared\", \"scan_progress\", \"scan_reset\", \"scan_result\", \"scan_done\"].forEach((ev) => {\n      es.addEventListener(ev, (e) => handleIncomingEvent(ev, JSON.parse(e.data)));\n    });\n  }\n\n  /* ==================== 省市下拉联动 ==================== */\n  $(\"#w-province\").addEventListener(\"change\", () => {\n    const c = fillCities($(\"#w-city\"), $(\"#w-province\").value, null);\n    if (c) saveRegion(\"w\", $(\"#w-province\").value, c.city_code);\n    loadWatchCityShops(false);\n  });\n  $(\"#w-city\").addEventListener(\"change\", () => {\n    saveRegion(\"w\", $(\"#w-province\").value, $(\"#w-city\").value);\n    loadWatchCityShops(false);\n  });\n  $(\"#s-province\").addEventListener(\"change\", () => {\n    const c = fillCities($(\"#s-city\"), $(\"#s-province\").value, null);\n    if (c) saveRegion(\"s\", $(\"#s-province\").value, c.city_code);\n    renderScanDistricts();\n  });\n  $(\"#s-city\").addEventListener(\"change\", () => {\n    saveRegion(\"s\", $(\"#s-province\").value, $(\"#s-city\").value);\n    renderScanDistricts();\n  });\n\n  /* ==================== 启动初始化 ==================== */\n  async function boot() {\n    try {\n      const [areas, taskData, scanData, settings] = await Promise.all([\n        backend.getAreas(false),\n        backend.getTasks(),\n        backend.getScanStatus(),\n        backend.getSettings(),\n      ]);\n\n      state.areas = areas;\n      state.notifyEnabled = Boolean(settings && settings.notify_enabled);\n      if (settings && (settings.theme === \"dark\" || settings.theme === \"light\")) {\n        applyTheme(settings.theme, false);\n      }\n      renderNotifyToggle();\n\n      const wLast = loadRegion(\"w\");\n      fillProvinces($(\"#w-province\"), wLast.prov);\n      fillCities($(\"#w-city\"), $(\"#w-province\").value, wLast.city);\n\n      const sLast = loadRegion(\"s\");\n      fillProvinces($(\"#s-province\"), sLast.prov);\n      fillCities($(\"#s-city\"), $(\"#s-province\").value, sLast.city);\n      renderScanDistricts();\n\n      (taskData.tasks || []).forEach((t) => state.tasks.set(t.id, t));\n      state.events = taskData.events || [];\n      renderTasks();\n      renderEvents();\n\n      state.scanState = scanData;\n      renderScanProgress();\n      renderScanResults();\n\n      if (!isNative) connectWebSSE();\n    } catch (err) {\n      toast(`初始化失败：${err.message}`);\n    }\n  }\n\n  initTheme();\n  boot();\n})();\n\n  </script>\n</body>\n</html>\n";

const GO_BASE_URL = "https://go.heytea.com";

const APP_HEADERS = {
  Accept: "application/prs.heytea.v1+json",
  "Content-Type": "application/json",
  Client: "2",
  "X-client": "app",
  "X-version": "3.7.6",
  version: "3.7.6",
  "GTM-Zone": "Asia/Shanghai",
  "Accept-Language": "zh-CN",
  "User-Agent": "okhttp/4.12.0",
};

const WEAPP_HEADERS = {
  Accept: "application/prs.heytea.v1+json",
  "Content-Type": "application/json",
  client: "1",
  "gmt-zone": "+08:00",
  "x-client": "weapp",
  "x-version": "5.1.51",
  version: "5.1.51",
  "x-region-id": "10",
  region: "1",
  "User-Agent": "Mozilla/5.0",
};

const PROVINCE_PREFIX_MAP = {
  "11": "北京市", "12": "天津市", "13": "河北省", "14": "山西省", "15": "内蒙古自治区",
  "21": "辽宁省", "22": "吉林省", "23": "黑龙江省",
  "31": "上海市", "32": "江苏省", "33": "浙江省", "34": "安徽省", "35": "福建省", "36": "江西省", "37": "山东省",
  "41": "河南省", "42": "湖北省", "43": "湖南省", "44": "广东省", "45": "广西壮族自治区", "46": "海南省",
  "50": "重庆市", "51": "四川省", "52": "贵州省", "53": "云南省", "54": "西藏自治区",
  "61": "陕西省", "62": "甘肃省", "63": "青海省", "64": "宁夏回族自治区", "65": "新疆维吾尔自治区",
  "71": "台湾省", "81": "香港特别行政区", "82": "澳门特别行政区",
};
const PROVINCE_ORDER = Object.values(PROVINCE_PREFIX_MAP).concat(["其他地区"]);

function scheduleAfter(ms, fn) {
  const delayMs = Math.max(10, Math.round(Number(ms) || 10));
  if (typeof Timer !== "undefined") {
    const t = new Timer();
    t.timeInterval = delayMs;
    t.repeats = false;
    t.schedule(fn);
    return () => {
      try { t.invalidate(); } catch (_) {}
    };
  }
  const id = setTimeout(fn, delayMs);
  return () => clearTimeout(id);
}

function sleep(ms) {
  return new Promise((resolve) => scheduleAfter(ms, resolve));
}

function nowTime() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function nowFull() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${nowTime()}`;
}

function shortId(len = 8) {
  return Math.random().toString(16).slice(2, 2 + len).padEnd(len, "0");
}

function simpleHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function provinceFromCityCode(cityCode) {
  const s = String(cityCode || "");
  if (s.startsWith("156") && s.length >= 5) {
    return PROVINCE_PREFIX_MAP[s.slice(3, 5)] || "其他地区";
  }
  return "其他地区";
}

function classifyProductKind(item) {
  const ptype = Number(item.type || 0);
  const label = String(item.label || "").trim();
  const cat = String(item.category_name || "").trim();
  const name = String(item.name || "").trim();
  if (ptype === 201) return "notice";
  if (ptype === 6 || label.includes("套餐") || name.includes("套餐")) return "combo";
  if (ptype === 1 || label === "加料") return "topping";
  if (["周边", "小卡", "活动", "礼盒", "联名"].some((k) => label.includes(k) || cat.includes(k))) {
    return "merch";
  }
  return "drink";
}

function normalizeKeywords(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return Array.from(new Set(raw.map((x) => String(x || "").trim()).filter(Boolean)));
  }
  const parts = String(raw).replace(/，/g, ",").replace(/；/g, ",").replace(/;/g, ",").split(",");
  const out = [];
  for (const p of parts) {
    for (const sub of p.trim().split(/\s+/)) {
      if (sub.trim()) out.push(sub.trim());
    }
  }
  return Array.from(new Set(out));
}

function matchMenuItems(items, opts) {
  const pidSet = new Set((opts.productIds || []).map((x) => Number(x)));
  const kws = (opts.keywords || []).map((k) => k.toLowerCase()).filter(Boolean);
  const exKws = (opts.excludeKeywords || []).map((k) => k.toLowerCase()).filter(Boolean);
  const matchAll = Boolean(opts.matchAll);
  const kindFilter = opts.kindFilter || "all";

  const matched = [];
  for (const item of items || []) {
    const pid = Number(item.id);
    const kind = item.kind || "drink";
    if (pidSet.has(pid)) {
      matched.push(item);
      continue;
    }
    if (kind === "notice") continue;
    if (kindFilter !== "all" && kind !== kindFilter) continue;

    const hay = `${item.name || ""} ${item.label || ""} ${item.category_name || ""}`.toLowerCase();
    if (exKws.length && exKws.some((ex) => hay.includes(ex))) continue;

    if (kws.length) {
      const hit = matchAll ? kws.every((k) => hay.includes(k)) : kws.some((k) => hay.includes(k));
      if (hit) matched.push(item);
    } else if (kindFilter !== "all" && pidSet.size === 0) {
      matched.push(item);
    }
  }
  matched.sort((a, b) => {
    if (Boolean(a.is_enable) !== Boolean(b.is_enable)) return a.is_enable ? -1 : 1;
    const cmp = String(a.name || "").localeCompare(String(b.name || ""));
    return cmp !== 0 ? cmp : Number(a.id) - Number(b.id);
  });
  return matched;
}

class RateLimitError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function createStorage() {
  if (typeof FileManager !== "undefined") {
    try {
      const fm = FileManager.local();
      const root = fm.joinPath(fm.documentsDirectory(), "HeyTeaMonitor");
      const cacheDir = fm.joinPath(root, "static_menu_cache");
      if (!fm.fileExists(root)) fm.createDirectory(root, true);
      if (!fm.fileExists(cacheDir)) fm.createDirectory(cacheDir, true);
      return {
        readJson(name, fallback) {
          const p = fm.joinPath(root, name);
          if (!fm.fileExists(p)) return fallback;
          try { return JSON.parse(fm.readString(p)); } catch (_) { return fallback; }
        },
        writeJson(name, obj) {
          try { fm.writeString(fm.joinPath(root, name), JSON.stringify(obj)); } catch (_) {}
        },
        readCache(key) {
          const p = fm.joinPath(cacheDir, key + ".json");
          if (!fm.fileExists(p)) return null;
          try { return JSON.parse(fm.readString(p)); } catch (_) { return null; }
        },
        writeCache(key, obj) {
          try { fm.writeString(fm.joinPath(cacheDir, key + ".json"), JSON.stringify(obj)); } catch (_) {}
        },
      };
    } catch (_) {}
  }
  const mem = new Map();
  return {
    readJson(name, fallback) { return mem.has(name) ? mem.get(name) : fallback; },
    writeJson(name, obj) { mem.set(name, obj); },
    readCache(key) { return mem.get("cache:" + key) || null; },
    writeCache(key, obj) { mem.set("cache:" + key, obj); },
  };
}

const IS_SCRIPTABLE_HOST = typeof Script !== "undefined" && typeof WebView !== "undefined";

function withTimeout(promise, ms) {
  let cancel = null;
  const timeoutPromise = new Promise((_, reject) => {
    cancel = scheduleAfter(ms, () => reject(new Error("请求超时")));
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (cancel) cancel();
  });
}

async function httpRequestJson(method, url, headers, bodyObj) {
  const t0 = Date.now();
  if (IS_SCRIPTABLE_HOST && typeof Request !== "undefined") {
    const req = new Request(url);
    req.method = method;
    req.headers = headers || {};
    if (bodyObj !== undefined && bodyObj !== null && method === "POST") {
      req.body = typeof bodyObj === "string" ? bodyObj : JSON.stringify(bodyObj);
    }
    const text = await withTimeout(req.loadString(), 15000);
    const latencyMs = Date.now() - t0;
    const status = (req.response && req.response.statusCode) || 200;
    if (status === 403 || status === 429) {
      throw new RateLimitError(status, `触发接口限流 (HTTP ${status})`);
    }
    if (status >= 400) throw new Error(`接口返回 HTTP ${status}`);
    return { json: JSON.parse(text), latencyMs };
  }
  const resp = await withTimeout(
    fetch(url, {
      method,
      headers: headers || {},
      body: bodyObj !== undefined && bodyObj !== null && method === "POST" ? JSON.stringify(bodyObj) : undefined,
    }),
    15000
  );
  const latencyMs = Date.now() - t0;
  if (resp.status === 403 || resp.status === 429) {
    throw new RateLimitError(resp.status, `触发接口限流 (HTTP ${resp.status})`);
  }
  if (!resp.ok) throw new Error(`接口返回 HTTP ${resp.status}`);
  return { json: await resp.json(), latencyMs };
}

function createEngine(onEvent) {
  const storage = createStorage();
  let areasCache = null;
  let areasCachedAt = 0;
  const shopsCache = new Map();
  const staticMenus = new Map();
  const staticInflight = new Map();

  const settings = storage.readJson("settings.json", { notify_enabled: true, theme: "light" });
  const persisted = storage.readJson("tasks.json", { tasks: [], events: [] });
  const tasks = new Map();
  for (const t of persisted.tasks || []) {
    const copy = Object.assign({}, t, { enabled: false, backoff_sec: 0, last_error: null });
    copy.shop_states = copy.shop_states || {};
    tasks.set(copy.id, copy);
  }
  let events = (persisted.events || []).slice(0, 150);

  const taskStopFns = new Map();
  let scanStopFlag = false;
  let scanRepeatCancel = null;

  function makeIdleScan() {
    return {
      scan_id: null,
      status: "idle",
      config: null,
      total: 0,
      scanned: 0,
      available_shops: 0,
      sold_out_shops: 0,
      error_count: 0,
      rate_limited: false,
      elapsed_sec: 0,
      next_run_at: null,
      message: "选择城市与关键词后开始扫描",
      results: [],
    };
  }
  let scanState = makeIdleScan();

  function emit(type, data) {
    if (onEvent) {
      try { onEvent(type, data); } catch (_) {}
    }
  }

  function persistTasks() {
    storage.writeJson("tasks.json", {
      tasks: Array.from(tasks.values()),
      events: events.slice(0, 150),
    });
  }

  async function postNotification(title, body) {
    if (!settings.notify_enabled) return;
    if (typeof Notification !== "undefined") {
      try {
        const n = new Notification();
        n.title = title;
        n.body = body;
        n.sound = "default";
        await n.schedule();
      } catch (_) {}
    }
  }

  async function getAreas(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && areasCache && now - areasCachedAt < 3600000) return areasCache;
    const url = `${GO_BASE_URL}/api/service-sale/vip/openapi/area/include-country?include_country=1`;
    const { json } = await httpRequestJson("GET", url, APP_HEADERS);
    if (json.code !== 0) throw new Error(`获取地区列表失败: ${json.message}`);
    const cn = (json.data || []).find((c) => String(c.code) === "156");
    if (!cn) throw new Error("未找到中国区城市列表");

    const provMap = new Map();
    let totalCities = 0;
    for (const c of cn.city || []) {
      const cityCode = String(c.city_code || "").trim();
      const cityName = String(c.name || "").trim();
      if (!cityCode || !cityName) continue;
      const prov = provinceFromCityCode(cityCode);
      const districts = (c.district || [])
        .filter((d) => d && d.name)
        .map((d) => ({ code: String(d.code || ""), name: String(d.name).trim() }));
      const obj = { city_code: cityCode, name: cityName, province: prov, districts };
      if (!provMap.has(prov)) provMap.set(prov, []);
      provMap.get(prov).push(obj);
      totalCities++;
    }
    const provinces = [];
    for (const p of PROVINCE_ORDER) {
      if (provMap.has(p)) provinces.push({ name: p, cities: provMap.get(p) });
    }
    areasCache = { total_cities: totalCities, provinces, fetched_at: Math.floor(now / 1000) };
    areasCachedAt = now;
    return areasCache;
  }

  async function getShops(cityCode, forceRefresh = false) {
    const now = Date.now();
    const cached = shopsCache.get(cityCode);
    if (!forceRefresh && cached && now - cached.ts < 60000) {
      return { city_code: cityCode, shops: cached.shops };
    }
    const url = `${GO_BASE_URL}/api/service-smc/grayapi/shop-list`;
    const { json } = await httpRequestJson("POST", url, APP_HEADERS, {
      country_code: "156",
      city_code: cityCode,
      district_code: "",
      user_location: "",
    });
    if (json.code !== 0) throw new Error(`获取门店失败: ${json.message}`);
    const shops = (json.data || [])
      .filter((s) => s && s.id != null)
      .map((s) => ({
        id: Number(s.id),
        name: String(s.name || `门店 ${s.id}`).trim(),
        province: String(s.province || provinceFromCityCode(cityCode)).trim(),
        city: String(s.city || "").trim(),
        city_code: String(s.city_code || cityCode),
        district: String(s.district || "").trim(),
        address: String(s.address || "").trim(),
        is_open: Boolean(s.is_open),
        can_buy: Boolean(s.can_buy),
        expect_time: s.expect_time != null ? Number(s.expect_time) : null,
        making_cups: s.making_cups_count != null ? Number(s.making_cups_count) : null,
      }));
    shopsCache.set(cityCode, { ts: now, shops });
    return { city_code: cityCode, shops };
  }

  async function getStaticMenu(url) {
    if (!url) return { url: "", categories: [], products: {} };
    if (staticMenus.has(url)) return staticMenus.get(url);
    if (staticInflight.has(url)) return staticInflight.get(url);

    const p = (async () => {
      const key = simpleHash(url);
      const disk = storage.readCache(key);
      if (disk && disk.url === url && disk.products) {
        staticMenus.set(url, disk);
        return disk;
      }
      const { json } = await httpRequestJson("GET", url, { "User-Agent": "okhttp/4.12.0" });
      const categories = [];
      const products = {};
      for (const cat of json.categories || []) {
        const catId = Number(cat.id || 0);
        const catName = String(cat.name || "").trim();
        const pids = [];
        for (const prod of cat.products || []) {
          if (prod.id == null) continue;
          const pid = Number(prod.id);
          pids.push(pid);
          if (!products[pid]) {
            const item = {
              id: pid,
              name: String(prod.name || `商品 ${pid}`).trim(),
              category_id: catId,
              category_name: catName,
              label: String(prod.label || "").trim(),
              type: Number(prod.type || 0),
              price: prod.price != null ? String(prod.price) : "",
            };
            item.kind = classifyProductKind(item);
            products[pid] = item;
          }
        }
        categories.push({ id: catId, name: catName, product_ids: pids });
      }
      const data = { url, categories, products };
      staticMenus.set(url, data);
      storage.writeCache(key, data);
      return data;
    })();

    staticInflight.set(url, p);
    try {
      return await p;
    } finally {
      staticInflight.delete(url);
    }
  }

  async function getShopMenu(shopId) {
    const sid = Number(shopId);
    const url = `${GO_BASE_URL}/api/service-menu/grayapi/dynamic/menu/shop?shopId=${sid}`;
    const { json, latencyMs } = await httpRequestJson("POST", url, APP_HEADERS, { shopId: sid });
    if (json.code !== 0) throw new Error(`获取门店 ${sid} 菜单失败: ${json.message}`);
    const data = json.data || {};
    const dynProds = (data.dynamic_menu && data.dynamic_menu.products) || {};
    const staticUrl = data.static_menu || "";
    const stData = await getStaticMenu(staticUrl);

    const mergedById = {};
    for (const [k, v] of Object.entries(dynProds)) {
      const pid = Number(k);
      if (!Number.isFinite(pid) || !v) continue;
      const base = stData.products[pid];
      const enabled = Boolean(v.is_enable);
      mergedById[pid] = base
        ? Object.assign({}, base, { is_enable: enabled, status: enabled ? "available" : "sold_out" })
        : {
            id: pid,
            name: `未命名商品 #${pid}`,
            category_id: 0,
            category_name: "其他",
            label: "",
            type: 0,
            price: "",
            kind: "drink",
            is_enable: enabled,
            status: enabled ? "available" : "sold_out",
          };
    }

    const categoriesOut = [];
    const placed = new Set();
    for (const cat of stData.categories || []) {
      const items = [];
      for (const pid of cat.product_ids || []) {
        const it = mergedById[pid];
        if (it && it.kind !== "notice") {
          items.push(it);
          placed.add(pid);
        }
      }
      if (items.length) categoriesOut.push({ id: cat.id, name: cat.name, items });
    }

    const extra = [];
    const flatItems = [];
    for (const [pidStr, it] of Object.entries(mergedById)) {
      if (it.kind === "notice") continue;
      flatItems.push(it);
      if (!placed.has(Number(pidStr))) extra.push(it);
    }
    if (extra.length) categoriesOut.push({ id: 0, name: "其他", items: extra });

    return {
      shop_id: sid,
      timestamp: data.timestamp || 0,
      version: (data.dynamic_menu && data.dynamic_menu.version) || 0,
      latency_ms: latencyMs,
      categories: categoriesOut,
      items: flatItems,
      total_items: flatItems.length,
    };
  }

  async function getProductDetail(shopId, productId) {
    const sid = Number(shopId);
    const pid = Number(productId);
    const url = `${GO_BASE_URL}/api/service-product-bff/grayapi/bff/mini/dynamic/product-info`;
    const { json, latencyMs } = await httpRequestJson("POST", url, WEAPP_HEADERS, {
      shopId: sid,
      productId: pid,
      productDetailActivity: {
        freightAmount: 0,
        shopBusinessIs: 0,
        shopId: String(sid),
        takeawayIs: 0,
        spellOrderIs: 0,
        isStudentMember: false,
        level: 0,
        productId: String(pid),
        scene: "1027",
      },
    });
    if (json.code !== 0) throw new Error(`获取商品详情失败: ${json.message}`);
    const p0 = (((json.data || {}).productInfo || {}).products || [])[0] || {};
    const skus = [];
    for (const [skuId, sv] of Object.entries(p0.skus || {})) {
      if (!sv) continue;
      const item = { sku_id: skuId, is_enable: sv.is_enable === 1 || sv.is_enable === true };
      if (sv.limit != null) item.limit = sv.limit;
      skus.push(item);
    }
    return { shop_id: sid, product_id: pid, latency_ms: latencyMs, skus };
  }

  function recordEvent(task, shop, kind, summary) {
    const ev = {
      id: shortId(10),
      time: nowFull(),
      short_time: nowTime(),
      task_id: task.id,
      task_name: task.name,
      shop_id: shop.id,
      shop_name: shop.name,
      kind,
      summary,
    };
    events.unshift(ev);
    if (events.length > 150) events.length = 150;
    emit("watch_event", ev);
    if (kind === "restocked") {
      postNotification(`喜茶有货：${shop.name}`, summary);
    }
  }

  async function pollTaskOnce(task) {
    const shops = task.shops || [];
    if (!shops.length) return;
    let rateLimited = false;
    let lastErr = null;
    let eventsAdded = false;

    await Promise.all(
      shops.map(async (shop) => {
        const sidKey = String(shop.id);
        const prev = task.shop_states[sidKey];
        try {
          const full = await getShopMenu(shop.id);
          const matched = matchMenuItems(full.items, {
            productIds: task.product_ids,
            keywords: task.keywords,
            excludeKeywords: task.exclude_keywords,
            matchAll: task.match_all,
            kindFilter: "all",
          });
          const avail = matched.filter((m) => m.is_enable);
          const sold = matched.filter((m) => !m.is_enable);
          const newStatus = avail.length ? "available" : sold.length ? "sold_out" : "unlisted";
          const newAvailIds = avail.map((m) => m.id);
          const prevStatus = prev ? prev.status : null;
          const prevAvailSet = new Set((prev && prev.available_ids) || []);

          task.shop_states[sidKey] = {
            shop_id: shop.id,
            shop_name: shop.name,
            status: newStatus,
            available_count: avail.length,
            sold_out_count: sold.length,
            available_ids: newAvailIds,
            matched_items: matched.map((m) => ({
              id: m.id,
              name: m.name,
              price: m.price || "",
              label: m.label || "",
              is_enable: Boolean(m.is_enable),
            })),
            latency_ms: full.latency_ms,
            updated_at: nowTime(),
            error: null,
          };

          if (prev && prevStatus && prevStatus !== "error") {
            const newly = avail.filter((m) => !prevAvailSet.has(m.id));
            if (newly.length) {
              const origin = prevStatus === "unlisted" ? "未上架" : "已售罄";
              const names = newly.slice(0, 4).map((m) => m.name).join("、");
              recordEvent(task, shop, "restocked", `重新上架/补货：${names}（原状态：${origin}）`);
              eventsAdded = true;
            } else if (prevStatus === "available" && (newStatus === "sold_out" || newStatus === "unlisted")) {
              recordEvent(task, shop, "sold_out", `目标商品变为${newStatus === "sold_out" ? "已售罄" : "已下架"}`);
              eventsAdded = true;
            } else if (prevStatus === "unlisted" && newStatus === "sold_out") {
              const names = sold.slice(0, 4).map((m) => m.name).join("、");
              recordEvent(task, shop, "listed_sold_out", `商品已上架但暂为售罄：${names}`);
              eventsAdded = true;
            }
          }
        } catch (err) {
          if (err instanceof RateLimitError) rateLimited = true;
          lastErr = err.message || String(err);
          task.shop_states[sidKey] = Object.assign({}, prev || {}, {
            shop_id: shop.id,
            shop_name: shop.name,
            status: (prev && prev.status) || "error",
            error: lastErr,
            updated_at: nowTime(),
          });
        }
      })
    );

    task.check_count = Number(task.check_count || 0) + 1;
    task.last_check_at = nowTime();
    if (rateLimited) {
      const base = Math.max(10, Number(task.interval_sec || 30) * 2);
      task.backoff_sec = Math.min(300, task.backoff_sec > 0 ? task.backoff_sec * 2 : base);
      task.error_count = Number(task.error_count || 0) + 1;
      task.last_error = lastErr;
      recordEvent(task, shops[0], "error", `${lastErr}，已降速至 ${Math.round(task.backoff_sec)} 秒/次`);
      eventsAdded = true;
    } else if (lastErr) {
      task.error_count = Number(task.error_count || 0) + 1;
      task.last_error = lastErr;
    } else {
      task.backoff_sec = 0;
      task.last_error = null;
    }

    if (eventsAdded || task.check_count % 10 === 1) persistTasks();
    emit("task_update", task);
  }

  function stopTaskRunner(tid) {
    const cancel = taskStopFns.get(tid);
    if (cancel) {
      taskStopFns.delete(tid);
      cancel();
    }
  }

  function startTaskRunner(tid) {
    stopTaskRunner(tid);
    let stopped = false;
    let cancelSleep = null;
    taskStopFns.set(tid, () => {
      stopped = true;
      if (cancelSleep) cancelSleep();
    });

    (async () => {
      while (!stopped) {
        const task = tasks.get(tid);
        if (!task || !task.enabled) break;
        await pollTaskOnce(task);
        if (stopped) break;
        const t2 = tasks.get(tid);
        if (!t2 || !t2.enabled) break;
        const waitSec = Math.max(1, Number(t2.backoff_sec || 0) || Number(t2.interval_sec || 30));
        await new Promise((resolve) => {
          cancelSleep = scheduleAfter(waitSec * 1000, () => {
            cancelSleep = null;
            resolve();
          });
        });
      }
    })();
  }

  function progressOnly() {
    const out = Object.assign({}, scanState);
    delete out.results;
    return out;
  }

  async function stopScan() {
    scanStopFlag = true;
    if (scanRepeatCancel) {
      scanRepeatCancel();
      scanRepeatCancel = null;
    }
    if (scanState.status === "running" || scanState.next_run_at) {
      scanState.status = "stopped";
      scanState.next_run_at = null;
      scanState.message = `已手动停止（已扫 ${scanState.scanned}/${scanState.total} 家）`;
      emit("scan_done", progressOnly());
    }
    return scanState;
  }

  async function startScan(req) {
    const cityCode = String(req.city_code || "").trim();
    if (!cityCode) throw new Error("请选择目标城市");
    const keywords = normalizeKeywords(req.keywords);
    const excludeKeywords = normalizeKeywords(req.exclude_keywords);
    const productIds = (req.product_ids || []).map((x) => Number(x));
    const kindFilter = String(req.kind_filter || "all");
    if (!keywords.length && !productIds.length && kindFilter === "all") {
      throw new Error("请输入关键词或选择“套餐/周边”分类");
    }

    await stopScan();
    scanStopFlag = false;

    const concurrency = Math.max(1, Math.min(8, Number(req.concurrency || 4)));
    let autoRepeat = Math.max(0, Number(req.auto_repeat_sec || 0));
    if (autoRepeat > 0 && autoRepeat < 60) autoRepeat = 60;
    const districts = new Set((req.districts || []).map((d) => String(d).trim()).filter(Boolean));
    const onlyOpen = req.only_open !== false;
    const matchAll = Boolean(req.match_all);
    const cityName = String(req.city_name || cityCode);

    const cfg = {
      province: String(req.province || ""),
      city_code: cityCode,
      city_name: cityName,
      only_open: onlyOpen,
      keywords,
      exclude_keywords: excludeKeywords,
      product_ids: productIds,
      match_all: matchAll,
      kind_filter: kindFilter,
      concurrency,
      auto_repeat_sec: autoRepeat,
    };

    scanState = Object.assign(makeIdleScan(), {
      scan_id: shortId(8),
      status: "running",
      config: cfg,
      message: "正在拉取城市最新门店列表...",
    });
    emit("scan_progress", progressOnly());

    const runSingle = async () => {
      const t0 = Date.now();
      let allShops = [];
      try {
        allShops = (await getShops(cityCode, true)).shops || [];
      } catch (err) {
        scanState.status = "error";
        scanState.message = `获取门店失败: ${err.message}`;
        emit("scan_done", progressOnly());
        return;
      }

      const targets = allShops.filter((s) => {
        if (districts.size && !districts.has(s.district)) return false;
        if (onlyOpen && !s.is_open) return false;
        return true;
      });

      scanState.total = targets.length;
      scanState.message = `共 ${targets.length} 家目标门店（全市 ${allShops.length} 家），扫描中...`;
      emit("scan_progress", progressOnly());

      if (!targets.length) {
        scanState.status = "completed";
        scanState.message = "所选范围内暂无营业门店";
        emit("scan_done", progressOnly());
        return;
      }

      let cursor = 0;
      let consecutiveRl = 0;
      let abortRl = false;

      const worker = async () => {
        while (!scanStopFlag && !abortRl) {
          const idx = cursor++;
          if (idx >= targets.length) break;
          const shop = targets[idx];
          await sleep(30 + Math.floor(Math.random() * 60));
          if (scanStopFlag || abortRl) break;

          let full = null;
          try {
            full = await getShopMenu(shop.id);
            consecutiveRl = 0;
          } catch (err) {
            if (err instanceof RateLimitError) {
              consecutiveRl++;
              scanState.rate_limited = true;
              await sleep(2500);
              try {
                full = await getShopMenu(shop.id);
                consecutiveRl = 0;
              } catch (_) {
                if (consecutiveRl >= 4) abortRl = true;
              }
            }
          }
          if (scanStopFlag) break;
          const elapsed = Math.round((Date.now() - t0) / 100) / 10;
          scanState.scanned++;
          scanState.elapsed_sec = elapsed;

          if (!full) {
            scanState.error_count++;
            emit("scan_progress", progressOnly());
            continue;
          }

          const matched = matchMenuItems(full.items, {
            productIds,
            keywords,
            excludeKeywords,
            matchAll,
            kindFilter,
          });
          if (matched.length) {
            const availCnt = matched.filter((m) => m.is_enable).length;
            const soldCnt = matched.length - availCnt;
            const hasAvail = availCnt > 0;
            if (hasAvail) scanState.available_shops++;
            else scanState.sold_out_shops++;

            const row = {
              shop_id: shop.id,
              shop_name: shop.name,
              city: shop.city || cityName,
              city_code: shop.city_code || cityCode,
              district: shop.district || "",
              address: shop.address || "",
              is_open: shop.is_open,
              expect_time: shop.expect_time,
              status: hasAvail ? "available" : "sold_out",
              available_count: availCnt,
              sold_out_count: soldCnt,
              matched_items: matched.map((m) => ({
                id: m.id,
                name: m.name,
                price: m.price || "",
                label: m.label || "",
                is_enable: Boolean(m.is_enable),
              })),
            };
            scanState.results.push(row);
            emit("scan_result", { row, progress: progressOnly() });
          } else if (scanState.scanned % 3 === 0 || scanState.scanned === scanState.total) {
            emit("scan_progress", progressOnly());
          }
        }
      };

      await Promise.all(Array.from({ length: Math.min(concurrency, targets.length) }, () => worker()));
      if (scanStopFlag) return;

      scanState.results.sort((a, b) => {
        if (a.status !== b.status) return a.status === "available" ? -1 : 1;
        const dc = String(a.district || "").localeCompare(String(b.district || ""));
        if (dc !== 0) return dc;
        return (a.expect_time ?? 999) - (b.expect_time ?? 999);
      });
      scanState.elapsed_sec = Math.round((Date.now() - t0) / 100) / 10;
      if (abortRl) {
        scanState.status = "error";
        scanState.message = "触发多次限流已自动中止（请稍后降低并发重试）";
      } else {
        scanState.status = "completed";
        scanState.message = `扫描完成，用时 ${scanState.elapsed_sec}s：${scanState.available_shops} 家有货，${scanState.sold_out_shops} 家售罄`;
      }
      emit("scan_done", progressOnly());
    };

    (async () => {
      while (!scanStopFlag) {
        await runSingle();
        if (scanStopFlag || autoRepeat <= 0 || scanState.status !== "completed") break;
        const nextD = new Date(Date.now() + autoRepeat * 1000);
        const p = (n) => String(n).padStart(2, "0");
        scanState.next_run_at = `${p(nextD.getHours())}:${p(nextD.getMinutes())}:${p(nextD.getSeconds())}`;
        scanState.message = `本轮完成，将于 ${scanState.next_run_at} 自动复扫`;
        emit("scan_done", progressOnly());
        await new Promise((resolve) => {
          scanRepeatCancel = scheduleAfter(autoRepeat * 1000, () => {
            scanRepeatCancel = null;
            resolve();
          });
        });
        if (scanStopFlag) break;
        scanState = Object.assign(makeIdleScan(), {
          scan_id: shortId(8),
          status: "running",
          config: cfg,
          message: "开始新一轮全城复扫...",
        });
        emit("scan_reset", progressOnly());
      }
    })();

    return scanState;
  }

  async function dispatch(action, params = {}) {
    switch (action) {
      case "getAreas":
        return getAreas(Boolean(params.refresh));
      case "getShops":
        return getShops(String(params.city_code || ""), Boolean(params.refresh));
      case "getShopMenu":
        return getShopMenu(params.shop_id);
      case "getProductDetail":
        return getProductDetail(params.shop_id, params.product_id);
      case "getTasks":
        return {
          tasks: Array.from(tasks.values()).sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || ""))),
          events: events.slice(0, 100),
        };
      case "createTask": {
        const shops = params.shops || [];
        if (!shops.length) throw new Error("请至少选择一家门店");
        const pids = (params.product_ids || []).map((x) => Number(x));
        const kws = normalizeKeywords(params.keywords);
        const exKws = normalizeKeywords(params.exclude_keywords);
        if (!pids.length && !kws.length) throw new Error("请至少选择一个商品或输入关键词");
        const pNames = params.product_names || {};
        let name = String(params.name || "").trim();
        if (!name) {
          const shopPart = shops.length === 1 ? shops[0].name : `${shops[0].name} 等${shops.length}家`;
          const targets = Object.values(pNames).slice(0, 2).concat(kws.slice(0, 2));
          name = `${shopPart} · ${targets.length ? targets.join(" / ") : "商品#" + pids[0]}`;
        }
        const task = {
          id: shortId(8),
          name,
          enabled: params.enabled !== false,
          interval_sec: Math.max(1, Math.min(3600, Number(params.interval_sec || 30))),
          shops,
          product_ids: pids,
          product_names: pNames,
          keywords: kws,
          exclude_keywords: exKws,
          match_all: Boolean(params.match_all),
          backoff_sec: 0,
          check_count: 0,
          error_count: 0,
          last_check_at: null,
          last_error: null,
          shop_states: {},
          created_at: nowFull(),
        };
        tasks.set(task.id, task);
        persistTasks();
        if (task.enabled) startTaskRunner(task.id);
        emit("task_update", task);
        return { task };
      }
      case "patchTask": {
        const task = tasks.get(params.id);
        if (!task) throw new Error("任务不存在");
        let restart = false;
        if (params.name != null && String(params.name).trim()) task.name = String(params.name).trim();
        if (params.interval_sec != null) {
          task.interval_sec = Math.max(1, Math.min(3600, Number(params.interval_sec)));
          if (task.enabled) restart = true;
        }
        if (params.enabled != null) {
          task.enabled = Boolean(params.enabled);
          if (task.enabled) {
            task.backoff_sec = 0;
            task.last_error = null;
            restart = true;
          } else {
            stopTaskRunner(task.id);
            restart = false;
          }
        }
        if (restart) startTaskRunner(task.id);
        persistTasks();
        emit("task_update", task);
        return { task };
      }
      case "checkTaskNow": {
        const task = tasks.get(params.id);
        if (!task) throw new Error("任务不存在");
        await pollTaskOnce(task);
        return { task };
      }
      case "deleteTask":
        stopTaskRunner(params.id);
        tasks.delete(params.id);
        persistTasks();
        emit("task_deleted", { id: params.id });
        return { ok: true };
      case "clearEvents":
        events = [];
        persistTasks();
        emit("events_cleared", {});
        return { ok: true };
      case "getScanStatus":
        return scanState;
      case "startScan":
        return startScan(params);
      case "stopScan":
        return stopScan();
      case "getSettings":
        return {
          notify_enabled: Boolean(settings.notify_enabled),
          theme: settings.theme === "dark" ? "dark" : "light",
        };
      case "setNotifyEnabled":
        settings.notify_enabled = Boolean(params.enabled);
        storage.writeJson("settings.json", settings);
        return { notify_enabled: settings.notify_enabled };
      case "setTheme":
        settings.theme = params.theme === "dark" ? "dark" : "light";
        storage.writeJson("settings.json", settings);
        return { theme: settings.theme };
      case "copyText":
        if (typeof Pasteboard !== "undefined") Pasteboard.copyString(String(params.text || ""));
        return { ok: true };
      default:
        throw new Error(`未知操作: ${action}`);
    }
  }

  function shutdown() {
    for (const tid of Array.from(taskStopFns.keys())) stopTaskRunner(tid);
    stopScan();
    persistTasks();
  }

  return { dispatch, shutdown };
}

function safeJsonForEval(obj) {
  return JSON.stringify(obj == null ? {} : obj)
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

async function runScriptableApp() {
  const wv = new WebView();
  let alive = true;
  let evalChain = Promise.resolve();

  function safeEval(js) {
    if (!alive) return Promise.resolve(null);
    evalChain = evalChain
      .then(() => (alive ? wv.evaluateJavaScript(js, false) : null))
      .catch(() => null);
    return evalChain;
  }

  const engine = createEngine((type, data) => {
    if (!alive) return;
    const js = `if(window.__onNativeEvent){window.__onNativeEvent(${JSON.stringify(type)},${safeJsonForEval(data)});}"ok";`;
    safeEval(js);
  });

  let draining = false;
  let drainAgain = false;
  async function drainOutbox() {
    if (!alive) return;
    if (draining) {
      drainAgain = true;
      return;
    }
    draining = true;
    try {
      do {
        drainAgain = false;
        const raw = await safeEval(
          "(function(){var q=window.__bridgeOutbox||[];if(!q.length)return '';window.__bridgeOutbox=[];return JSON.stringify(q);})()"
        );
        if (!raw) break;
        let batch = [];
        try { batch = JSON.parse(raw); } catch (_) { batch = []; }
        if (!batch.length) break;
        for (const item of batch) {
          engine
            .dispatch(item.action, item.params || {})
            .then((res) => {
              if (!alive) return;
              return safeEval(
                `if(window.__onNativeResponse){window.__onNativeResponse(${item.id},true,${safeJsonForEval(res)});}"ok";`
              );
            })
            .catch((err) => {
              if (!alive) return;
              const payload = { error: (err && err.message) || String(err) };
              return safeEval(
                `if(window.__onNativeResponse){window.__onNativeResponse(${item.id},false,${safeJsonForEval(payload)});}"ok";`
              );
            });
        }
      } while (alive && drainAgain);
    } finally {
      draining = false;
    }
  }

  let pumpCancel = null;
  function schedulePump(delayMs) {
    if (!alive) return;
    pumpCancel = scheduleAfter(delayMs, async () => {
      if (!alive) return;
      await drainOutbox();
      if (alive) schedulePump(150);
    });
  }

  try {
    // Load clean HTML with zero navigation interception so WKWebView never cancels rendering
    await wv.loadHTML(INLINE_HTML);
    // Present standard sheet (avoids iOS 17/18 fullscreen modal black-screen bug) then start bridge pump
    const presentation = wv.present(false);
    schedulePump(150);
    await presentation;
  } catch (err) {
    if (typeof Alert !== "undefined") {
      const a = new Alert();
      a.title = "页面启动失败";
      a.message = String((err && err.message) || err);
      a.addAction("确定");
      await a.present();
    }
    throw err;
  } finally {
    alive = false;
    if (pumpCancel) pumpCancel();
    engine.shutdown();
    if (typeof Script !== "undefined" && typeof Script.complete === "function") {
      Script.complete();
    }
  }
}

if (IS_SCRIPTABLE_HOST) {
  await runScriptableApp();
} else if (typeof module !== "undefined" && module.exports) {
  module.exports = { createEngine, INLINE_HTML, runScriptableApp };
}
