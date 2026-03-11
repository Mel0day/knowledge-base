import { useState, useEffect, useCallback } from 'react'
import { api } from '../api'

function CardModal({ card, onClose, onDelete }) {
  const STATE_LABELS = { 0: '新卡片', 1: '学习中', 2: '复习中', 3: '重新学习' }
  const STATE_CLASS = { 0: 'badge-new', 1: 'badge-learning', 2: 'badge-review', 3: 'badge-learning' }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">{card.title}</div>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        {card.review && (
          <div style={{ marginBottom: 16, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className={`badge ${STATE_CLASS[card.review.state] || 'badge-new'}`}>
              {STATE_LABELS[card.review.state] || '新卡片'}
            </span>
            {card.review.reps > 0 && (
              <span className="text-muted text-xs">复习 {card.review.reps} 次</span>
            )}
            {card.review.due_date && (
              <span className="text-muted text-xs">
                下次: {new Date(card.review.due_date + 'Z').toLocaleDateString('zh-CN')}
              </span>
            )}
          </div>
        )}

        <div className="section-title">摘要</div>
        <div className="content-body" style={{ marginBottom: 12 }}>{card.summary}</div>

        <div className="section-title">原始内容</div>
        <div className="content-body" style={{
          maxHeight: 200, overflowY: 'auto', padding: 12,
          background: 'var(--bg3)', borderRadius: 8, marginBottom: 12
        }}>
          {card.content}
        </div>

        {card.key_concepts?.length > 0 && (
          <>
            <div className="section-title">关键概念</div>
            <div className="concepts-list" style={{ marginBottom: 12 }}>
              {card.key_concepts.map(c => <span key={c} className="concept-tag">{c}</span>)}
            </div>
          </>
        )}

        {card.tags?.length > 0 && (
          <>
            <div className="section-title">标签</div>
            <div className="card-tags" style={{ marginBottom: 12 }}>
              {card.tags.map(t => <span key={t} className="tag">{t}</span>)}
            </div>
          </>
        )}

        {card.connections?.length > 0 && (
          <>
            <div className="section-title">相关卡片 ({card.connections.length})</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {card.connections.map(c => (
                <div key={c.id} style={{
                  padding: '8px 12px', background: 'var(--bg3)',
                  borderRadius: 8, fontSize: 13
                }}>
                  <span>{c.target_title || c.source_title}</span>
                  <span className="text-muted" style={{ marginLeft: 8 }}>· {c.relation}</span>
                </div>
              ))}
            </div>
          </>
        )}

        {card.source && (
          <div style={{ marginTop: 12 }}>
            <div className="section-title">来源</div>
            <a href={card.source} target="_blank" rel="noopener noreferrer"
              style={{ color: 'var(--accent)', fontSize: 13 }}>{card.source}</a>
          </div>
        )}

        <div style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end' }}>
          <button className="btn btn-danger" onClick={() => onDelete(card.id)}>删除</button>
        </div>
      </div>
    </div>
  )
}

export default function Cards() {
  const [cards, setCards] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [selected, setSelected] = useState(null)
  const [fullCard, setFullCard] = useState(null)

  const load = useCallback(async (q) => {
    setLoading(true)
    try {
      const data = await api.getCards(q || undefined)
      setCards(data.cards)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  async function handleSearch(e) {
    e.preventDefault()
    setSearch(searchInput)
    load(searchInput)
  }

  async function handleCardClick(card) {
    setSelected(card)
    try {
      const full = await api.getCard(card.id)
      setFullCard(full)
    } catch (e) {
      console.error(e)
    }
  }

  async function handleDelete(id) {
    await api.deleteCard(id)
    setSelected(null)
    setFullCard(null)
    load(search)
  }

  const STATE_CLASS = { 0: 'badge-new', 1: 'badge-learning', 2: 'badge-review', 3: 'badge-learning' }
  const STATE_LABELS = { 0: '新', 1: '学习', 2: '复习', 3: '重学' }

  return (
    <div>
      <div className="page-title">卡片库</div>

      <form className="search-bar" onSubmit={handleSearch}>
        <input
          type="text"
          value={searchInput}
          onChange={e => setSearchInput(e.target.value)}
          placeholder="语义搜索..."
        />
        <button type="submit" className="btn btn-primary">搜索</button>
        {search && (
          <button type="button" className="btn btn-secondary" onClick={() => { setSearchInput(''); setSearch(''); load() }}>
            清除
          </button>
        )}
      </form>

      {loading ? (
        <div className="loading"><span className="spinner" style={{ marginRight: 8 }} /> 加载中...</div>
      ) : cards.length === 0 ? (
        <div className="empty">
          <div className="empty-icon">◈</div>
          <div>{search ? '未找到相关卡片' : '暂无卡片，去捕获知识吧'}</div>
        </div>
      ) : (
        <div className="grid grid-2">
          {cards.map(card => (
            <div key={card.id} className="knowledge-card" onClick={() => handleCardClick(card)}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span className={`badge ${STATE_CLASS[card.review?.state ?? 0]}`}>
                  {STATE_LABELS[card.review?.state ?? 0]}
                </span>
                <span className="text-xs text-muted">
                  {new Date(card.created_at).toLocaleDateString('zh-CN')}
                </span>
              </div>
              <div className="card-title">{card.title}</div>
              <div className="card-summary">{card.summary}</div>
              {card.tags?.length > 0 && (
                <div className="card-tags">
                  {card.tags.slice(0, 3).map(t => <span key={t} className="tag">{t}</span>)}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {selected && (
        <CardModal
          card={fullCard || selected}
          onClose={() => { setSelected(null); setFullCard(null) }}
          onDelete={handleDelete}
        />
      )}
    </div>
  )
}
