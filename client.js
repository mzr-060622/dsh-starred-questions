window.__ModuleLoader__.load({
  id: 'dsh-starred-questions',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    const h = React.createElement
    const { useState, useEffect, useRef, useCallback, useId, useSyncExternalStore } = React
    const createPortal = typeof ReactDOM.createPortal === 'function'
      ? ReactDOM.createPortal.bind(ReactDOM)
      : (ReactDOM.default !== null && ReactDOM.default !== undefined && typeof ReactDOM.default.createPortal === 'function'
        ? ReactDOM.default.createPortal.bind(ReactDOM.default)
        : null)

    const NS = 'starred-questions'
    const API_PATH = '/dsh-starred-questions/bookmarks'
    const EMPTY_ITEMS = Object.freeze([])
    const EMPTY_STATE = Object.freeze({ status: 'idle', items: EMPTY_ITEMS, loaded: false })

    const MARKERS = Object.freeze([
      { id: 'important', label: 'marker.important', color: 'var(--dsw-alias-state-warn-primary)' },
      { id: 'question', label: 'marker.question', color: 'var(--dsw-alias-brand-primary)' },
      { id: 'urgent', label: 'marker.urgent', color: 'var(--dsw-alias-state-error-primary)' },
      { id: 'resolved', label: 'marker.resolved', color: 'var(--dsw-alias-state-success-primary)' },
      { id: 'later', label: 'marker.later', color: 'var(--dsw-alias-state-idle-primary)' },
    ])
    const MARKER_BY_ID = new Map(MARKERS.map(marker => [marker.id, marker]))

    const ZH = {
      'action.add': '星标问题',
      'action.change': '更改星标',
      'action.remove': '移除星标',
      'action.loading': '正在读取星标…',
      'action.error': '星标读取失败，点击重试',
      'picker.title': '选择星标类型',
      'picker.hint': '为这条问题选择一个标记',
      'marker.important': '重点',
      'marker.question': '疑问',
      'marker.urgent': '紧急',
      'marker.resolved': '已解决',
      'marker.later': '稍后',
      'trigger.zero': '星标问题',
      'trigger.count': '星标问题，共 {count} 条',
      'trigger.loading': '正在读取星标',
      'trigger.error': '星标读取失败',
      'list.title': '星标问题',
      'list.hint': '在 Chat 视图中点击一条即可跳回原问题',
      'list.loading': '正在读取星标…',
      'list.refreshing': '正在刷新…',
      'list.jumping': '正在定位…',
      'list.emptyTitle': '还没有星标问题',
      'list.emptyBody': '在问题下方的操作栏点击星号，记下关键问题。',
      'list.error': '读取星标失败',
      'list.retry': '重试',
      'list.footer': '星标保存在本机，重启后仍然可用。',
      'list.turn': '第 {turn} 轮',
      'list.question': '问题',
      'list.noText': '（无文字内容的问题）',
      'list.open': '跳转到星标问题：{text}（{when}，{marker}）',
      'saving': '保存中…',
      'error.save': '保存星标失败，请重试。',
      'error.remove': '移除星标失败，请重试。',
      'error.jump': '无法定位这条问题。请确认当前在 Chat 视图，或该问题仍在会话历史中。',
      'error.chatView': '请先切换到 Chat 视图，再跳转到星标问题。',
    }

    const EN = {
      'action.add': 'Star question',
      'action.change': 'Change star',
      'action.remove': 'Remove star',
      'action.loading': 'Loading starred questions…',
      'action.error': 'Starred questions unavailable; click to retry',
      'picker.title': 'Choose a star',
      'picker.hint': 'Pick a marker for this question',
      'marker.important': 'Important',
      'marker.question': 'Question',
      'marker.urgent': 'Urgent',
      'marker.resolved': 'Resolved',
      'marker.later': 'Later',
      'trigger.zero': 'Starred questions',
      'trigger.count': 'Starred questions, {count} total',
      'trigger.loading': 'Loading starred questions',
      'trigger.error': 'Starred questions unavailable',
      'list.title': 'Starred questions',
      'list.hint': 'Click a question to jump back; requires the Chat view',
      'list.loading': 'Loading starred questions…',
      'list.refreshing': 'Refreshing…',
      'list.jumping': 'Finding…',
      'list.emptyTitle': 'No starred questions yet',
      'list.emptyBody': "Use the star in a question's action row to mark key questions.",
      'list.error': "Couldn't load starred questions",
      'list.retry': 'Retry',
      'list.footer': 'Stars are stored on this machine and persist across restarts.',
      'list.turn': 'Turn {turn}',
      'list.question': 'Question',
      'list.noText': '(question without text)',
      'list.open': 'Jump to starred question: {text} ({when}, {marker})',
      'saving': 'Saving…',
      'error.save': "Couldn't save the star. Try again.",
      'error.remove': "Couldn't remove the star. Try again.",
      'error.jump': "Couldn't locate that question. Make sure the Chat view is active and the question is still in the session history.",
      'error.chatView': 'Switch to the Chat view before jumping to a starred question.',
    }

    const CSS = `
.dsq-action {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: calc(28px + var(--dsh-content-font-delta, 0px));
  height: calc(28px + var(--dsh-content-font-delta, 0px));
  padding: 6px;
  border: 0;
  border-radius: var(--dsw-radius-sm, 6px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
}
.dsq-action svg {
  width: calc(15px + var(--dsh-content-font-delta, 0px));
  height: calc(15px + var(--dsh-content-font-delta, 0px));
}
.dsq-action[data-starred] { color: var(--dsq-star-color); }
/* The user-message action row is normally hidden when hover leaves an older
   row. Slot entries sit behind a display:contents anchor, so this uses a
   descendant match. A starred question, or one with its marker picker open,
   keeps its whole action row shown so the marker stays visible. */
[data-chat-flow-kind='user'] div[data-clock]:has([data-starred]),
[data-chat-flow-kind='user'] div[data-clock]:has([data-picker-open]) {
  opacity: 1;
}
.dsq-action:focus-visible,
.dsq-trigger:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary));
  outline-offset: 1px;
}
.dsq-trigger {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 28px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
}
.dsq-trigger[data-has-stars],
.dsq-trigger[aria-expanded='true'] { color: var(--dsw-alias-label-secondary); }
.dsq-trigger[aria-expanded='true'] { background: var(--dsw-alias-interactive-bg-hover); }
.dsq-badge {
  position: absolute;
  top: -2px;
  right: -3px;
  box-sizing: border-box;
  min-width: 14px;
  height: 14px;
  padding: 0 3px;
  border-radius: 7px;
  background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-base));
  box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l2);
  color: var(--dsw-alias-label-secondary);
  font-size: 10px;
  line-height: 14px;
  font-variant-numeric: tabular-nums;
  text-align: center;
  pointer-events: none;
}
.dsq-badge[data-state='error'] { color: var(--dsw-alias-state-error-primary); }
.dsq-menu {
  position: fixed;
  position-area: none;
  top: max(12px, calc(anchor(bottom) + 6px));
  bottom: 12px;
  left: 12px;
  right: max(12px, anchor(right));
  justify-self: end;
  align-self: start;
  height: fit-content;
  margin: 0;
  z-index: 1100;
  box-sizing: border-box;
  width: min(var(--dsq-menu-width, 320px), calc(100vw - 24px));
  max-height: min(560px, calc(100dvh - 24px));
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px;
  border: 0;
  border-radius: 16px;
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-overlay));
  backdrop-filter: var(--dsw-menu-backdrop-filter, none);
  box-shadow: var(--dsw-elevation-prominent, 0 12px 32px rgba(0, 0, 0, 0.18));
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  line-height: 18px;
  overflow: hidden;
  position-try-fallbacks: --dsq-menu-above, --dsq-menu-below-left, --dsq-menu-above-left, --dsq-menu-window;
  --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2);
  --dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l2);
}
@position-try --dsq-menu-above {
  top: max(12px, var(--dsh-frame-overlay-top, 12px));
  bottom: max(12px, calc(anchor(top) + 6px));
  align-self: end;
}
@position-try --dsq-menu-below-left {
  left: max(12px, anchor(left));
  right: 12px;
  justify-self: start;
}
@position-try --dsq-menu-above-left {
  top: max(12px, var(--dsh-frame-overlay-top, 12px));
  bottom: max(12px, calc(anchor(top) + 6px));
  left: max(12px, anchor(left));
  right: 12px;
  align-self: end;
  justify-self: start;
}
@position-try --dsq-menu-window {
  top: 12px;
  bottom: 12px;
  left: 12px;
  right: 12px;
  align-self: start;
  justify-self: end;
}
.dsq-menu-header {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 2px;
  padding: 4px 6px 6px;
}
.dsq-menu-title-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.dsq-menu-title-icon {
  display: inline-flex;
  flex: none;
  color: var(--dsw-alias-brand-primary);
}
.dsq-menu-title {
  flex: none;
  color: var(--dsw-alias-label-primary);
  font-size: 14px;
  line-height: 20px;
  font-weight: 600;
}
.dsq-menu-count {
  min-width: 0;
  margin-left: auto;
  overflow: hidden;
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsq-menu-hint {
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
}
.dsq-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px;
  padding: 2px 0 0;
}
.dsq-option {
  display: flex;
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  width: 100%;
  min-height: 36px;
  padding: 6px 8px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  box-shadow: inset 0 0 0 1px transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  line-height: 18px;
  text-align: left;
  cursor: pointer;
}
.dsq-option[aria-pressed='true'] {
  background: var(--dsw-alias-interactive-bg-hover);
  box-shadow: inset 0 0 0 1px var(--dsq-marker-color, var(--dsw-alias-border-l2));
}
.dsq-option-icon {
  display: inline-flex;
  flex: none;
  color: var(--dsq-marker-color, var(--dsw-alias-label-secondary));
}
.dsq-option-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsq-option-check {
  display: inline-flex;
  flex: none;
  color: var(--dsq-marker-color, var(--dsw-alias-brand-primary));
}
.dsq-option[aria-disabled='true'],
.dsq-remove[aria-disabled='true'] {
  cursor: default;
  opacity: 0.55;
}
.dsq-list {
  display: flex;
  flex-direction: column;
  gap: 1px;
  box-sizing: border-box;
  min-height: 0;
  max-height: min(380px, calc(100dvh - 206px));
  margin: 0;
  padding: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  list-style: none;
}
.dsq-list[aria-busy='true'] .dsq-item {
  opacity: 0.55;
  cursor: progress;
}
.dsq-item {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  box-sizing: border-box;
  width: 100%;
  padding: 7px 8px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.dsq-item-marker {
  display: inline-flex;
  flex: none;
  margin-top: 1px;
  color: var(--dsq-marker-color, var(--dsw-alias-label-secondary));
}
.dsq-item-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dsq-item-excerpt {
  display: -webkit-box;
  overflow: hidden;
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  line-height: 18px;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.dsq-item-meta {
  overflow: hidden;
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsq-status-row {
  display: flex;
  flex: none;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
}
.dsq-spinner {
  flex: none;
  width: 12px;
  height: 12px;
  border: 1.5px solid var(--dsw-alias-border-l2);
  border-top-color: var(--dsw-alias-brand-primary);
  border-radius: 50%;
  animation: dsq-spin 0.8s linear infinite;
}
.dsq-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 22px 16px 18px;
  text-align: center;
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
}
.dsq-empty-icon {
  display: inline-flex;
  color: var(--dsw-alias-brand-primary);
  opacity: 0.8;
  margin-bottom: 2px;
}
.dsq-empty-title {
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 20px;
  font-weight: 500;
}
.dsq-empty-body { max-width: 270px; }
.dsq-error-row {
  display: flex;
  flex: none;
  align-items: flex-start;
  gap: 8px;
  padding: 6px 8px;
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px;
  line-height: 18px;
}
.dsq-error-row [role='alert'] { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.dsq-retry,
.dsq-remove {
  flex: none;
  padding: 3px 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  font: inherit;
  cursor: pointer;
}
.dsq-retry {
  color: var(--dsw-alias-brand-primary);
  font-size: 12px;
  line-height: 18px;
}
.dsq-remove {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px;
  line-height: 18px;
}
.dsq-menu-footer {
  flex: none;
  margin-top: 4px;
  padding-top: 4px;
  border-top: 0.5px solid var(--dsw-alias-border-l1);
}
.dsq-remove { width: 100%; padding: 7px 8px; border-radius: 8px; text-align: left; }
.dsq-footer-note {
  flex: none;
  margin-top: 4px;
  padding: 8px 6px 2px;
  border-top: 0.5px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  line-height: 16px;
}
.dsq-item:focus-visible,
.dsq-option:focus-visible,
.dsq-remove:focus-visible,
.dsq-retry:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary));
  outline-offset: -2px;
}
[data-dsh-star-target] {
  border-radius: 10px;
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 4px;
  animation: dsq-target-pulse 1.7s ease-out;
}
@keyframes dsq-spin {
  to { transform: rotate(360deg); }
}
@keyframes dsq-target-pulse {
  0% { outline-color: var(--dsw-alias-brand-primary); }
  70% { outline-color: var(--dsw-alias-brand-primary); }
  100% { outline-color: transparent; }
}
@media (hover: hover) {
  .dsq-action:hover {
    background: var(--dsw-alias-interactive-bg-hover);
    color: var(--dsw-alias-label-secondary);
  }
  .dsq-action[data-starred]:hover { color: var(--dsq-star-color); }
  .dsq-trigger:hover {
    background: var(--dsw-alias-interactive-bg-hover);
    color: var(--dsw-alias-label-secondary);
  }
  .dsq-trigger[aria-expanded='true']:hover {
    background: var(--dsw-alias-interactive-bg-active, var(--dsw-alias-interactive-bg-hover));
    color: var(--dsw-alias-label-secondary);
  }
  .dsq-option:hover:not([aria-disabled='true']) {
    background: var(--dsw-alias-interactive-bg-hover);
  }
  .dsq-item:hover:not([aria-disabled='true']) {
    background: var(--dsw-alias-interactive-bg-hover);
  }
  .dsq-remove:hover:not([aria-disabled='true']),
  .dsq-retry:hover {
    background: var(--dsw-alias-interactive-bg-hover);
  }
}
@media (prefers-reduced-motion: reduce) {
  .dsq-spinner { animation: none; }
  [data-dsh-star-target] { animation: none; }
}
`

    const chatUserIndex = new WeakMap()
    const nodeRevealTimers = new WeakMap()

    function useAnchorName(prefix) {
      const id = useId().replace(/[^A-Za-z0-9_-]/g, '')
      return `--dsq-${prefix}-${id}`
    }

    function normalizeItem(value) {
      if (value === null || typeof value !== 'object') return null
      if (typeof value.sessionId !== 'string' || typeof value.messageId !== 'string') return null
      if (!MARKER_BY_ID.has(value.marker)) return null
      if (typeof value.seq !== 'number' || !Number.isFinite(value.seq)) return null
      return {
        sessionId: value.sessionId,
        messageId: value.messageId,
        marker: value.marker,
        excerpt: typeof value.excerpt === 'string' ? value.excerpt : '',
        seq: value.seq,
        turn: typeof value.turn === 'number' && Number.isFinite(value.turn) ? value.turn : null,
        time: typeof value.time === 'number' && Number.isFinite(value.time) ? value.time : null,
        nodeKey: typeof value.nodeKey === 'string' ? value.nodeKey : '',
        createdAt: typeof value.createdAt === 'number' && Number.isFinite(value.createdAt) ? value.createdAt : 0,
        updatedAt: typeof value.updatedAt === 'number' && Number.isFinite(value.updatedAt) ? value.updatedAt : 0,
      }
    }

    function sortItems(items) {
      return [...items].sort((left, right) => (
        right.createdAt - left.createdAt
        || right.seq - left.seq
        || left.messageId.localeCompare(right.messageId)
      ))
    }

    function upsertItem(items, item) {
      const index = items.findIndex(candidate => candidate.messageId === item.messageId)
      if (index < 0) return [...items, item]
      const next = items.slice()
      next[index] = item
      return next
    }

    function apiUrl(query) {
      if (query === undefined) return API_PATH
      const search = new URLSearchParams(query).toString()
      return search === '' ? API_PATH : `${API_PATH}?${search}`
    }

    async function readJson(response) {
      const text = await response.text()
      if (text === '') return null
      try {
        return JSON.parse(text)
      } catch {
        return null
      }
    }

    async function requestJson(url, init) {
      let controller
      let timer
      if (typeof AbortController === 'function') {
        controller = new AbortController()
        timer = window.setTimeout(() => controller.abort(), 12000)
      }
      try {
        const response = await fetch(url, controller === undefined ? init : { ...init, signal: controller.signal })
        const body = await readJson(response)
        if (!response.ok) {
          let detail = `HTTP ${response.status}`
          if (body !== null && typeof body === 'object' && typeof body.error === 'string') detail = body.error
          const error = new Error(`starred-questions request failed: ${detail}`)
          error.status = response.status
          throw error
        }
        return body
      } catch (error) {
        if (controller !== undefined && controller.signal.aborted) {
          const timeout = new Error('starred-questions request timed out')
          timeout.status = 0
          throw timeout
        }
        throw error
      } finally {
        if (timer !== undefined) window.clearTimeout(timer)
      }
    }

    function createStore() {
      const records = new Map()
      const inflight = new Map()
      const listeners = new Set()
      let version = 0

      const snapshot = sessionId => records.get(sessionId) ?? EMPTY_STATE
      const getVersion = () => version
      const subscribe = (listener) => {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      }
      const publish = (sessionId, next) => {
        records.set(sessionId, next)
        version += 1
        for (const listener of [...listeners]) {
          try {
            listener()
          } catch (error) {
            console.error('[starred-questions] store listener failed', error)
          }
        }
      }

      const load = (sessionId) => {
        const pending = inflight.get(sessionId)
        if (pending !== undefined) return pending
        const before = snapshot(sessionId)
        publish(sessionId, {
          status: 'loading',
          items: before.items,
          loaded: before.status === 'ready' || before.loaded,
        })
        const request = (async () => {
          try {
            const body = await requestJson(apiUrl({ sessionId }), {
              credentials: 'same-origin',
              headers: { accept: 'application/json' },
            })
            if (body === null || typeof body !== 'object' || !Array.isArray(body.bookmarks)) {
              throw new Error('starred-questions response did not contain bookmarks')
            }
            const items = sortItems(body.bookmarks.map(normalizeItem).filter(Boolean))
            publish(sessionId, { status: 'ready', items, loaded: true })
            return items
          } catch (error) {
            console.error('[starred-questions] failed to load bookmarks', error)
            publish(sessionId, {
              status: 'error',
              items: before.items,
              loaded: before.status === 'ready' || before.loaded,
            })
            throw error
          } finally {
            inflight.delete(sessionId)
          }
        })()
        inflight.set(sessionId, request)
        return request
      }

      const ensureLoaded = (sessionId) => {
        const state = snapshot(sessionId)
        if (state.status === 'idle') return load(sessionId).catch(() => {})
        if (state.status === 'loading') {
          const pending = inflight.get(sessionId)
          return pending === undefined ? Promise.resolve() : pending.catch(() => {})
        }
        return Promise.resolve()
      }

      const settle = async (sessionId) => {
        const pending = inflight.get(sessionId)
        if (pending !== undefined) {
          try {
            await pending
          } catch {
            // The caller still sends the write; the server remains authoritative.
          }
          return
        }
        if (snapshot(sessionId).status === 'idle') await ensureLoaded(sessionId)
      }

      const save = async (record) => {
        const { sessionId, messageId } = record
        await settle(sessionId)
        const before = snapshot(sessionId)
        if (!before.loaded) throw new Error('starred-questions: bookmarks are not loaded')
        const previous = before.items.find(item => item.messageId === messageId)
        const optimistic = {
          sessionId,
          messageId,
          marker: record.marker,
          excerpt: record.excerpt ?? '',
          seq: record.seq,
          turn: typeof record.turn === 'number' ? record.turn : null,
          time: typeof record.time === 'number' ? record.time : null,
          nodeKey: record.nodeKey ?? '',
          createdAt: previous === undefined ? Date.now() : previous.createdAt,
          updatedAt: Date.now(),
        }
        publish(sessionId, {
          status: 'ready',
          items: sortItems(upsertItem(before.items, optimistic)),
          loaded: true,
        })
        try {
          const body = await requestJson(apiUrl(), {
            method: 'PUT',
            credentials: 'same-origin',
            headers: { accept: 'application/json', 'content-type': 'application/json' },
            body: JSON.stringify({
              sessionId,
              messageId,
              marker: record.marker,
              excerpt: record.excerpt ?? '',
              seq: record.seq,
              turn: typeof record.turn === 'number' ? record.turn : null,
              time: typeof record.time === 'number' ? record.time : null,
              nodeKey: record.nodeKey ?? '',
            }),
          })
          const saved = body !== null && typeof body === 'object' ? normalizeItem(body.bookmark) : null
          if (saved === null) throw new Error('starred-questions save response was invalid')
          const current = snapshot(sessionId)
          publish(sessionId, {
            status: 'ready',
            items: sortItems(upsertItem(current.items, saved)),
            loaded: true,
          })
          return saved
        } catch (error) {
          console.error('[starred-questions] failed to save bookmark', error)
          const current = snapshot(sessionId)
          const items = previous === undefined
            ? current.items.filter(item => item.messageId !== messageId)
            : upsertItem(current.items, previous)
          publish(sessionId, {
            status: before.status === 'error' ? 'error' : 'ready',
            items: sortItems(items),
            loaded: before.loaded,
          })
          throw error
        }
      }

      const remove = async (sessionId, messageId) => {
        await settle(sessionId)
        const before = snapshot(sessionId)
        if (!before.loaded) throw new Error('starred-questions: bookmarks are not loaded')
        const previous = before.items.find(item => item.messageId === messageId)
        if (previous === undefined) return false
        publish(sessionId, {
          status: 'ready',
          items: before.items.filter(item => item.messageId !== messageId),
          loaded: true,
        })
        try {
          await requestJson(apiUrl({ sessionId, messageId }), {
            method: 'DELETE',
            credentials: 'same-origin',
            headers: { accept: 'application/json' },
          })
          return true
        } catch (error) {
          console.error('[starred-questions] failed to remove bookmark', error)
          const current = snapshot(sessionId)
          publish(sessionId, {
            status: before.status === 'error' ? 'error' : 'ready',
            items: sortItems(upsertItem(current.items, previous)),
            loaded: before.loaded,
          })
          throw error
        }
      }

      return { subscribe, getVersion, snapshot, ensureLoaded, load, save, remove }
    }

    function useBookmarks(store, sessionId) {
      useSyncExternalStore(store.subscribe, store.getVersion, store.getVersion)
      return store.snapshot(sessionId)
    }

    function chatUserNode(snapshot, messageId) {
      if (snapshot === null || typeof snapshot !== 'object' || snapshot.nodes === undefined) return undefined
      let index = chatUserIndex.get(snapshot)
      if (index === undefined) {
        index = new Map()
        for (const node of snapshot.nodes.values()) {
          if (node === null || typeof node !== 'object' || node.data === null || node.data === undefined) continue
          if ((node.kind === 'user' || node.kind === 'steering') && typeof node.data.messageId === 'string') {
            index.set(node.data.messageId, node)
          }
        }
        chatUserIndex.set(snapshot, index)
      }
      return index.get(messageId)
    }

    function questionExcerpt(content) {
      if (!Array.isArray(content)) return ''
      const parts = []
      for (const block of content) {
        if (block !== null && typeof block === 'object' && block.type === 'text' && typeof block.text === 'string') {
          parts.push(block.text)
        }
      }
      return parts.join(' ').replace(/\s+/g, ' ').trim().slice(0, 240)
    }

    function turnOfNode(node) {
      const location = node && node.location
      if (location !== null && typeof location === 'object'
        && (location.kind === 'turn' || location.kind === 'step')
        && location.turn !== null && typeof location.turn === 'object'
        && typeof location.turn.turn === 'number') return location.turn.turn
      return null
    }

    function chatViewMounted(sessionId) {
      if (typeof document === 'undefined') return false
      if (typeof sessionId === 'string' && sessionId !== '') {
        const escaped = typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
          ? CSS.escape(sessionId)
          : sessionId.replace(/["\\]/g, '\\$&')
        const content = document.querySelector(`[data-conversation-content][data-conversation-session="${escaped}"]`)
        return content !== null && content.querySelector('[data-chat-flow]') !== null
      }
      return document.querySelector('[data-chat-flow]') !== null
    }

    function historyBusy(snapshot) {
      if (snapshot === null || typeof snapshot !== 'object') return false
      return snapshot.openState === 'cold'
        || snapshot.openState === 'loading'
        || snapshot.loadingOlder === true
        || snapshot.historyLoadStatus === 'loading'
        || snapshot.historyLoadStatus === 'pendingConsumption'
    }

    function delay(milliseconds) {
      return new Promise((resolve) => { window.setTimeout(resolve, milliseconds) })
    }

    function revealNode(nodeKey) {
      if (typeof document === 'undefined' || typeof nodeKey !== 'string' || nodeKey === '') return false
      const escaped = typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(nodeKey)
        : nodeKey.replace(/["\\]/g, '\\$&')
      const element = document.querySelector(`[data-chat-node-key="${escaped}"]`)
      if (element === null) return false
      const reducedMotion = typeof window.matchMedia === 'function'
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const hadTabIndex = element.hasAttribute('tabindex')
      if (!hadTabIndex) element.setAttribute('tabindex', '-1')
      element.setAttribute('data-dsh-star-target', '')
      const previous = nodeRevealTimers.get(element)
      if (previous !== undefined) window.clearTimeout(previous)
      const timer = window.setTimeout(() => {
        element.removeAttribute('data-dsh-star-target')
        nodeRevealTimers.delete(element)
      }, 1800)
      nodeRevealTimers.set(element, timer)
      if (!hadTabIndex) {
        const onBlur = () => {
          element.removeAttribute('tabindex')
          element.removeEventListener('blur', onBlur)
        }
        element.addEventListener('blur', onBlur)
      }
      element.scrollIntoView({
        block: 'center',
        inline: 'nearest',
        behavior: reducedMotion ? 'auto' : 'smooth',
      })
      try {
        element.focus({ preventScroll: true })
      } catch {
        // A host wrapper that cannot take focus still scrolls and flashes.
      }
      return true
    }

    function containTab(event) {
      if (event.key !== 'Tab') return
      const container = event.currentTarget
      const focusable = Array.from(
        container.querySelectorAll('button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'),
      ).filter(element => element instanceof HTMLElement && element.getClientRects().length > 0)
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const active = document.activeElement
      if (event.shiftKey && (active === first || !container.contains(active))) {
        event.preventDefault()
        last.focus({ preventScroll: true })
      } else if (!event.shiftKey && (active === last || !container.contains(active))) {
        event.preventDefault()
        first.focus({ preventScroll: true })
      }
    }

    function useDismiss(open, triggerRef, menuRef, dismiss) {
      useEffect(() => {
        if (!open) return undefined
        const onPointerDown = (event) => {
          const target = event.target
          const inside = target instanceof Node
            && ((triggerRef.current !== null && triggerRef.current.contains(target))
              || (menuRef.current !== null && menuRef.current.contains(target)))
          if (!inside) dismiss(false)
        }
        const onKeyDown = (event) => {
          if (event.key !== 'Escape' || event.isComposing) return
          event.preventDefault()
          event.stopImmediatePropagation()
          dismiss(true)
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('keydown', onKeyDown, true)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('keydown', onKeyDown, true)
        }
      }, [open, dismiss, triggerRef, menuRef])
    }

    function useInitialFocus(open, menuRef, focusKey) {
      useEffect(() => {
        if (!open) return undefined
        const frame = window.requestAnimationFrame(() => {
          const menu = menuRef.current
          if (menu === null) return
          const target = menu.querySelector('[data-autofocus]') ?? menu.querySelector('button:not([disabled])')
          if (target instanceof HTMLElement) target.focus({ preventScroll: true })
        })
        return () => window.cancelAnimationFrame(frame)
      }, [open, menuRef, focusKey])
    }

    function StarIcon({ filled = true, size = 16 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
        focusable: 'false',
        style: { display: 'block' },
      }, h('path', {
        d: 'M12 2.8l2.8 5.68 6.27.91-4.54 4.42 1.07 6.25L12 17.12l-5.6 2.94 1.07-6.25L2.93 9.39l6.27-.91L12 2.8Z',
        fill: filled ? 'currentColor' : 'none',
        stroke: filled ? 'none' : 'currentColor',
        strokeWidth: filled ? 0 : 1.7,
        strokeLinejoin: 'round',
      }))
    }

    function CheckIcon({ size = 14 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
        focusable: 'false',
        style: { display: 'block' },
      }, h('path', {
        d: 'M5 12.5l4.2 4.2L19 7',
        stroke: 'currentColor',
        strokeWidth: 2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }))
    }

    function RemoveIcon({ size = 14 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
        focusable: 'false',
        style: { display: 'block' },
      }, h('path', {
        d: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
      }))
    }

    function Spinner() {
      return h('span', { className: 'dsq-spinner', 'aria-hidden': true })
    }

    function overlay(element) {
      return createPortal === null ? element : createPortal(element, document.body)
    }

    function createStarAction(ctx, store) {
      return function StarAction({ messageId, sessionId, useChat, t }) {
        const node = useChat(snapshot => chatUserNode(snapshot, messageId))
        const state = useBookmarks(store, sessionId)
        useEffect(() => {
          if (sessionId !== undefined) void store.ensureLoaded(sessionId)
        }, [sessionId, store])
        const bookmark = state.items.find(item => item.messageId === messageId)
        const marker = bookmark === undefined ? undefined : MARKER_BY_ID.get(bookmark.marker)
        const resolving = !state.loaded && (state.status === 'idle' || state.status === 'loading')
        const storeFailed = !state.loaded && state.status === 'error'
        const [open, setOpen] = useState(false)
        const [saving, setSaving] = useState(false)
        const [error, setError] = useState('')
        const triggerRef = useRef(null)
        const menuRef = useRef(null)
        const menuId = useId()
        const anchorName = useAnchorName('action')
        const focusKey = `${bookmark === undefined ? 'none' : bookmark.marker}:${state.loaded ? 'ready' : state.status}`

        const dismiss = useCallback((refocus) => {
          setOpen(false)
          setError('')
          if (refocus) triggerRef.current?.focus()
        }, [])

        useDismiss(open, triggerRef, menuRef, dismiss)
        useInitialFocus(open, menuRef, focusKey)

        const toggle = () => {
          setError('')
          if (!open && state.status === 'error') void store.load(sessionId).catch(() => {})
          setOpen(value => !value)
        }

        const closeAfterSave = () => {
          setOpen(false)
          setError('')
          triggerRef.current?.focus()
        }

        const choose = async (nextMarker) => {
          if (saving || !state.loaded) return
          if (marker !== undefined && marker.id === nextMarker) {
            closeAfterSave()
            return
          }
          if (node === undefined || node === null || typeof node.anchorSeq !== 'number' || !Number.isFinite(node.anchorSeq)) {
            setError(t('error.jump'))
            return
          }
          setSaving(true)
          setError('')
          try {
            await store.save({
              sessionId,
              messageId,
              marker: nextMarker,
              excerpt: questionExcerpt(node.data && node.data.content),
              seq: node.anchorSeq,
              turn: turnOfNode(node),
              time: node.data && typeof node.data.time === 'number' ? node.data.time : null,
              nodeKey: typeof node.key === 'string' ? node.key : '',
            })
            closeAfterSave()
          } catch (failure) {
            console.error('[starred-questions] save failed', failure)
            setError(t('error.save'))
          } finally {
            setSaving(false)
          }
        }

        const remove = async () => {
          if (saving || !state.loaded) return
          setSaving(true)
          setError('')
          try {
            await store.remove(sessionId, messageId)
            closeAfterSave()
          } catch (failure) {
            console.error('[starred-questions] remove failed', failure)
            setError(t('error.remove'))
          } finally {
            setSaving(false)
          }
        }

        const label = resolving
          ? t('action.loading')
          : storeFailed
            ? t('action.error')
            : marker === undefined
              ? t('action.add')
              : `${t('action.change')} · ${t(marker.label)}`

        const trigger = h('button', {
          ref: triggerRef,
          type: 'button',
          className: 'dsq-action',
          style: {
            anchorName,
            '--dsq-star-color': marker === undefined ? 'currentColor' : marker.color,
          },
          'aria-label': label,
          title: label,
          'aria-haspopup': 'dialog',
          'aria-expanded': open,
          'aria-controls': open ? menuId : undefined,
          'aria-busy': resolving || undefined,
          'data-starred': bookmark === undefined ? undefined : '',
          'data-picker-open': open ? '' : undefined,
          onClick: toggle,
        }, resolving ? h(Spinner) : h(StarIcon, { filled: bookmark !== undefined, size: 16 }))

        if (!open) {
          return h(React.Fragment, null, trigger, null)
        }

        const menu = overlay(h('div', {
          ref: menuRef,
          id: menuId,
          className: 'dsq-menu',
          style: { positionAnchor: anchorName, '--dsq-menu-width': '308px' },
          role: 'dialog',
          'aria-label': t('picker.title'),
          'aria-busy': saving || resolving || undefined,
          onKeyDown: containTab,
        },
          h('div', { className: 'dsq-menu-header' },
            h('div', { className: 'dsq-menu-title-row' },
              h('span', { className: 'dsq-menu-title-icon' }, h(StarIcon, { filled: true, size: 16 })),
              h('span', { className: 'dsq-menu-title' }, t('picker.title')),
            ),
            h('div', { className: 'dsq-menu-hint' }, t('picker.hint')),
          ),
          resolving
            ? h('div', { className: 'dsq-status-row', role: 'status' },
              h(Spinner), h('span', null, t('list.loading')))
            : null,
          storeFailed
            ? h('div', { className: 'dsq-error-row' },
              h('span', { role: 'alert' }, t('list.error')),
              h('button', {
                type: 'button',
                className: 'dsq-retry',
                'data-autofocus': storeFailed ? '' : undefined,
                onClick: () => { void store.load(sessionId).catch(() => {}) },
              }, t('list.retry')))
            : null,
          h('div', { className: 'dsq-options', role: 'group', 'aria-label': t('picker.title') },
            ...MARKERS.map((item, index) => {
              const selected = marker !== undefined && marker.id === item.id
              return h('button', {
                key: item.id,
                type: 'button',
                className: 'dsq-option',
                style: { '--dsq-marker-color': item.color },
                'aria-pressed': selected,
                'aria-disabled': saving || !state.loaded || undefined,
                'data-autofocus': (selected || (marker === undefined && index === 0)) ? '' : undefined,
                onClick: () => { void choose(item.id) },
              },
                h('span', { className: 'dsq-option-icon' }, h(StarIcon, { filled: true, size: 16 })),
                h('span', { className: 'dsq-option-label' }, t(item.label)),
                selected
                  ? h('span', { className: 'dsq-option-check' }, h(CheckIcon, { size: 14 }))
                  : null,
              )
            }),
          ),
          saving
            ? h('div', { className: 'dsq-status-row', role: 'status' }, h(Spinner), h('span', null, t('saving')))
            : null,
          error === ''
            ? null
            : h('div', { className: 'dsq-error-row', role: 'alert' }, h('span', null, error)),
          bookmark === undefined
            ? null
            : h('div', { className: 'dsq-menu-footer' },
              h('button', {
                type: 'button',
                className: 'dsq-remove',
                'aria-disabled': saving || !state.loaded || undefined,
                onClick: () => { void remove() },
              }, h(RemoveIcon, { size: 14 }), h('span', null, t('action.remove'))),
            ),
        ))

        return h(React.Fragment, null, trigger, menu)
      }
    }

    function createHeaderButton(ctx, store) {
      return function HeaderStarButton({ sessionId, useChat, t }) {
        const state = useBookmarks(store, sessionId)
        useEffect(() => {
          if (sessionId !== undefined) void store.ensureLoaded(sessionId)
        }, [sessionId, store])
        const [open, setOpen] = useState(false)
        const [jumpTarget, setJumpTarget] = useState(null)
        const [jumpError, setJumpError] = useState('')
        const [jumpLoadSettled, setJumpLoadSettled] = useState(false)
        const triggerRef = useRef(null)
        const menuRef = useRef(null)
        const jumpRequestRef = useRef(0)
        const menuId = useId()
        const anchorName = useAnchorName('header')
        const jumpNode = useChat(snapshot => (
          jumpTarget === null ? null : (chatUserNode(snapshot, jumpTarget.messageId) ?? null)
        ))

        const dismiss = useCallback((refocus) => {
          jumpRequestRef.current += 1
          setOpen(false)
          setJumpTarget(null)
          setJumpError('')
          setJumpLoadSettled(false)
          if (refocus) triggerRef.current?.focus()
        }, [])

        useDismiss(open, triggerRef, menuRef, dismiss)
        useInitialFocus(open, menuRef, state.status)
        useEffect(() => () => { jumpRequestRef.current += 1 }, [])

        useEffect(() => {
          if (jumpTarget === null) return undefined
          const timer = window.setTimeout(() => {
            jumpRequestRef.current += 1
            setJumpError(t('error.jump'))
            setJumpTarget(null)
            setJumpLoadSettled(false)
          }, 20000)
          return () => { window.clearTimeout(timer) }
        }, [jumpTarget, t])

        useEffect(() => {
          if (jumpTarget === null || !jumpLoadSettled || jumpNode !== null) return undefined
          const timer = window.setTimeout(() => {
            jumpRequestRef.current += 1
            setJumpError(t('error.jump'))
            setJumpTarget(null)
            setJumpLoadSettled(false)
          }, 800)
          return () => { window.clearTimeout(timer) }
        }, [jumpTarget, jumpLoadSettled, jumpNode, t])

        useEffect(() => {
          if (jumpTarget === null || jumpNode === null || jumpNode === undefined) return undefined
          if (typeof jumpNode.key !== 'string' || jumpNode.key === '') return undefined
          let cancelled = false
          let second = 0
          const first = window.requestAnimationFrame(() => {
            second = window.requestAnimationFrame(() => {
              if (cancelled) return
              const found = revealNode(jumpNode.key)
              if (!found) {
                jumpRequestRef.current += 1
                setJumpError(t('error.jump'))
                setJumpTarget(null)
                setJumpLoadSettled(false)
                return
              }
              jumpRequestRef.current += 1
              setOpen(false)
              setJumpError('')
              setJumpTarget(null)
              setJumpLoadSettled(false)
            })
          })
          return () => {
            cancelled = true
            window.cancelAnimationFrame(first)
            window.cancelAnimationFrame(second)
          }
        }, [jumpTarget, jumpNode, t])

        useEffect(() => {
          jumpRequestRef.current += 1
          setOpen(false)
          setJumpTarget(null)
          setJumpError('')
          setJumpLoadSettled(false)
        }, [sessionId])

        const toggle = () => {
          if (open) {
            jumpRequestRef.current += 1
            setOpen(false)
            setJumpTarget(null)
            setJumpError('')
            setJumpLoadSettled(false)
            return
          }
          setJumpError('')
          setOpen(true)
          if (!state.loaded && state.status === 'error') void store.load(sessionId).catch(() => {})
        }

        const runJumpLoad = async (session, item, requestId) => {
          const startedAt = Date.now()
          while (jumpRequestRef.current === requestId && Date.now() - startedAt < 18000) {
            try {
              await Promise.resolve(session.loadThrough(item.seq))
            } catch (failure) {
              if (jumpRequestRef.current !== requestId) return
              console.error('[starred-questions] loadThrough failed', failure)
              setJumpError(t('error.jump'))
              setJumpTarget(null)
              setJumpLoadSettled(false)
              return
            }
            if (jumpRequestRef.current !== requestId) return
            const snapshot = typeof session.getSnapshot === 'function' ? session.getSnapshot() : undefined
            if (!historyBusy(snapshot)) {
              setJumpLoadSettled(true)
              return
            }
            await delay(200)
          }
        }

        const startJump = (item) => {
          if (jumpTarget !== null) return
          setJumpError('')
          if (!chatViewMounted(sessionId)) {
            setJumpError(t('error.chatView'))
            return
          }
          const requestId = jumpRequestRef.current + 1
          jumpRequestRef.current = requestId
          setJumpLoadSettled(false)
          setJumpTarget(item)
          try {
            const binding = ctx.sessions.binding(sessionId)
            const session = binding === undefined ? undefined : binding.session
            if (session !== undefined && typeof session.loadThrough === 'function') {
              void runJumpLoad(session, item, requestId)
            } else {
              setJumpLoadSettled(true)
            }
          } catch (failure) {
            console.error('[starred-questions] loadThrough failed', failure)
            setJumpError(t('error.jump'))
            setJumpTarget(null)
            setJumpLoadSettled(false)
          }
        }

        const items = state.items
        const count = items.length
        const busy = state.status === 'idle' || state.status === 'loading'
        const loading = !state.loaded && busy
        const failed = !state.loaded && state.status === 'error'
        const triggerLabel = loading
          ? t('trigger.loading')
          : failed
            ? t('trigger.error')
            : count > 0
              ? t('trigger.count', { count })
              : t('trigger.zero')
        const badgeText = loading
          ? null
          : failed
            ? '!'
            : count > 0
              ? (count > 99 ? '99+' : String(count))
              : null

        const trigger = h('button', {
          ref: triggerRef,
          type: 'button',
          className: 'dsq-trigger',
          style: { anchorName },
          'aria-label': triggerLabel,
          title: triggerLabel,
          'aria-haspopup': 'dialog',
          'aria-expanded': open,
          'aria-controls': open ? menuId : undefined,
          'aria-busy': loading || undefined,
          'data-has-stars': count > 0 && !failed ? '' : undefined,
          onClick: toggle,
        },
          loading ? h(Spinner) : h(StarIcon, { filled: count > 0 && !failed, size: 16 }),
          badgeText !== null
            ? h('span', {
              className: 'dsq-badge',
              'data-state': failed ? 'error' : undefined,
              'aria-hidden': true,
            }, badgeText)
            : null,
        )

        if (!open) {
          return h(React.Fragment, null, trigger, null)
        }

        const rows = []
        if (jumpError !== '') {
          rows.push(h('div', { key: 'jump-error', className: 'dsq-error-row', role: 'alert' },
            h('span', null, jumpError)))
        }
        if (jumpTarget !== null) {
          rows.push(h('div', { key: 'jumping', className: 'dsq-status-row', role: 'status' },
            h(Spinner), h('span', null, t('list.jumping'))))
        }
        if (items.length > 0) {
          if (state.status === 'error') {
            rows.push(h('div', { key: 'refresh-error', className: 'dsq-error-row' },
              h('span', { role: 'alert' }, t('list.error')),
              h('button', {
                type: 'button',
                className: 'dsq-retry',
                onClick: () => { void store.load(sessionId).catch(() => {}) },
              }, t('list.retry'))))
          } else if (busy) {
            rows.push(h('div', { key: 'refreshing', className: 'dsq-status-row', role: 'status' },
              h(Spinner), h('span', null, t('list.refreshing'))))
          }
          rows.push(h('ul', {
            key: 'list',
            className: 'dsq-list',
            'aria-busy': jumpTarget === null ? undefined : 'true',
          }, items.map((item, index) => {
            const marker = MARKER_BY_ID.get(item.marker) ?? MARKERS[0]
            const text = item.excerpt === '' ? t('list.noText') : item.excerpt
            const when = typeof item.turn === 'number'
              ? t('list.turn', { turn: item.turn })
              : t('list.question')
            return h('li', { key: item.messageId },
              h('button', {
                type: 'button',
                className: 'dsq-item',
                style: { '--dsq-marker-color': marker.color },
                'aria-label': t('list.open', { text, when, marker: t(marker.label) }),
                'aria-disabled': jumpTarget === null ? undefined : true,
                'data-autofocus': index === 0 ? '' : undefined,
                onClick: () => { startJump(item) },
              },
                h('span', { className: 'dsq-item-marker' }, h(StarIcon, { filled: true, size: 16 })),
                h('span', { className: 'dsq-item-text' },
                  h('span', { className: 'dsq-item-excerpt' }, text),
                  h('span', { className: 'dsq-item-meta' }, `${when} · ${t(marker.label)}`),
                ),
              ),
            )
          })))
        } else if (state.status === 'error') {
          rows.push(h('div', { key: 'empty-error', className: 'dsq-empty' },
            h('span', { className: 'dsq-empty-icon' }, h(StarIcon, { filled: false, size: 26 })),
            h('span', { className: 'dsq-empty-title' }, t('list.error')),
            h('button', {
              type: 'button',
              className: 'dsq-retry',
              'data-autofocus': '',
              onClick: () => { void store.load(sessionId).catch(() => {}) },
            }, t('list.retry'))))
        } else if (busy) {
          rows.push(h('div', { key: 'loading', className: 'dsq-status-row', role: 'status' },
            h(Spinner), h('span', null, t('list.loading'))))
        } else {
          rows.push(h('div', { key: 'empty', className: 'dsq-empty' },
            h('span', { className: 'dsq-empty-icon' }, h(StarIcon, { filled: false, size: 26 })),
            h('span', { className: 'dsq-empty-title' }, t('list.emptyTitle')),
            h('span', { className: 'dsq-empty-body' }, t('list.emptyBody'))))
        }

        const menu = overlay(h('div', {
          ref: menuRef,
          id: menuId,
          className: 'dsq-menu',
          style: { positionAnchor: anchorName, '--dsq-menu-width': '368px' },
          role: 'dialog',
          'aria-label': t('list.title'),
          onKeyDown: containTab,
        },
          h('div', { className: 'dsq-menu-header' },
            h('div', { className: 'dsq-menu-title-row' },
              h('span', { className: 'dsq-menu-title-icon' }, h(StarIcon, { filled: true, size: 16 })),
              h('span', { className: 'dsq-menu-title' }, t('list.title')),
              h('span', { className: 'dsq-menu-count' }, state.loaded ? String(count) : '—'),
            ),
            h('div', { className: 'dsq-menu-hint' }, t('list.hint')),
          ),
          ...rows,
          h('div', { className: 'dsq-footer-note' }, t('list.footer')),
        ))

        return h(React.Fragment, null, trigger, menu)
      }
    }

    return {
      inject: ['slots', 'locale', 'sessions'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }), 'starred-questions: dictionaries')
        ctx.effect(() => {
          const style = document.createElement('style')
          style.setAttribute('data-dsh-starred-questions', '')
          style.textContent = CSS
          document.head.appendChild(style)
          return () => { style.remove() }
        }, 'starred-questions: styles')

        const store = createStore()
        const StarAction = createStarAction(ctx, store)
        const HeaderStarButton = createHeaderButton(ctx, store)

        ctx.slots.inject('conversation.chat.user-actions', () => ctx.slots.register({
          name: 'conversation.chat.user-actions',
          id: 'starred-questions',
          order: 20,
          locale: NS,
        }, StarAction))

        ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
          name: 'conversation.session.header.utilities',
          id: 'starred-questions',
          order: 0,
          locale: NS,
        }, HeaderStarButton))
      },
    }
  },
})
