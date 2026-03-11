import { useState, useEffect, useRef } from 'react'

export default function CommandPalette({ notes, onClose, onSelectNote, onNewNote, onShowGraph, onShowReview }) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const inputRef = useRef()

  useEffect(() => { inputRef.current?.focus() }, [])

  const commands = [
    { icon: '+', text: '新建笔记', hint: '⌘N', action: onNewNote },
    { icon: '↻', text: '开始复习', hint: '', action: onShowReview },
    { icon: '⬡', text: '打开图谱', hint: '', action: onShowGraph },
  ]

  const filteredNotes = query
    ? notes.filter(n => n.title?.toLowerCase().includes(query.toLowerCase())).slice(0, 8)
    : notes.slice(0, 6)

  const allItems = [
    ...(!query ? commands.map(c => ({ type: 'cmd', ...c })) : []),
    ...filteredNotes.map(n => ({ type: 'note', icon: '◈', text: n.title || '无标题', hint: n.tags?.[0] || '', action: () => onSelectNote(n.id) }))
  ]

  useEffect(() => { setSelected(0) }, [query])

  function handleKey(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelected(s => Math.min(s + 1, allItems.length - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setSelected(s => Math.max(s - 1, 0)) }
    if (e.key === 'Enter' && allItems[selected]) allItems[selected].action()
    if (e.key === 'Escape') onClose()
  }

  return (
    <div className="cmd-overlay" onClick={onClose}>
      <div className="cmd-palette" onClick={e => e.stopPropagation()}>
        <input
          ref={inputRef}
          className="cmd-input"
          placeholder="搜索笔记或执行命令..."
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={handleKey}
        />
        <div className="cmd-results">
          {allItems.length === 0 && (
            <div style={{ padding: '16px', textAlign: 'center', color: 'var(--overlay0)', fontSize: 13 }}>
              无结果
            </div>
          )}
          {allItems.map((item, i) => (
            <div
              key={i}
              className={`cmd-item ${i === selected ? 'selected' : ''}`}
              onClick={item.action}
            >
              <span className="cmd-item-icon">{item.icon}</span>
              <span className="cmd-item-text">{item.text}</span>
              {item.hint && <span className="cmd-item-hint">{item.hint}</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
