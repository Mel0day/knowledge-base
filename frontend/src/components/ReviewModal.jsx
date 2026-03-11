import { useState, useEffect } from 'react'
import { api } from '../api'

const RATINGS = [
  { val: 1, label: '忘了', cls: 'rating-btn-again', key: '1' },
  { val: 2, label: '困难', cls: 'rating-btn-hard', key: '2' },
  { val: 3, label: '良好', cls: 'rating-btn-good', key: '3' },
  { val: 4, label: '简单', cls: 'rating-btn-easy', key: '4' },
]

export default function ReviewModal({ onClose }) {
  const [queue, setQueue] = useState([])
  const [current, setCurrent] = useState(0)
  const [question, setQuestion] = useState(null)
  const [showAnswer, setShowAnswer] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    api.getDueCards().then(d => {
      setQueue(d.cards || [])
      setLoading(false)
      if (d.cards?.length) loadQuestion(d.cards[0])
    })
  }, [])

  useEffect(() => {
    const handler = (e) => {
      if (['1','2','3','4'].includes(e.key) && showAnswer) handleRate(parseInt(e.key))
      if (e.key === ' ' && !showAnswer) { e.preventDefault(); setShowAnswer(true) }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [showAnswer, current, queue])

  async function loadQuestion(card) {
    try {
      const q = await api.getReviewQuestion(card.id)
      setQuestion(q)
    } catch {
      setQuestion({ question: card.summary || card.title, hint: '', answer: card.content?.slice(0, 200) || '' })
    }
  }

  async function handleRate(rating) {
    if (submitting || current >= queue.length) return
    setSubmitting(true)
    try {
      await api.submitReview(queue[current].id, rating)
      const next = current + 1
      if (next >= queue.length) {
        setDone(true)
      } else {
        setCurrent(next)
        setShowAnswer(false)
        setQuestion(null)
        loadQuestion(queue[next])
      }
    } finally {
      setSubmitting(false)
    }
  }

  const card = queue[current]
  const progress = queue.length ? (current / queue.length) * 100 : 0

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="review-modal" onClick={e => e.stopPropagation()}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--overlay0)' }}>
            <span className="spinner" style={{ width: 24, height: 24 }} />
          </div>
        ) : queue.length === 0 || done ? (
          <div style={{ textAlign: 'center', padding: 24 }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>{done ? '✅' : '🎉'}</div>
            <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 8 }}>
              {done ? `完成！复习了 ${queue.length} 张` : '今日复习已全部完成'}
            </div>
            <div style={{ color: 'var(--overlay0)', fontSize: 13, marginBottom: 20 }}>明天继续保持</div>
            <button className="review-due-btn" onClick={onClose}>关闭</button>
          </div>
        ) : (
          <>
            <div className="review-modal-header">
              <div className="review-modal-title">{card?.title}</div>
              <div className="review-progress">
                <div className="progress-bar">
                  <div className="progress-fill" style={{ width: `${progress}%` }} />
                </div>
                <span>{current + 1}/{queue.length}</span>
              </div>
            </div>

            {question ? (
              <>
                <div className="review-question">{question.question}</div>
                {!showAnswer && question.hint && (
                  <div className="review-hint">提示: {question.hint}</div>
                )}
                {showAnswer ? (
                  <div className="review-answer-area">{question.answer}</div>
                ) : (
                  <button className="show-answer-btn" onClick={() => setShowAnswer(true)}>
                    显示答案 <span style={{ opacity: 0.5, fontSize: 12 }}>[空格]</span>
                  </button>
                )}
              </>
            ) : (
              <div style={{ textAlign: 'center', padding: 24 }}>
                <span className="spinner" />
              </div>
            )}

            {showAnswer && (
              <div className="rating-grid">
                {RATINGS.map(r => (
                  <button
                    key={r.val}
                    className={`rating-btn ${r.cls}`}
                    onClick={() => handleRate(r.val)}
                    disabled={submitting}
                  >
                    <span>{r.label}</span>
                    <span className="rating-interval">
                      {card?.preview_intervals?.[r.val === 1 ? 'Again' : r.val === 2 ? 'Hard' : r.val === 3 ? 'Good' : 'Easy'] || '?'}d
                    </span>
                    <span className="rating-interval" style={{ opacity: 0.4 }}>[{r.key}]</span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
