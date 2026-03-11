import { useEffect, useRef, useState } from 'react'
import { api } from '../api'

export default function GraphView({ onClose, onNodeClick }) {
  const canvasRef = useRef()
  const [data, setData] = useState({ nodes: [], edges: [] })
  const [loading, setLoading] = useState(true)
  const [tooltip, setTooltip] = useState(null)
  const simRef = useRef({ nodes: [], edges: [], running: false, frame: null })

  useEffect(() => {
    api.getGraph().then(d => { setData(d); setLoading(false) })
  }, [])

  useEffect(() => {
    if (loading || !data.nodes.length || !canvasRef.current) return
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const W = canvas.offsetWidth; const H = canvas.offsetHeight
    canvas.width = W; canvas.height = H

    const nodes = data.nodes.map(n => ({
      ...n,
      x: W / 2 + (Math.random() - 0.5) * W * 0.5,
      y: H / 2 + (Math.random() - 0.5) * H * 0.5,
      vx: 0, vy: 0, r: 10
    }))
    const edges = data.edges.map(e => ({
      ...e,
      source: nodes.find(n => n.id === e.source_id),
      target: nodes.find(n => n.id === e.target_id)
    })).filter(e => e.source && e.target)

    simRef.current = { nodes, edges, running: true }

    function tick() {
      const { nodes, edges } = simRef.current
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[j].x - nodes[i].x, dy = nodes[j].y - nodes[i].y
          const d = Math.sqrt(dx*dx+dy*dy) || 1, f = 4000/(d*d)
          nodes[i].vx -= dx/d*f; nodes[i].vy -= dy/d*f
          nodes[j].vx += dx/d*f; nodes[j].vy += dy/d*f
        }
      }
      for (const e of edges) {
        const dx = e.target.x - e.source.x, dy = e.target.y - e.source.y
        const d = Math.sqrt(dx*dx+dy*dy)||1, f=(d-150)*0.004
        e.source.vx += dx/d*f; e.source.vy += dy/d*f
        e.target.vx -= dx/d*f; e.target.vy -= dy/d*f
      }
      for (const n of nodes) {
        n.vx += (W/2-n.x)*0.002; n.vy += (H/2-n.y)*0.002
        n.vx *= 0.85; n.vy *= 0.85
        n.x = Math.max(20, Math.min(W-20, n.x+n.vx))
        n.y = Math.max(20, Math.min(H-20, n.y+n.vy))
      }
      ctx.clearRect(0,0,W,H)
      ctx.strokeStyle='rgba(69,71,90,0.6)'; ctx.lineWidth=1
      for (const e of edges) {
        ctx.beginPath(); ctx.moveTo(e.source.x,e.source.y); ctx.lineTo(e.target.x,e.target.y); ctx.stroke()
      }
      for (const n of nodes) {
        ctx.beginPath(); ctx.arc(n.x,n.y,n.r,0,Math.PI*2)
        ctx.fillStyle='#89b4fa'; ctx.fill()
        ctx.strokeStyle='#1e1e2e'; ctx.lineWidth=2; ctx.stroke()
        ctx.fillStyle='#cdd6f4'; ctx.font='11px -apple-system,sans-serif'; ctx.textAlign='center'
        ctx.fillText(n.title.length>14?n.title.slice(0,14)+'…':n.title, n.x, n.y+n.r+14)
      }
      if (simRef.current.running) simRef.current.frame = requestAnimationFrame(tick)
    }
    simRef.current.frame = requestAnimationFrame(tick)

    function onMove(e) {
      const rect = canvas.getBoundingClientRect()
      const mx=e.clientX-rect.left, my=e.clientY-rect.top
      let found=null
      for (const n of simRef.current.nodes) {
        const dx=mx-n.x,dy=my-n.y
        if (Math.sqrt(dx*dx+dy*dy)<n.r+4) { found={node:n,x:e.clientX,y:e.clientY}; break }
      }
      setTooltip(found); canvas.style.cursor=found?'pointer':'default'
    }
    function onClick(e) {
      const rect=canvas.getBoundingClientRect()
      const mx=e.clientX-rect.left,my=e.clientY-rect.top
      for (const n of simRef.current.nodes) {
        if (Math.sqrt((mx-n.x)**2+(my-n.y)**2)<n.r+4) { onNodeClick?.(n.id); break }
      }
    }
    canvas.addEventListener('mousemove', onMove)
    canvas.addEventListener('click', onClick)
    return () => {
      simRef.current.running=false
      if (simRef.current.frame) cancelAnimationFrame(simRef.current.frame)
      canvas.removeEventListener('mousemove', onMove)
      canvas.removeEventListener('click', onClick)
    }
  }, [data, loading])

  return (
    <div className="graph-overlay">
      <div className="graph-toolbar">
        <div className="graph-title">⬡ 知识图谱 · {data.nodes.length} 节点 · {data.edges.length} 连接</div>
        <button className="close-btn" onClick={onClose}>关闭 Esc</button>
      </div>
      <div className="graph-canvas-container">
        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--overlay0)' }}>
            <span className="spinner" style={{ marginRight: 8 }} /> 加载中...
          </div>
        ) : data.nodes.length === 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--overlay0)', fontSize: 14 }}>
            暂无数据，添加更多笔记后图谱将自动生成
          </div>
        ) : (
          <>
            <canvas ref={canvasRef} style={{ width: '100%', height: '100%' }} />
            {tooltip && (
              <div style={{
                position: 'absolute',
                left: tooltip.x - canvasRef.current?.getBoundingClientRect().left + 12,
                top: tooltip.y - canvasRef.current?.getBoundingClientRect().top - 10,
                background: 'var(--surface0)',
                border: '1px solid var(--surface1)',
                borderRadius: 6,
                padding: '6px 10px',
                fontSize: 12,
                pointerEvents: 'none',
                maxWidth: 180,
                zIndex: 10
              }}>
                {tooltip.node.title}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
