import math
from dataclasses import dataclass
from datetime import datetime, timedelta
from enum import IntEnum

class Rating(IntEnum):
    Again = 1
    Hard = 2
    Good = 3
    Easy = 4

class State(IntEnum):
    New = 0
    Learning = 1
    Review = 2
    Relearning = 3

# FSRS-5 default weights
W = [0.40255, 1.18385, 3.17300, 15.6905, 7.1949, 0.5345, 1.4604, 0.0046,
     1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2700, 0.2500,
     2.9898, 0.51, 0.64]

DECAY = -0.5
FACTOR = 19.0 / 81.0

@dataclass
class FSRSCard:
    state: int = 0
    stability: float = 0.0
    difficulty: float = 5.0
    due: datetime = None
    last_review: datetime = None
    reps: int = 0
    lapses: int = 0
    elapsed_days: int = 0
    scheduled_days: int = 0

    def __post_init__(self):
        if self.due is None:
            self.due = datetime.utcnow()

def _clamp(x, lo=1.0, hi=10.0):
    return max(lo, min(hi, x))

def _forgetting_curve(t: float, s: float) -> float:
    if s <= 0:
        return 0.0
    return (1 + FACTOR * t / s) ** DECAY

def _init_ds(rating: int):
    s0 = W[rating - 1]
    d0 = _clamp(W[4] - W[5] * (rating - 3), 1, 10)
    return s0, d0

def _next_difficulty(d: float, rating: int) -> float:
    new_d = d - W[6] * (rating - 3)
    new_d = new_d + W[7] * (W[4] - new_d)
    return _clamp(new_d, 1, 10)

def _next_recall_stability(d, s, r, rating):
    hard_penalty = W[15] if rating == Rating.Hard else 1.0
    easy_bonus = W[16] if rating == Rating.Easy else 1.0
    return s * (1 + math.exp(W[8]) * (11 - d) * s**(-W[9]) *
                (math.exp(W[10] * (1 - r)) - 1) * hard_penalty * easy_bonus)

def _next_forget_stability(d, s, r):
    return W[11] * d**(-W[12]) * ((s + 1)**W[13] - 1) * math.exp(W[14] * (1 - r))

def _short_term_stability(s, rating):
    return s * math.exp(W[17] * (rating - 3 + W[18]))

def schedule_card(card: FSRSCard, rating: Rating, now: datetime = None) -> FSRSCard:
    if now is None:
        now = datetime.utcnow()

    c = FSRSCard(
        state=card.state, stability=card.stability, difficulty=card.difficulty,
        due=card.due, last_review=card.last_review, reps=card.reps,
        lapses=card.lapses, elapsed_days=card.elapsed_days,
        scheduled_days=card.scheduled_days
    )

    if c.last_review:
        c.elapsed_days = max(0, (now - c.last_review).days)

    c.last_review = now
    c.reps += 1
    r = int(rating)

    if c.state == State.New:
        s0, d0 = _init_ds(r)
        c.stability = s0
        c.difficulty = d0
        if rating == Rating.Easy:
            c.state = State.Review
            interval = max(1, round(c.stability))
        else:
            c.state = State.Learning
            interval = 1

    elif c.state in (State.Learning, State.Relearning):
        c.stability = _short_term_stability(c.stability, r)
        if rating in (Rating.Good, Rating.Easy):
            c.state = State.Review
            if rating == Rating.Easy:
                c.stability *= W[16]
            interval = max(1, round(c.stability))
        else:
            interval = 1

    else:  # Review
        elapsed = max(1, c.elapsed_days)
        r_val = _forgetting_curve(elapsed, c.stability)

        if rating == Rating.Again:
            c.state = State.Relearning
            c.lapses += 1
            c.difficulty = _next_difficulty(c.difficulty, r)
            c.stability = _next_forget_stability(c.difficulty, c.stability, r_val)
            interval = 1
        else:
            c.difficulty = _next_difficulty(c.difficulty, r)
            c.stability = _next_recall_stability(c.difficulty, c.stability, r_val, rating)
            interval = max(c.elapsed_days + 1, round(c.stability))

    c.scheduled_days = interval
    c.due = now + timedelta(days=interval)
    return c

def get_preview_intervals(card: FSRSCard, now: datetime = None) -> dict:
    if now is None:
        now = datetime.utcnow()
    result = {}
    for rating in Rating:
        scheduled = schedule_card(card, rating, now)
        result[rating.name] = scheduled.scheduled_days
    return result
