"""Reglas puras de agenda; separadas de HTTP y PostgreSQL para poder probarlas."""
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

MADRID = ZoneInfo("Europe/Madrid")


def operational_window(day: date, opens: time, closes: time, zone: ZoneInfo = MADRID) -> tuple[datetime, datetime]:
    close_day = day + timedelta(days=1) if closes < opens else day
    return datetime.combine(day, opens, zone), datetime.combine(close_day, closes, zone)


def operational_date_for_start(start: datetime, opens: time, closes: time, zone: ZoneInfo = MADRID) -> date:
    local = start.astimezone(zone)
    return local.date() - timedelta(days=1) if closes < opens and local.timetz().replace(tzinfo=None) < closes else local.date()


def slot_intervals(day: date, opens: time, closes: time, duration_minutes: int, step_minutes: int = 30,
                   zone: ZoneInfo = MADRID) -> list[tuple[datetime, datetime]]:
    local_start, local_close = operational_window(day, opens, closes, zone)
    cursor, close_utc = local_start.astimezone(timezone.utc), local_close.astimezone(timezone.utc)
    intervals = []
    while cursor + timedelta(minutes=duration_minutes) <= close_utc:
        end = cursor + timedelta(minutes=duration_minutes)
        intervals.append((cursor.astimezone(zone), end.astimezone(zone)))
        cursor += timedelta(minutes=step_minutes)
    return intervals


def aggregate_availability(room_slots: list[list[dict]]) -> list[dict]:
    aggregate: dict[tuple[str, str], dict] = {}
    for slots in room_slots:
        for slot in slots:
            key = slot["inicio"], slot["fin"]
            aggregate.setdefault(key, {"inicio": key[0], "fin": key[1], "libre": False})["libre"] |= slot["libre"]
    return sorted(aggregate.values(), key=lambda slot: slot["inicio"])


def client_cancel_deadline(start: datetime, hours: int) -> datetime:
    return start - timedelta(hours=hours)


def client_can_cancel(now: datetime, start: datetime, hours: int) -> bool:
    return now <= client_cancel_deadline(start, hours)


def valid_transition(current: str, target: str) -> bool:
    return target in {"PENDIENTE": {"CONFIRMADA"}, "CONFIRMADA": {"COMPLETADA"}}.get(current, set())


def should_complete_pending_registration(matches: int) -> bool:
    return matches == 1
