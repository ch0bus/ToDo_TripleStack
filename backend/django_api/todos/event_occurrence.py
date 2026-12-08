"""Конец события и пропущенные экземпляры. Повтор — отдельные строки серии."""

from datetime import datetime, time, timedelta

from todos.models import Event
from todos.series import event_day

DEFAULT_DURATION = timedelta(hours=1)


def occurrence_end(event: Event, occurrence_start: datetime, tz) -> datetime:
    local_start = occurrence_start.astimezone(tz)
    if event.all_day:
        nxt = local_start.date() + timedelta(days=1)
        return datetime.combine(nxt, time.min, tzinfo=tz)
    if event.end_at and event.start_at:
        duration = event.end_at - event.start_at
        if duration > timedelta(0):
            return occurrence_start + duration
    return occurrence_start + DEFAULT_DURATION


def event_has_ended(event: Event, now: datetime, tz) -> bool:
    return occurrence_end(event, event.start_at, tz) <= now


def series_key(event: Event) -> str:
    if event.series_id:
        return str(event.series_id)
    return f"id:{event.id}"


def missed_event_marks(events, now: datetime, tz, limit: int = 15):
    """Одно самое раннее открытое прошлое вхождение на серию."""
    candidates = []
    for event in events:
        if event.attended:
            continue
        if not event_has_ended(event, now, tz):
            continue
        candidates.append(event)
    candidates.sort(key=lambda item: (event_day(item), item.id))
    seen: set[str] = set()
    rows = []
    for event in candidates:
        key = series_key(event)
        if key in seen:
            continue
        seen.add(key)
        rows.append((event, event_day(event)))
        if len(rows) >= limit:
            break
    return rows
