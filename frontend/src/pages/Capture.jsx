import { useState } from 'react'
import { api } from '../api'

export default function Capture({ onCapture }) {
  const [content, setContent] = useState('')
  const [source, setSource] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    if (!content.trim()) return
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const data = await api.capture(content, source)
      setResult(data)
      setContent('')
      setSource('')
      onCapture?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ maxWidth: 720 }}>
      <div className="page-title">捕获知识</div>

      <div className="card" style={{ marginBottom: 20 }}>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <div className="section-title">内容</div>
            <textarea
              value={content}
              onChange={e => setContent(e.target.value)}
              placeholder="粘贴文章、笔记、想法... 支持 Markdown"
              rows={10}
              style={{ resize: 'vertical' }}
            />
          </div>
          <div>
            <div className="section-title">来源 URL（可选）</div>
            <input
              type="url"
              value={source}
              onChange={e => setSource(e.target.value)}
              placeholder="https://..."
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading || !content.trim()}
              style={{ minWidth: 120 }}
            >
              {loading ? <><span className="spinner" style={{ width: 16, height: 16 }} /> 生成中...</> : '✦ 生成卡片'}
            </button>
          </div>
        </form>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {result && (
        <div className="card" style={{ borderColor: 'var(--accent)', animation: 'fadeIn 0.3s' }}>
          <div className="alert alert-success" style={{ marginBottom: 16 }}>✓ 知识卡片已创建</div>
          <div className="card-title" style={{ fontSize: 18, marginBottom: 12 }}>{result.card.title}</div>
          <div className="content-body" style={{ marginBottom: 16 }}>{result.card.summary}</div>

          {result.card.key_concepts?.length > 0 && (
            <>
              <div className="section-title">关键概念</div>
              <div className="concepts-list" style={{ marginBottom: 16 }}>
                {result.card.key_concepts.map(c => (
                  <span key={c} className="concept-tag">{c}</span>
                ))}
              </div>
            </>
          )}

          {result.card.tags?.length > 0 && (
            <div className="card-tags">
              {result.card.tags.map(t => <span key={t} className="tag">{t}</span>)}
            </div>
          )}

          {result.card.question && (
            <div style={{ marginTop: 16, padding: 16, background: 'var(--bg3)', borderRadius: 8 }}>
              <div className="section-title" style={{ marginTop: 0 }}>复习问题</div>
              <div style={{ fontSize: 14, marginBottom: 8 }}>{result.card.question}</div>
              <div style={{ fontSize: 13, color: 'var(--text2)' }}>{result.card.answer}</div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
