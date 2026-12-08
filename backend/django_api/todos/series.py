"""Материальные экземпляры повтора: обычные Todo/Event на каждый день серии."""

from __future__ import annotations

from calendar import monthrange
from datetime import date, datetime, timedelta
from uuid import uuid4

from django.db import transaction
from django.utils import timezone

from todos.models import Event, Recurrence, Status, Subtask, Todo

HORIZON_DAYS = 90
MAX_STEPS = 400
SERIES_THIS = "this"
SERIES_FUTURE = "future"
SERIES_ALL = "all"


def is_recurring(value: str | None) -> bool:
    return value in (Recurrence.DAILY, Recurrence.WEEKLY, Recurrence.MONTHLY)


def next_occurrence(start: datetime, recurrence: str) -> datetime | None:
    if recurrence == Recurrence.DAILY:
        return start + timedelta(days=1)
    if recurrence == Recurrence.WEEKLY:
        return start + timedelta(weeks=1)
    if recurrence != Recurrence.MONTHLY:
        return None
    year = start.year + (1 if start.month == 12 else 0)
    month = 1 if start.month == 12 else start.month + 1
    last = monthrange(year, month)[1]
    day = min(start.day, last)
    try:
        return start.replace(year=year, month=month, day=day)
    except ValueError:
        return start + timedelta(days=32 - start.day)


def shift_dt(value: datetime | None, from_day: date, to_day: date) -> datetime | None:
    if value is None:
        return None
    return value + timedelta(days=(to_day - from_day).days)


def stamp_on_day(value: datetime, day: date) -> datetime:
    return value.replace(year=day.year, month=day.month, day=day.day)


def todo_day(todo: Todo) -> date | None:
    dt = todo.event_date or todo.due_date
    return dt.date() if dt else None


def event_day(event: Event) -> date:
    return event.start_at.date()


def occurrence_dates(
    start: date,
    recurrence: str,
    until: date | None,
    horizon_end: date,
) -> list[date]:
    end = horizon_end if until is None else min(horizon_end, until)
    if end < start:
        return [start]
    dates: list[date] = []
    cursor = datetime(start.year, start.month, start.day)
    for _ in range(MAX_STEPS):
        day = cursor.date()
        if day > end:
            break
        dates.append(day)
        nxt = next_occurrence(cursor, recurrence)
        if nxt is None:
            break
        cursor = nxt
    if start not in dates:
        dates.insert(0, start)
    return dates


def _copy_todo_subtasks(source: Todo, target: Todo, *, completed: bool | None = None):
    Subtask.objects.filter(todo=target).delete()
    rows = []
    for sub in source.subtasks.all():
        done = sub.completed if completed is None else completed
        rows.append(
            Subtask(
                todo=target,
                title=sub.title,
                completed=done,
                due_date=sub.due_date,
            )
        )
    if rows:
        Subtask.objects.bulk_create(rows)


def _clone_todo_on_day(origin: Todo, day: date, *, done: bool) -> Todo:
    origin_day = todo_day(origin)
    if origin_day is None:
        origin_day = day
    clone = Todo.objects.create(
        user=origin.user,
        title=origin.title,
        description=origin.description,
        status=Status.DONE if done else Status.TODO,
        priority=origin.priority,
        due_date=shift_dt(origin.due_date, origin_day, day),
        event_date=shift_dt(origin.event_date, origin_day, day),
        recurrence=origin.recurrence,
        series_id=origin.series_id,
        series_until=origin.series_until,
        completed_at=origin.completed_at if done else None,
    )
    clone.tags.set(origin.tags.all())
    _copy_todo_subtasks(origin, clone, completed=True if done else False)
    return clone


def _clone_event_on_day(origin: Event, day: date, *, attended: bool) -> Event:
    origin_day = event_day(origin)
    clone = Event.objects.create(
        user=origin.user,
        title=origin.title,
        description=origin.description,
        start_at=shift_dt(origin.start_at, origin_day, day),
        end_at=shift_dt(origin.end_at, origin_day, day),
        all_day=origin.all_day,
        recurrence=origin.recurrence,
        series_id=origin.series_id,
        series_until=origin.series_until,
        attended=attended,
        color=origin.color,
    )
    clone.tags.set(origin.tags.all())
    return clone


@transaction.atomic
def expand_new_todo(origin: Todo) -> Todo:
    """После POST: создать экземпляры от даты якоря на 90 дней вперёд."""
    if not is_recurring(origin.recurrence):
        return origin
    start = todo_day(origin)
    if start is None:
        return origin
    if origin.series_id is None:
        origin.series_id = uuid4()
        origin.save(update_fields=["series_id"])
    horizon_end = start + timedelta(days=HORIZON_DAYS)
    until = origin.series_until
    existing = {
        todo_day(row)
        for row in Todo.objects.filter(user=origin.user, series_id=origin.series_id)
    }
    for day in occurrence_dates(start, origin.recurrence, until, horizon_end):
        if day in existing:
            continue
        _clone_todo_on_day(origin, day, done=origin.status == Status.DONE)
        existing.add(day)
    return origin


@transaction.atomic
def expand_new_event(origin: Event) -> Event:
    if not is_recurring(origin.recurrence):
        return origin
    start = event_day(origin)
    if origin.series_id is None:
        origin.series_id = uuid4()
        origin.save(update_fields=["series_id"])
    horizon_end = start + timedelta(days=HORIZON_DAYS)
    until = origin.series_until
    existing = {
        event_day(row)
        for row in Event.objects.filter(user=origin.user, series_id=origin.series_id)
    }
    for day in occurrence_dates(start, origin.recurrence, until, horizon_end):
        if day in existing:
            continue
        _clone_event_on_day(origin, day, attended=False)
        existing.add(day)
    return origin


def apply_todo_to_siblings(origin: Todo, *, from_day: date | None) -> int:
    if not origin.series_id:
        return 0
    if from_day is not None and todo_day(origin) is None:
        return 0
    updated = 0
    siblings = Todo.objects.filter(
        user=origin.user, series_id=origin.series_id
    ).exclude(pk=origin.pk)
    for sib in siblings:
        sib_day = todo_day(sib)
        if sib_day is None:
            continue
        if from_day is not None and sib_day < from_day:
            continue
        sib.title = origin.title
        sib.description = origin.description
        sib.priority = origin.priority
        sib.recurrence = origin.recurrence
        sib.series_until = origin.series_until
        if origin.event_date:
            sib.event_date = stamp_on_day(origin.event_date, sib_day)
        else:
            sib.event_date = None
        if origin.due_date:
            sib.due_date = stamp_on_day(origin.due_date, sib_day)
        else:
            sib.due_date = None
        sib.save()
        sib.tags.set(origin.tags.all())
        if sib.status != Status.DONE:
            _copy_todo_subtasks(origin, sib, completed=False)
        updated += 1
    return updated


def apply_todo_to_future(origin: Todo) -> int:
    return apply_todo_to_siblings(origin, from_day=todo_day(origin))


def apply_todo_to_all(origin: Todo) -> int:
    return apply_todo_to_siblings(origin, from_day=None)


def apply_event_to_siblings(origin: Event, *, from_day: date | None) -> int:
    if not origin.series_id:
        return 0
    updated = 0
    duration = None
    if origin.end_at and origin.start_at and origin.end_at >= origin.start_at:
        duration = origin.end_at - origin.start_at
    siblings = Event.objects.filter(
        user=origin.user, series_id=origin.series_id
    ).exclude(pk=origin.pk)
    for sib in siblings:
        sib_day = event_day(sib)
        if from_day is not None and sib_day < from_day:
            continue
        sib.title = origin.title
        sib.description = origin.description
        sib.all_day = origin.all_day
        sib.recurrence = origin.recurrence
        sib.series_until = origin.series_until
        sib.color = origin.color
        sib.start_at = stamp_on_day(origin.start_at, sib_day)
        sib.end_at = sib.start_at + duration if duration is not None else None
        sib.save()
        sib.tags.set(origin.tags.all())
        updated += 1
    return updated


def apply_event_to_future(origin: Event) -> int:
    return apply_event_to_siblings(origin, from_day=event_day(origin))


def apply_event_to_all(origin: Event) -> int:
    return apply_event_to_siblings(origin, from_day=None)


def delete_todo_future(origin: Todo) -> int:
    day = todo_day(origin)
    if not origin.series_id or day is None:
        origin.delete()
        return 1
    ids = []
    for sib in Todo.objects.filter(user=origin.user, series_id=origin.series_id):
        sib_day = todo_day(sib)
        if sib_day is None or sib_day >= day:
            ids.append(sib.pk)
    deleted, _ = Todo.objects.filter(pk__in=ids).delete()
    return deleted


def delete_event_future(origin: Event) -> int:
    if not origin.series_id:
        origin.delete()
        return 1
    day = event_day(origin)
    ids = [
        sib.pk
        for sib in Event.objects.filter(user=origin.user, series_id=origin.series_id)
        if event_day(sib) >= day
    ]
    deleted, _ = Event.objects.filter(pk__in=ids).delete()
    return deleted


def delete_todo_series(origin: Todo) -> int:
    if not origin.series_id:
        origin.delete()
        return 1
    deleted, _ = Todo.objects.filter(
        user=origin.user, series_id=origin.series_id
    ).delete()
    return deleted


def delete_event_series(origin: Event) -> int:
    if not origin.series_id:
        origin.delete()
        return 1
    deleted, _ = Event.objects.filter(
        user=origin.user, series_id=origin.series_id
    ).delete()
    return deleted


def _latest_todo_template(user_id, series_id) -> Todo | None:
    rows = list(Todo.objects.filter(user_id=user_id, series_id=series_id))
    dated = [(todo_day(row), row) for row in rows if todo_day(row)]
    if not dated:
        return None
    dated.sort(key=lambda item: item[0])
    return dated[-1][1]


def _latest_event_template(user_id, series_id) -> Event | None:
    rows = list(Event.objects.filter(user_id=user_id, series_id=series_id))
    if not rows:
        return None
    rows.sort(key=lambda row: event_day(row))
    return rows[-1]


def extend_open_series(today: date | None = None) -> dict:
    """Дописать открытые серии до today + 90 дней. Для крона."""
    today = today or timezone.localdate()
    horizon_end = today + timedelta(days=HORIZON_DAYS)
    created_todos = 0
    created_events = 0

    todo_series = (
        Todo.objects.exclude(series_id=None)
        .exclude(recurrence=Recurrence.NEVER)
        .values_list("user_id", "series_id")
        .distinct()
    )
    for user_id, series_id in todo_series:
        template = _latest_todo_template(user_id, series_id)
        if template is None or not is_recurring(template.recurrence):
            continue
        start = todo_day(template)
        if start is None:
            continue
        existing = {
            todo_day(row)
            for row in Todo.objects.filter(user_id=user_id, series_id=series_id)
        }
        nxt = next_occurrence(
            datetime(start.year, start.month, start.day), template.recurrence
        )
        if nxt is None:
            continue
        begin = nxt.date()
        for day in occurrence_dates(
            begin, template.recurrence, template.series_until, horizon_end
        ):
            if day in existing:
                continue
            _clone_todo_on_day(template, day, done=False)
            created_todos += 1
            existing.add(day)

    event_series = (
        Event.objects.exclude(series_id=None)
        .exclude(recurrence=Recurrence.NEVER)
        .values_list("user_id", "series_id")
        .distinct()
    )
    for user_id, series_id in event_series:
        template = _latest_event_template(user_id, series_id)
        if template is None or not is_recurring(template.recurrence):
            continue
        start = event_day(template)
        existing = {
            event_day(row)
            for row in Event.objects.filter(user_id=user_id, series_id=series_id)
        }
        nxt = next_occurrence(template.start_at, template.recurrence)
        if nxt is None:
            continue
        begin = nxt.date()
        for day in occurrence_dates(
            begin, template.recurrence, template.series_until, horizon_end
        ):
            if day in existing:
                continue
            _clone_event_on_day(template, day, attended=False)
            created_events += 1
            existing.add(day)

    return {"todos": created_todos, "events": created_events}


def materialize_existing_todos():
    """Разворот старых серий: created→якорь, якорь сохраняет id."""
    qs = Todo.objects.exclude(recurrence=Recurrence.NEVER).filter(series_id=None)
    for origin in qs.iterator():
        start_dt = origin.created_at
        anchor = origin.event_date or origin.due_date
        if anchor is None:
            continue
        start = start_dt.date()
        until = anchor.date()
        origin.series_id = uuid4()
        origin.series_until = until
        origin.save(update_fields=["series_id", "series_until"])
        existing = {todo_day(origin)}
        done = origin.status == Status.DONE
        for day in occurrence_dates(start, origin.recurrence, until, until):
            if day in existing:
                continue
            _clone_todo_on_day(origin, day, done=done)
            existing.add(day)


def materialize_existing_events():
    """Вхождения на 90 дней вперёд + все даты посещения; «был» на экземпляр."""
    qs = Event.objects.filter(series_id=None).prefetch_related("attendances", "tags")
    for origin in qs:
        attended_days = {row.occurrence_date for row in origin.attendances.all()}
        origin_day = event_day(origin)
        origin.attended = origin_day in attended_days
        if not is_recurring(origin.recurrence):
            origin.save(update_fields=["attended"])
            continue
        origin.series_id = uuid4()
        origin.save(update_fields=["series_id", "attended"])
        start = origin_day
        horizon_end = start + timedelta(days=HORIZON_DAYS)
        until_days = set(occurrence_dates(start, origin.recurrence, None, horizon_end))
        until_days.update(attended_days)
        existing = {origin_day}
        for day in sorted(until_days):
            if day in existing:
                continue
            _clone_event_on_day(origin, day, attended=day in attended_days)
            existing.add(day)
