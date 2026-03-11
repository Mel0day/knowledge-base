import { useEffect, useRef, useState } from 'react'
import { api } from '../api'

export default function Graph() {
  const canvasRef = useRef()
  const [graphData, setGraphData] = useState({ nodes: [], edges: [] })
  const [loading, setLoading] = useState(true)
  const [tooltip, setTooltip] = useState(null)
  const simRef = useRef({ nodes: [], edges: [], running: false, frame: null })

  useEffect(() => {
    api.getGraph().then(data => {
      setGraphData(data)
      setLoading(false)
    })
  }, [])

  useEffect(() => {
    if (loading || !graphData.nodes.length) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')

    const W = canvas.offsetWidth
    const H = canvas.offsetHeight
    canvas.width = W
    canvas.height = H

    // Initialize positions
    const nodes = graphData.nodes.map((n, i) => ({
      ...n,
      x: W / 2 + (Math.random() - 0.5) * W * 0.6,
      y: H / 2 + (Math.random() - 0.5) * H * 0.6,
      vx: 0, vy: 0,
      radius: 12
    }))

    const edges = graphData.edges.map(e => ({
      ...e,
      source: nodes.find(n => n.id === e.source_id),
      target: nodes.find(n => n.id === e.target_id)
    })).filter(e => e.source && e.target)

    simRef.current = { nodes, edges, running: true, frame: null }

    function tick() {
      const { nodes, edges } = simRef.current

      // Repulsion
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[j].x - nodes[i].x
          const dy = nodes[j].y - nodes[i].y
          const dist = Math.sqrt(dx * dx + dy * dy) || 1
          const force = 3000 / (dist * dist)
          const fx = (dx / dist) * force
          const fy = (dy / dist) * force
          nodes[i].vx -= fx; nodes[i].vy -= fy
          nodes[j].vx += fx; nodes[j].vy += fy
        }
      }

      // Attraction
      for (const e of edges) {
        const dx = e.target.x - e.source.x
        const dy = e.target.y - e.source.y
        const dist = Math.sqrt(dx * dx + dy * dy) || 1
        const force = (dist - 120) * 0.005
        const fx = (dx / dist) * force
        const fy = (dy / dist) * force
        e.source.vx += fx; e.source.vy += fy
        e.target.vx -= fx; e.target.vy -= fy
      }

      // Center gravity
      for (const n of nodes) {
        n.vx += (W / 2 - n.x) * 0.002
        n.vy += (H / 2 - n.y) * 0.002
        n.vx *= 0.85; n.vy *= 0.85
        n.x += n.vx; n.y += n.vy
        n.x = Math.max(20, Math.min(W - 20, n.x))
        n.y = Math.max(20, Math.min(H - 20, n.y))
      }

      // Draw
      ctx.clearRect(0, 0, W, H)

      // Edges
      ctx.strokeStyle = 'rgba(45, 49, 72, 0.8)'
      ctx.lineWidth = 1.5
      for (const e of edges) {
        ctx.beginPath()
        ctx.moveTo(e.source.x, e.source.y)
        ctx.lineTo(e.target.x, e.target.y)
        ctx.stroke()
      }

      // Nodes
      for (const n of nodes) {
        const r = n.radius
        ctx.beginPath()
        ctx.arc(n.x, n.y, r, 0, Math.PI * 2)
        ctx.fillStyle = '#6c8ef5'
        ctx.fill()
        ctx.strokeStyle = '#1a1d27'
        ctx.lineWidth = 2
        ctx.stroke()

        // Label
        ctx.fillStyle = '#e2e4f0'
        ctx.font = '11px -apple-system, sans-serif'
        ctx.textAlign = 'center'
        const label = n.title.length > 12 ? n.title.slice(0, 12) + '…' : n.title
        ctx.fillText(label, n.x, n.y + r + 14)
      }

      if (simRef.current.running) {
        simRef.current.frame = requestAnimationFrame(tick)
      }
    }

    simRef.current.frame = requestAnimationFrame(tick)

    // Mouse hover
    function onMouseMove(e) {
      const rect = canvas.getBoundingClientRect()
      const mx = e.clientX - rect.left
      const my = e.clientY - rect.top
      const { nodes } = simRef.current
      let found = null
      for (const n of nodes) {
        const dx = mx - n.x, dy = my - n.y
        if (Math.sqrt(dx * dx + dy * dy) < n.radius + 4) {
          found = { node: n, x: e.clientX, y: e.clientY }
          break
        }
      }
      setTooltip(found)
      canvas.style.cursor = found ? 'pointer' : 'default'
    }

    canvas.addEventListener('mousemove', onMouseMove)

    return () => {
      simRef.current.running = false
      if (simRef.current.frame) cancelAnimationFrame(simRef.current.frame)
      canvas.removeEventListener('mousemove', onMouseMove)
    }
  }, [graphData, loading])

  if (loading) return <div className="loading"><span className="spinner" style={{ marginRight: 8 }} /> 加载图谱...</div>

  if (!graphData.nodes.length) {
    return (
      <div>
        <div className="page-title">知识图谱</div>
        <div className="empty">
          <div className="empty-icon">⬡</div>
          <div>暂无数据，添加更多卡片后图谱将自动生成</div>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div className="page-title" style={{ marginBottom: 0 }}>知识图谱</div>
        <span className="text-muted text-sm">{graphData.nodes.length} 节点 · {graphData.edges.length} 连接</span>
      </div>
      <div className="graph-container">
        <canvas ref={canvasRef} style={{ width: '100%', height: '100%' }} />
        {tooltip && (
          <div className="graph-tooltip" style={{
            left: tooltip.x - canvasRef.current?.getBoundingClientRect().left + 12,
            top: tooltip.y - canvasRef.current?.getBoundingClientRect().top - 10
          }}>
            {tooltip.node.title}
            {tooltip.node.tags?.length > 0 && (
              <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 4 }}>
                {tooltip.node.tags.slice(0, 3).join(' · ')}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
