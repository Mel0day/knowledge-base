import { useState, useRef, useEffect } from 'react'
import { api } from '../api'

function Message({ msg }) {
  return (
    <div className={`chat-message ${msg.role}`}>
      <div className="message-avatar">
        {msg.role === 'user' ? '你' : '🧠'}
      </div>
      <div>
        <div className="message-bubble" style={{ whiteSpace: 'pre-wrap' }}>
          {msg.content}
        </div>
        {msg.sources?.length > 0 && (
          <div className="sources">
            <span style={{ fontSize: 11, color: 'var(--text2)' }}>引用: </span>
            {msg.sources.map(s => (
              <span key={s.id} className="source-tag">{s.title}</span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default function Query() {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: '你好！我是你的知识助手。你可以向我提问，我会基于你的知识库回答。',
      sources: []
    }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef()

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function handleSubmit(e) {
    e.preventDefault()
    if (!input.trim() || loading) return

    const question = input.trim()
    setInput('')
    setMessages(prev => [...prev, { role: 'user', content: question }])
    setLoading(true)

    try {
      const res = await api.query(question)
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: res.answer,
        sources: res.sources || []
      }])
    } catch (e) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `出错了: ${e.message}`,
        sources: []
      }])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="chat-container">
      <div className="page-title">知识问答</div>

      <div className="chat-messages">
        {messages.map((msg, i) => <Message key={i} msg={msg} />)}
        {loading && (
          <div className="chat-message assistant">
            <div className="message-avatar">🧠</div>
            <div className="message-bubble">
              <span className="spinner" style={{ width: 16, height: 16 }} />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form className="chat-input-row" onSubmit={handleSubmit}>
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="向你的知识库提问..."
          disabled={loading}
        />
        <button type="submit" className="btn btn-primary" disabled={loading || !input.trim()}>
          发送
        </button>
      </form>
    </div>
  )
}
