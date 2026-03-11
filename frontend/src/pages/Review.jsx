import { useState, useEffect } from 'react'
import { api } from '../api'

const RATING_CONFIG = {
  1: { label: '重来', cls: 'btn-again', key: '1' },
  2: { label: '困难', cls: 'btn-hard', key: '2' },
  3: { label: '良好', cls: 'btn-good', key: '3' },
  4: { label: '简单', cls: 'btn-easy', key: '4' },
}

export default function Review() {
  const [queue, setQueue] = useState([])
  const [current, setCurrent] = useState(0)
  const [loading, setLoading] = useState(true)
  const [showAnswer, setShowAnswer] = useState(false)
  const [question, setQuestion] = useState(null)
  const [loadingQ, setLoadingQ] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [sessionResults, setSessionResults] = useState([])

  useEffect(() => {
    loadQueue()
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (['1','2','3','4'].includes(e.key) && showAnswer) {
        handleRate(parseInt(e.key))
      }
      if (e.key === ' ' && !showAnswer) {
        e.preventDefault()
        setShowAnswer(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showAnswer, current, queue])

  async function loadQueue() {
    setLoading(true)
    try {
      const data = await api.getDueCards()
      setQueue(data.cards)
      if (data.cards.length > 0) {
        loadQuestion(data.cards[0])
      }
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  async function loadQuestion(card) {
    setLoadingQ(true)
    setQuestion(null)
    try {
      const q = await api.getReviewQuestion(card.id)
      setQuestion(q)
    } catch (e) {
      setQuestion({ question: card.summary, hint: '', answer: card.content.slice(0, 300) })
    } finally {
      setLoadingQ(false)
    }
  }

  async function handleRate(rating) {
    if (submitting || current >= queue.length) return
    setSubmitting(true)
    const card = queue[current]
    try {
      const result = await api.submitReview(card.id, rating)
      setSessionResults(prev => [...prev, { card, rating, result }])
      const next = current + 1
      if (next >= queue.length) {
        setDone(true)
      } else {
        setCurrent(next)
        setShowAnswer(false)
        loadQuestion(queue[next])
      }
    } catch (e) {
      console.error(e)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="loading"><span className="spinner" style={{ marginRight: 8 }} /> 加载复习队列...</div>

  if (queue.length === 0) {
    return (
      <div style={{ maxWidth: 600, margin: '0 auto', textAlign: 'center', paddingTop: 60 }}>
        <div style={{ fontSize: 56, marginBottom: 16 }}>🎉</div>
        <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>今日复习已完成</div>
        <div className="text-muted" style={{ marginBottom: 24 }}>所有卡片都已复习，明天再来！</div>
      </div>
    )
  }

  if (done) {
    const ratings = sessionResults.map(r => r.rating)
    const avg = ratings.reduce((a, b) => a + b, 0) / ratings.length
    return (
      <div style={{ maxWidth: 600, margin: '0 auto', textAlign: 'center', paddingTop: 60 }}>
        <div style={{ fontSize: 56, marginBottom: 16 }}>✅</div>
        <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>本轮复习完成！</div>
        <div className="text-muted" style={{ marginBottom: 24 }}>
          复习了 {sessionResults.length} 张卡片，平均评分 {avg.toFixed(1)}
        </div>
        <div className="grid" style={{ textAlign: 'left', gap: 8, marginBottom: 24 }}>
          {sessionResults.map(({ card, rating }) => (
            <div key={card.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: 'var(--bg2)', borderRadius: 8, border: '1px solid var(--border)' }}>
              <span style={{ fontSize: 14 }}>{card.title}</span>
              <span className={`badge ${['', 'badge-learning', 'badge-learning', 'badge-review', 'badge-review'][rating]}`}>
                {['', '重来', '困难', '良好', '简单'][rating]}
              </span>
            </div>
          ))}
        </div>
        <button className="btn btn-primary" onClick={() => { setDone(false); setCurrent(0); setShowAnswer(false); setSessionResults([]); loadQueue() }}>
          继续复习
        </button>
      </div>
    )
  }

  const card = queue[current]
  const progress = (current / queue.length) * 100

  return (
    <div className="review-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div className="page-title" style={{ marginBottom: 0 }}>复习</div>
        <span className="text-muted text-sm">{current + 1} / {queue.length}</span>
      </div>

      <div className="progress-bar">
        <div className="progress-fill" style={{ width: `${progress}%` }} />
      </div>

      <div className="review-card">
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <span style={{ fontSize: 12, color: 'var(--text2)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            {card.title}
          </span>
        </div>

        {loadingQ ? (
          <div className="loading" style={{ padding: 40 }}>
            <span className="spinner" style={{ marginRight: 8 }} /> 生成问题...
          </div>
        ) : question ? (
          <>
            <div className="review-question">{question.question}</div>
            {!showAnswer && question.hint && (
              <div style={{ fontSize: 13, color: 'var(--text2)', fontStyle: 'italic' }}>
                提示: {question.hint}
              </div>
            )}
            {showAnswer && (
              <div className="review-answer">{question.answer}</div>
            )}
          </>
        ) : (
          <div className="review-question">{card.summary}</div>
        )}
      </div>

      {!showAnswer ? (
        <div style={{ textAlign: 'center' }}>
          <button className="btn btn-primary" style={{ minWidth: 160 }} onClick={() => setShowAnswer(true)}>
            显示答案 <span style={{ fontSize: 12, opacity: 0.7 }}>[空格]</span>
          </button>
        </div>
      ) : (
        <div>
          <div style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 8, textAlign: 'center' }}>评价本次复习</div>
          <div className="rating-row">
            {[1, 2, 3, 4].map(r => (
              <button
                key={r}
                className={`btn ${RATING_CONFIG[r].cls}`}
                onClick={() => handleRate(r)}
                disabled={submitting}
              >
                <span>{RATING_CONFIG[r].label}</span>
                <span className="rating-interval">
                  {card.preview_intervals?.[RATING_CONFIG[r].label === '重来' ? 'Again' : RATING_CONFIG[r].label === '困难' ? 'Hard' : RATING_CONFIG[r].label === '良好' ? 'Good' : 'Easy'] || '?'}d
                </span>
                <span className="rating-interval" style={{ opacity: 0.5 }}>[{r}]</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
