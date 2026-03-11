import { useMemo } from 'react'

const STATE_LABELS = { 0: 'new', 1: 'learning', 2: 'review', 3: 'relearning' }

export default function LeftSidebar({
  notes, selectedId, onSelect, onNewNote,
  searchQuery, onSearchChange,
  allTags, activeTag, onTagClick,
  dueCount, onShowReview, onShowGraph, onShowCmd
}) {
  const sortedNotes = useMemo(() =>
    [...notes].sort((a, b) => new Date(b.updated_at || b.created_at) - new Date(a.updated_at || a.created_at)),
    [notes]
  )

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-title">
          <span>🧠 知识库</span>
          <span style={{ fontSize: 11, fontWeight: 400 }}>{notes.length} 篇</span>
        </div>
        <input
          className="search-input"
          placeholder="搜索..."
          value={searchQuery}
          onChange={e => onSearchChange(e.target.value)}
        />
      </div>

      <div className="sidebar-actions">
        <button className="btn-new" onClick={onNewNote}>
          <span style={{ fontSize: 16 }}>+</span> 新建笔记
        </button>
      </div>

      {/* Due review indicator */}
      {dueCount > 0 && (
        <div
          style={{
            margin: '0 8px 6px',
            padding: '8px 10px',
            background: 'rgba(249,226,175,0.1)',
            border: '1px solid rgba(249,226,175,0.25)',
            borderRadius: 6,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 12,
            color: 'var(--yellow)'
          }}
          onClick={onShowReview}
        >
          <span>⟳</span>
          <span>{dueCount} 张待复习</span>
        </div>
      )}

      <div className="note-list">
        {sortedNotes.length === 0 ? (
          <div className="no-notes">
            {searchQuery ? '无搜索结果' : '暂无笔记\n点击「新建笔记」开始'}
          </div>
        ) : (
          sortedNotes.map(note => {
            const isDue = note.review?.state > 0 &&
              note.review?.due_date &&
              new Date(note.review.due_date + 'Z') <= new Date()
            return (
              <div
                key={note.id}
                className={`note-item ${selectedId === note.id ? 'active' : ''}`}
                onClick={() => onSelect(note.id)}
              >
                <div className="note-item-title">
                  {note.title || '无标题'}
                </div>
                <div className="note-item-meta">
                  {isDue && <span className="review-dot" title="待复习" />}
                  <span>{new Date(note.updated_at || note.created_at).toLocaleDateString('zh-CN')}</span>
                  {note.tags?.length > 0 && (
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {note.tags[0]}
                    </span>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>

      {allTags.length > 0 && (
        <div className="tag-section">
          <div className="tag-section-title">标签</div>
          <div className="tag-list">
            {allTags.map(tag => (
              <span
                key={tag}
                className={`tag-chip ${activeTag === tag ? 'active' : ''}`}
                onClick={() => onTagClick(tag)}
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      )}

      <div style={{ padding: '8px 12px', borderTop: '1px solid var(--surface0)', display: 'flex', gap: 6 }}>
        <button
          style={{ flex: 1, padding: '6px', background: 'var(--surface0)', border: 'none', borderRadius: 4, color: 'var(--subtext0)', fontSize: 12, cursor: 'pointer' }}
          onClick={onShowGraph}
        >
          ⬡ 图谱
        </button>
        <button
          style={{ flex: 1, padding: '6px', background: 'var(--surface0)', border: 'none', borderRadius: 4, color: 'var(--subtext0)', fontSize: 12, cursor: 'pointer' }}
          onClick={onShowCmd}
          title="⌘K"
        >
          ⌘ 命令
        </button>
      </div>
    </aside>
  )
}
