import sqlite3
import json
from pathlib import Path

DB_PATH = Path(__file__).parent / "knowledge.db"

def get_db():
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn

def init_db():
    conn = get_db()
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS knowledge_cards (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            summary TEXT NOT NULL,
            content TEXT NOT NULL,
            source TEXT DEFAULT '',
            tags TEXT DEFAULT '[]',
            key_concepts TEXT DEFAULT '[]',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS card_reviews (
            id TEXT PRIMARY KEY,
            card_id TEXT NOT NULL UNIQUE,
            due_date TEXT NOT NULL,
            stability REAL DEFAULT 0.0,
            difficulty REAL DEFAULT 5.0,
            elapsed_days INTEGER DEFAULT 0,
            scheduled_days INTEGER DEFAULT 0,
            reps INTEGER DEFAULT 0,
            lapses INTEGER DEFAULT 0,
            state INTEGER DEFAULT 0,
            last_review TEXT,
            FOREIGN KEY (card_id) REFERENCES knowledge_cards(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS card_connections (
            id TEXT PRIMARY KEY,
            source_id TEXT NOT NULL,
            target_id TEXT NOT NULL,
            relation TEXT DEFAULT 'related',
            strength REAL DEFAULT 1.0,
            FOREIGN KEY (source_id) REFERENCES knowledge_cards(id) ON DELETE CASCADE,
            FOREIGN KEY (target_id) REFERENCES knowledge_cards(id) ON DELETE CASCADE,
            UNIQUE(source_id, target_id)
        );
    """)
    conn.commit()
    conn.close()
