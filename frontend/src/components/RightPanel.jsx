import { useState } from 'react'

const STATE_LABELS = { 0: '新卡片', 1: '学习中', 2: '复习中', 3: '重新学习' }
const STATE_CLASS = { 0: 'state-new', 1: 'state-learning', 2: 'state-review', 3: 'state-learning' }

export default function RightPanel({ note, onNoteClick, onDelete }) {
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (!note) {
    return (
      <aside className="right-panel">
        <div className="right-panel-scroll" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--overlay0)', fontSize: 13 }}>
          选择笔记查看详情
        </div>
      </aside>
    )
  }

  const review = note.review
  const state = review?.state ?? 0
  const isDue = state > 0 && review?.due_date && new Date(review.due_date + 'Z') <= new Date()

  return (
    <aside className="right-panel">
      <div className="right-panel-scroll">

        {/* Review status */}
        <div className="panel-section">
          <div className="panel-section-title">复习状态</div>
          <div className="review-panel">
            <div className="review-state">
              <span className={`state-badge ${STATE_CLASS[state]}`}>{STATE_LABELS[state]}</span>
              {review?.reps > 0 && (
                <span style={{ fontSize: 11, color: 'var(--overlay0)' }}>已复习 {review.reps} 次</span>
              )}
            </div>
            {review?.stability > 0 && (
              <div className="meta-row">
                <span className="meta-label">稳定性</span>
                <span>{review.stability.toFixed(1)} 天</span>
              </div>
            )}
            {review?.due_date && (
              <div className="meta-row">
                <span className="meta-label">下次复习</span>
                <span style={{ color: isDue ? 'var(--yellow)' : 'inherit' }}>
                  {isDue ? '现在' : new Date(review.due_date + 'Z').toLocaleDateString('zh-CN')}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* AI Summary */}
        {note.summary && (
          <div className="panel-section">
            <div className="panel-section-title">AI 摘要</div>
            <div className="panel-summary">{note.summary}</div>
          </div>
        )}

        {/* Tags */}
        {note.tags?.length > 0 && (
          <div className="panel-section">
            <div className="panel-section-title">标签</div>
            <div className="panel-tags">
              {note.tags.map(t => <span key={t} className="panel-tag">{t}</span>)}
            </div>
          </div>
        )}

        {/* Key concepts */}
        {note.key_concepts?.length > 0 && (
          <div className="panel-section">
            <div className="panel-section-title">关键概念</div>
            <div className="concept-list">
              {note.key_concepts.map(c => (
                <div key={c} className="concept-item">{c}</div>
              ))}
            </div>
          </div>
        )}

        {/* Connections / backlinks */}
        {note.connections?.length > 0 && (
          <div className="panel-section">
            <div className="panel-section-title">关联笔记 ({note.connections.length})</div>
            {note.connections.map(c => (
              <div
                key={c.id}
                className="backlink-item"
                onClick={() => onNoteClick(c.target_id === note.id ? c.source_id : c.target_id)}
              >
                <span>↗</span>
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {c.target_title || c.source_title || '相关笔记'}
                </span>
                <span style={{ fontSize: 11, color: 'var(--overlay0)' }}>{c.relation}</span>
              </div>
            ))}
          </div>
        )}

        {/* Meta */}
        <div className="panel-section">
          <div className="panel-section-title">信息</div>
          <div className="meta-row">
            <span className="meta-label">创建</span>
            <span>{new Date(note.created_at).toLocaleDateString('zh-CN')}</span>
          </div>
          {note.source && (
            <div className="meta-row">
              <span className="meta-label">来源</span>
              <a href={note.source} target="_blank" rel="noopener" style={{ color: 'var(--blue)', fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                链接
              </a>
            </div>
          )}
        </div>

        {/* Delete */}
        <div style={{ marginTop: 8 }}>
          {confirmDelete ? (
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                style={{ flex: 1, padding: '7px', background: 'rgba(243,139,168,0.2)', border: '1px solid var(--red)', borderRadius: 4, color: 'var(--red)', fontSize: 12, cursor: 'pointer' }}
                onClick={() => { onDelete(note.id); setConfirmDelete(false) }}
              >
                确认删除
              </button>
              <button
                style={{ flex: 1, padding: '7px', background: 'var(--surface0)', border: 'none', borderRadius: 4, color: 'var(--subtext0)', fontSize: 12, cursor: 'pointer' }}
                onClick={() => setConfirmDelete(false)}
              >
                取消
              </button>
            </div>
          ) : (
            <button
              style={{ width: '100%', padding: '7px', background: 'transparent', border: '1px solid var(--surface1)', borderRadius: 4, color: 'var(--overlay0)', fontSize: 12, cursor: 'pointer' }}
              onClick={() => setConfirmDelete(true)}
            >
              删除笔记
            </button>
          )}
        </div>
      </div>
    </aside>
  )
}
