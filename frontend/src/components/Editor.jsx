import { useState, useEffect, useRef, useCallback } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { api } from '../api'

export default function Editor({ note, onNoteUpdated, onNewNote }) {
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [mode, setMode] = useState('edit') // 'edit' | 'preview'
  const [aiStatus, setAiStatus] = useState('idle') // 'idle' | 'processing' | 'done'
  const [isDirty, setIsDirty] = useState(false)
  const saveTimer = useRef(null)
  const aiTimer = useRef(null)
  const currentId = useRef(null)

  useEffect(() => {
    if (note) {
      setTitle(note.title || '')
      setContent(note.content || '')
      setIsDirty(false)
      setAiStatus(note.summary ? 'done' : 'idle')
      currentId.current = note.id
    } else {
      setTitle('')
      setContent('')
      setIsDirty(false)
      setAiStatus('idle')
      currentId.current = null
    }
  }, [note?.id])

  const saveContent = useCallback(async (id, newTitle, newContent) => {
    if (!id) return
    try {
      await api.updateCard(id, { title: newTitle || '无标题', content: newContent })
      setIsDirty(false)
    } catch (e) {
      console.error('Save failed:', e)
    }
  }, [])

  const triggerAI = useCallback(async (id) => {
    if (!id) return
    setAiStatus('processing')
    try {
      await api.processCard(id)
      setAiStatus('done')
      onNoteUpdated?.(id)
    } catch (e) {
      setAiStatus('idle')
    }
  }, [onNoteUpdated])

  const handleChange = useCallback((newTitle, newContent) => {
    setIsDirty(true)
    const id = currentId.current
    if (!id) return

    // Debounced save
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      saveContent(id, newTitle, newContent)
      onNoteUpdated?.(id)
    }, 800)

    // AI processing after longer pause (3s of inactivity)
    if (aiTimer.current) clearTimeout(aiTimer.current)
    if (newContent.trim().length > 50) {
      aiTimer.current = setTimeout(() => {
        triggerAI(id)
      }, 3000)
    }
  }, [saveContent, triggerAI, onNoteUpdated])

  function handleTitleChange(e) {
    setTitle(e.target.value)
    handleChange(e.target.value, content)
  }

  function handleContentChange(e) {
    setContent(e.target.value)
    handleChange(title, e.target.value)
  }

  if (!note) {
    return (
      <div className="editor-area">
        <div className="empty-state">
          <div className="empty-state-icon">✦</div>
          <div className="empty-state-text">选择或新建笔记</div>
          <div className="empty-state-hint">
            <span className="kbd">⌘N</span> 新建 &nbsp; <span className="kbd">⌘K</span> 命令
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="editor-area">
      <div className="editor-toolbar">
        <div className="toolbar-left">
          <button
            className={`toolbar-btn ${mode === 'edit' ? 'active' : ''}`}
            onClick={() => setMode('edit')}
          >
            编辑
          </button>
          <button
            className={`toolbar-btn ${mode === 'preview' ? 'active' : ''}`}
            onClick={() => setMode('preview')}
          >
            预览
          </button>
        </div>
        <div className="toolbar-right">
          {isDirty && <span style={{ fontSize: 11, color: 'var(--overlay0)' }}>保存中...</span>}
          <div className={`ai-status ${aiStatus}`}>
            {aiStatus === 'processing' && <><span className="spinner" /> AI 分析中...</>}
            {aiStatus === 'done' && <><span>✓</span> AI 已增强</>}
            {aiStatus === 'idle' && note.summary && <><span>✓</span> 已分析</>}
          </div>
        </div>
      </div>

      <input
        className="title-input"
        value={title}
        onChange={handleTitleChange}
        placeholder="无标题"
      />

      <div className="editor-content">
        {mode === 'edit' ? (
          <textarea
            className="markdown-textarea"
            value={content}
            onChange={handleContentChange}
            placeholder="开始写作...

支持 Markdown 语法：
# 标题
**粗体** _斜体_
- 列表
> 引用
```代码```"
          />
        ) : (
          <div className="markdown-preview">
            {content ? (
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
            ) : (
              <p style={{ color: 'var(--surface2)' }}>暂无内容</p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
