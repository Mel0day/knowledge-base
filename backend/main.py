import uuid
import json
from datetime import datetime, timezone
from typing import Optional
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import chromadb
from chromadb.utils import embedding_functions

from database import init_db, get_db
from fsrs import FSRSCard, Rating, State, schedule_card, get_preview_intervals
from ai_service import generate_knowledge_card, find_connections, query_knowledge_base, generate_review_question

# ChromaDB setup
chroma_client = chromadb.PersistentClient(path="./chroma_db")
ef = embedding_functions.DefaultEmbeddingFunction()
collection = chroma_client.get_or_create_collection(
    name="knowledge_cards",
    embedding_function=ef,
    metadata={"hnsw:space": "cosine"}
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield

app = FastAPI(title="Knowledge Base API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Models ---
class CaptureRequest(BaseModel):
    content: str
    source: Optional[str] = ""

class NoteUpdateRequest(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None

class ReviewRequest(BaseModel):
    rating: int  # 1=Again, 2=Hard, 3=Good, 4=Easy

class QueryRequest(BaseModel):
    question: str
    top_k: Optional[int] = 5

# --- Helpers ---
def row_to_card(row) -> dict:
    d = dict(row)
    d["tags"] = json.loads(d.get("tags", "[]"))
    d["key_concepts"] = json.loads(d.get("key_concepts", "[]"))
    return d

def get_fsrs_card(conn, card_id: str) -> FSRSCard:
    row = conn.execute(
        "SELECT * FROM card_reviews WHERE card_id = ?", (card_id,)
    ).fetchone()
    if not row:
        return FSRSCard()
    r = dict(row)
    return FSRSCard(
        state=r["state"],
        stability=r["stability"],
        difficulty=r["difficulty"],
        due=datetime.fromisoformat(r["due_date"]) if r["due_date"] else datetime.utcnow(),
        last_review=datetime.fromisoformat(r["last_review"]) if r["last_review"] else None,
        reps=r["reps"],
        lapses=r["lapses"],
        elapsed_days=r["elapsed_days"],
        scheduled_days=r["scheduled_days"]
    )

def save_fsrs_card(conn, card_id: str, fsrs: FSRSCard):
    existing = conn.execute(
        "SELECT id FROM card_reviews WHERE card_id = ?", (card_id,)
    ).fetchone()
    if existing:
        conn.execute("""
            UPDATE card_reviews SET
                due_date=?, stability=?, difficulty=?, elapsed_days=?,
                scheduled_days=?, reps=?, lapses=?, state=?, last_review=?
            WHERE card_id=?
        """, (
            fsrs.due.isoformat(), fsrs.stability, fsrs.difficulty,
            fsrs.elapsed_days, fsrs.scheduled_days, fsrs.reps,
            fsrs.lapses, fsrs.state,
            fsrs.last_review.isoformat() if fsrs.last_review else None,
            card_id
        ))
    else:
        conn.execute("""
            INSERT INTO card_reviews
            (id, card_id, due_date, stability, difficulty, elapsed_days,
             scheduled_days, reps, lapses, state, last_review)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            str(uuid.uuid4()), card_id,
            fsrs.due.isoformat(), fsrs.stability, fsrs.difficulty,
            fsrs.elapsed_days, fsrs.scheduled_days, fsrs.reps,
            fsrs.lapses, fsrs.state,
            fsrs.last_review.isoformat() if fsrs.last_review else None
        ))

# --- Routes ---

@app.post("/api/capture")
async def capture(req: CaptureRequest):
    if not req.content.strip():
        raise HTTPException(400, "Content cannot be empty")

    # AI processing
    ai_result = generate_knowledge_card(req.content, req.source)

    card_id = str(uuid.uuid4())
    conn = get_db()

    try:
        conn.execute("""
            INSERT INTO knowledge_cards (id, title, summary, content, source, tags, key_concepts)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (
            card_id,
            ai_result["title"],
            ai_result["summary"],
            req.content,
            req.source or "",
            json.dumps(ai_result.get("tags", []), ensure_ascii=False),
            json.dumps(ai_result.get("key_concepts", []), ensure_ascii=False)
        ))

        # Initialize FSRS review record
        fsrs = FSRSCard()
        save_fsrs_card(conn, card_id, fsrs)
        conn.commit()
    finally:
        conn.close()

    # Add to ChromaDB
    embed_text = f"{ai_result['title']} {ai_result['summary']} {' '.join(ai_result.get('tags', []))}"
    collection.add(
        documents=[embed_text],
        ids=[card_id],
        metadatas=[{"title": ai_result["title"], "tags": json.dumps(ai_result.get("tags", []))}]
    )

    # Find connections
    conn = get_db()
    try:
        existing = [row_to_card(r) for r in conn.execute(
            "SELECT * FROM knowledge_cards WHERE id != ? LIMIT 20", (card_id,)
        ).fetchall()]

        if existing:
            new_card_data = {"id": card_id, **ai_result}
            connections = find_connections(new_card_data, existing)
            for conn_data in connections:
                try:
                    conn.execute("""
                        INSERT OR IGNORE INTO card_connections (id, source_id, target_id, relation, strength)
                        VALUES (?, ?, ?, ?, ?)
                    """, (
                        str(uuid.uuid4()), card_id, conn_data["id"],
                        conn_data.get("relation", "related"),
                        conn_data.get("strength", 0.7)
                    ))
                except Exception:
                    pass
        conn.commit()
    finally:
        conn.close()

    return {"id": card_id, "card": ai_result, "message": "Knowledge card created successfully"}


@app.get("/api/cards")
async def list_cards(search: Optional[str] = None, tag: Optional[str] = None):
    conn = get_db()
    try:
        if search:
            results = collection.query(
                query_texts=[search],
                n_results=min(20, collection.count()) if collection.count() > 0 else 1
            )
            ids = results["ids"][0] if results["ids"] else []
            if ids:
                placeholders = ",".join(["?" for _ in ids])
                cards = [row_to_card(r) for r in conn.execute(
                    f"SELECT * FROM knowledge_cards WHERE id IN ({placeholders})", ids
                ).fetchall()]
            else:
                cards = []
        elif tag:
            all_cards = [row_to_card(r) for r in conn.execute(
                "SELECT * FROM knowledge_cards ORDER BY created_at DESC"
            ).fetchall()]
            cards = [c for c in all_cards if tag in c.get("tags", [])]
        else:
            cards = [row_to_card(r) for r in conn.execute(
                "SELECT * FROM knowledge_cards ORDER BY created_at DESC"
            ).fetchall()]

        # Attach review stats
        for card in cards:
            review = conn.execute(
                "SELECT * FROM card_reviews WHERE card_id = ?", (card["id"],)
            ).fetchone()
            if review:
                card["review"] = dict(review)
            else:
                card["review"] = None

        return {"cards": cards, "total": len(cards)}
    finally:
        conn.close()


@app.get("/api/cards/{card_id}")
async def get_card(card_id: str):
    conn = get_db()
    try:
        row = conn.execute("SELECT * FROM knowledge_cards WHERE id = ?", (card_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Card not found")
        card = row_to_card(row)
        review = conn.execute("SELECT * FROM card_reviews WHERE card_id = ?", (card_id,)).fetchone()
        card["review"] = dict(review) if review else None

        # Get connections
        conns = conn.execute("""
            SELECT cc.*, kc.title as target_title
            FROM card_connections cc
            JOIN knowledge_cards kc ON cc.target_id = kc.id
            WHERE cc.source_id = ?
            UNION
            SELECT cc.*, kc.title as source_title
            FROM card_connections cc
            JOIN knowledge_cards kc ON cc.source_id = kc.id
            WHERE cc.target_id = ?
        """, (card_id, card_id)).fetchall()
        card["connections"] = [dict(c) for c in conns]
        return card
    finally:
        conn.close()


@app.patch("/api/cards/{card_id}")
async def update_card(card_id: str, req: NoteUpdateRequest):
    conn = get_db()
    try:
        row = conn.execute("SELECT * FROM knowledge_cards WHERE id = ?", (card_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Card not found")
        card = row_to_card(row)
        new_title = req.title if req.title is not None else card["title"]
        new_content = req.content if req.content is not None else card["content"]
        conn.execute(
            "UPDATE knowledge_cards SET title=?, content=?, updated_at=CURRENT_TIMESTAMP WHERE id=?",
            (new_title, new_content, card_id)
        )
        conn.commit()
        return {"id": card_id, "title": new_title}
    finally:
        conn.close()


@app.post("/api/cards/{card_id}/process")
async def process_card(card_id: str):
    """Re-run AI processing on a card"""
    conn = get_db()
    try:
        row = conn.execute("SELECT * FROM knowledge_cards WHERE id = ?", (card_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Card not found")
        card = row_to_card(row)
        ai_result = generate_knowledge_card(card["content"], card.get("source", ""))
        conn.execute("""
            UPDATE knowledge_cards SET title=?, summary=?, tags=?, key_concepts=?, updated_at=CURRENT_TIMESTAMP
            WHERE id=?
        """, (
            ai_result["title"],
            ai_result["summary"],
            json.dumps(ai_result.get("tags", []), ensure_ascii=False),
            json.dumps(ai_result.get("key_concepts", []), ensure_ascii=False),
            card_id
        ))
        # Update vector store
        embed_text = f"{ai_result['title']} {ai_result['summary']} {' '.join(ai_result.get('tags', []))}"
        try:
            collection.delete(ids=[card_id])
        except:
            pass
        collection.add(
            documents=[embed_text],
            ids=[card_id],
            metadatas=[{"title": ai_result["title"], "tags": json.dumps(ai_result.get("tags", []))}]
        )
        conn.commit()
        return {**ai_result, "id": card_id}
    finally:
        conn.close()


@app.post("/api/quick-capture")
async def quick_capture(req: CaptureRequest):
    """Create note immediately without AI processing"""
    card_id = str(uuid.uuid4())
    # Use first line as title, or default for empty content
    stripped = req.content.strip()
    if stripped:
        lines = stripped.split('\n')
        title = lines[0].lstrip('#').strip()[:80] if lines else "无标题"
    else:
        title = "无标题"
    conn = get_db()
    try:
        conn.execute("""
            INSERT INTO knowledge_cards (id, title, summary, content, source, tags, key_concepts)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (card_id, title, "", req.content, req.source or "", "[]", "[]"))
        fsrs = FSRSCard()
        save_fsrs_card(conn, card_id, fsrs)
        conn.commit()
    finally:
        conn.close()
    return {"id": card_id, "title": title}


@app.delete("/api/cards/{card_id}")
async def delete_card(card_id: str):
    conn = get_db()
    try:
        result = conn.execute("DELETE FROM knowledge_cards WHERE id = ?", (card_id,))
        conn.commit()
        if result.rowcount == 0:
            raise HTTPException(404, "Card not found")
        try:
            collection.delete(ids=[card_id])
        except Exception:
            pass
        return {"message": "Deleted"}
    finally:
        conn.close()


@app.get("/api/review/due")
async def get_due_cards(limit: int = 20):
    conn = get_db()
    try:
        now = datetime.utcnow().isoformat()
        due_reviews = conn.execute("""
            SELECT cr.card_id FROM card_reviews cr
            WHERE cr.due_date <= ? AND cr.state != 0
            ORDER BY cr.due_date ASC
            LIMIT ?
        """, (now, limit)).fetchall()

        new_cards = conn.execute("""
            SELECT kc.id FROM knowledge_cards kc
            JOIN card_reviews cr ON kc.id = cr.card_id
            WHERE cr.state = 0
            ORDER BY kc.created_at ASC
            LIMIT ?
        """, (limit - len(due_reviews),)).fetchall()

        card_ids = [r["card_id"] for r in due_reviews] + [r["id"] for r in new_cards]

        cards = []
        for cid in card_ids:
            row = conn.execute("SELECT * FROM knowledge_cards WHERE id = ?", (cid,)).fetchone()
            if row:
                card = row_to_card(row)
                fsrs = get_fsrs_card(conn, cid)
                card["fsrs_state"] = fsrs.state
                card["preview_intervals"] = get_preview_intervals(fsrs)
                cards.append(card)

        return {"cards": cards, "count": len(cards)}
    finally:
        conn.close()


@app.post("/api/review/{card_id}")
async def submit_review(card_id: str, req: ReviewRequest):
    if req.rating not in [1, 2, 3, 4]:
        raise HTTPException(400, "Rating must be 1-4")

    conn = get_db()
    try:
        row = conn.execute("SELECT id FROM knowledge_cards WHERE id = ?", (card_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Card not found")

        fsrs = get_fsrs_card(conn, card_id)
        updated = schedule_card(fsrs, Rating(req.rating))
        save_fsrs_card(conn, card_id, updated)
        conn.commit()

        return {
            "next_review": updated.due.isoformat(),
            "interval_days": updated.scheduled_days,
            "stability": round(updated.stability, 2),
            "state": updated.state
        }
    finally:
        conn.close()


@app.get("/api/review/question/{card_id}")
async def get_review_question(card_id: str):
    conn = get_db()
    try:
        row = conn.execute("SELECT * FROM knowledge_cards WHERE id = ?", (card_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Card not found")
        card = row_to_card(row)
        question = generate_review_question(card)
        return question
    finally:
        conn.close()


@app.post("/api/query")
async def query(req: QueryRequest):
    if not req.question.strip():
        raise HTTPException(400, "Question cannot be empty")

    count = collection.count()
    if count == 0:
        return {"answer": "知识库为空，请先添加知识卡片。", "sources": []}

    n = min(req.top_k, count)
    results = collection.query(query_texts=[req.question], n_results=n)
    ids = results["ids"][0] if results["ids"] else []

    conn = get_db()
    try:
        context_cards = []
        for cid in ids:
            row = conn.execute("SELECT * FROM knowledge_cards WHERE id = ?", (cid,)).fetchone()
            if row:
                context_cards.append(row_to_card(row))

        answer = query_knowledge_base(req.question, context_cards)
        return {
            "answer": answer,
            "sources": [{"id": c["id"], "title": c["title"]} for c in context_cards]
        }
    finally:
        conn.close()


@app.get("/api/graph")
async def get_graph():
    conn = get_db()
    try:
        cards = [row_to_card(r) for r in conn.execute(
            "SELECT id, title, tags FROM knowledge_cards"
        ).fetchall()]
        connections = [dict(r) for r in conn.execute(
            "SELECT source_id, target_id, relation, strength FROM card_connections"
        ).fetchall()]

        return {
            "nodes": [{"id": c["id"], "title": c["title"], "tags": c["tags"]} for c in cards],
            "edges": connections
        }
    finally:
        conn.close()


@app.get("/api/stats")
async def get_stats():
    conn = get_db()
    try:
        total = conn.execute("SELECT COUNT(*) as n FROM knowledge_cards").fetchone()["n"]
        now = datetime.utcnow().isoformat()
        due = conn.execute(
            "SELECT COUNT(*) as n FROM card_reviews WHERE due_date <= ? AND state > 0", (now,)
        ).fetchone()["n"]
        new_count = conn.execute(
            "SELECT COUNT(*) as n FROM card_reviews WHERE state = 0"
        ).fetchone()["n"]
        reviewed = conn.execute(
            "SELECT COUNT(*) as n FROM card_reviews WHERE last_review IS NOT NULL"
        ).fetchone()["n"]
        connections = conn.execute(
            "SELECT COUNT(*) as n FROM card_connections"
        ).fetchone()["n"]

        return {
            "total_cards": total,
            "due_for_review": due,
            "new_cards": new_count,
            "reviewed_cards": reviewed,
            "total_connections": connections
        }
    finally:
        conn.close()
