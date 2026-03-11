import { useState, useEffect, useCallback, useRef } from 'react'
import LeftSidebar from './components/LeftSidebar'
import Editor from './components/Editor'
import RightPanel from './components/RightPanel'
import ReviewModal from './components/ReviewModal'
import GraphView from './components/GraphView'
import CommandPalette from './components/CommandPalette'
import { api } from './api'

export default function App() {
  const [notes, setNotes] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [selectedNote, setSelectedNote] = useState(null)
  const [showReview, setShowReview] = useState(false)
  const [showGraph, setShowGraph] = useState(false)
  const [showCmd, setShowCmd] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTag, setActiveTag] = useState(null)
  const [dueCount, setDueCount] = useState(0)
  const refreshRef = useRef(0)

  const loadNotes = useCallback(async (q, tag) => {
    try {
      const data = await api.getCards(q || undefined, tag || undefined)
      setNotes(data.cards || [])
    } catch (e) {
      console.error(e)
    }
  }, [])

  const loadDueCount = useCallback(async () => {
    try {
      const data = await api.getDueCards()
      setDueCount(data.count || 0)
    } catch (e) {}
  }, [])

  useEffect(() => {
    loadNotes(searchQuery, activeTag)
  }, [searchQuery, activeTag, loadNotes])

  useEffect(() => {
    loadDueCount()
  }, [loadDueCount])

  // Global keyboard shortcuts
  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setShowCmd(true)
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'n') {
        e.preventDefault()
        handleNewNote()
      }
      if (e.key === 'Escape') {
        setShowCmd(false)
        setShowGraph(false)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  async function handleNewNote() {
    try {
      const data = await api.quickCapture('', '')
      await loadNotes(searchQuery, activeTag)
      handleSelectNote(data.id)
    } catch (e) {
      console.error(e)
    }
  }

  async function handleSelectNote(id) {
    setSelectedId(id)
    try {
      const note = await api.getCard(id)
      setSelectedNote(note)
    } catch (e) {
      console.error(e)
    }
  }

  async function handleNoteUpdated(id) {
    try {
      const note = await api.getCard(id)
      setSelectedNote(note)
      await loadNotes(searchQuery, activeTag)
      await loadDueCount()
    } catch (e) {}
  }

  async function handleDeleteNote(id) {
    try {
      await api.deleteCard(id)
      if (selectedId === id) {
        setSelectedId(null)
        setSelectedNote(null)
      }
      await loadNotes(searchQuery, activeTag)
    } catch (e) {}
  }

  // Collect all tags
  const allTags = [...new Set(notes.flatMap(n => n.tags || []))].slice(0, 30)

  return (
    <div className="app">
      <LeftSidebar
        notes={notes}
        selectedId={selectedId}
        onSelect={handleSelectNote}
        onNewNote={handleNewNote}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        allTags={allTags}
        activeTag={activeTag}
        onTagClick={(t) => setActiveTag(activeTag === t ? null : t)}
        dueCount={dueCount}
        onShowReview={() => setShowReview(true)}
        onShowGraph={() => setShowGraph(true)}
        onShowCmd={() => setShowCmd(true)}
      />
      <Editor
        note={selectedNote}
        onNoteUpdated={handleNoteUpdated}
        onNewNote={handleNewNote}
      />
      <RightPanel
        note={selectedNote}
        onNoteClick={handleSelectNote}
        onDelete={handleDeleteNote}
      />

      {showReview && (
        <ReviewModal
          onClose={() => { setShowReview(false); loadDueCount(); loadNotes(searchQuery, activeTag) }}
        />
      )}
      {showGraph && (
        <GraphView onClose={() => setShowGraph(false)} onNodeClick={(id) => { setShowGraph(false); handleSelectNote(id) }} />
      )}
      {showCmd && (
        <CommandPalette
          notes={notes}
          onClose={() => setShowCmd(false)}
          onSelectNote={(id) => { setShowCmd(false); handleSelectNote(id) }}
          onNewNote={() => { setShowCmd(false); handleNewNote() }}
          onShowGraph={() => { setShowCmd(false); setShowGraph(true) }}
          onShowReview={() => { setShowCmd(false); setShowReview(true) }}
        />
      )}
    </div>
  )
}
