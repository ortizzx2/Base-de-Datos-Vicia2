from datetime import date, datetime, time, timedelta, timezone

from app.domain import (
    MADRID,
    aggregate_availability,
    client_can_cancel,
    operational_date_for_start,
    operational_window,
    should_complete_pending_registration,
    slot_intervals,
    valid_transition,
)


def test_overnight_window_belongs_to_opening_date():
    opening, closing = operational_window(date(2026, 12, 14), time(10), time(2))
    assert opening.isoformat() == "2026-12-14T10:00:00+01:00"
    assert closing.isoformat() == "2026-12-15T02:00:00+01:00"
    assert operational_date_for_start(datetime(2026, 12, 15, 1, tzinfo=MADRID), time(10), time(2)) == date(2026, 12, 14)


def test_slot_generation_stays_on_civil_half_hours_over_spring_dst():
    slots = slot_intervals(date(2026, 3, 29), time(0), time(4), 30)
    assert len(slots) == 6
    labels = [start.strftime("%H:%M") for start, _ in slots]
    assert labels == ["00:00", "00:30", "01:00", "01:30", "03:00", "03:30"]
    assert all((end.astimezone(timezone.utc) - start.astimezone(timezone.utc)) == timedelta(minutes=30) for start, end in slots)


def test_slot_generation_includes_both_fall_dst_occurrences():
    slots = slot_intervals(date(2026, 10, 25), time(0), time(4), 30)
    repeated = [(start.strftime("%H:%M"), start.utcoffset()) for start, _ in slots if start.hour == 2]
    assert len(slots) == 10
    assert repeated == [("02:00", timedelta(hours=2)), ("02:30", timedelta(hours=2)),
                        ("02:00", timedelta(hours=1)), ("02:30", timedelta(hours=1))]


def test_slot_generation_requires_full_service_to_fit_before_close():
    slots = slot_intervals(date(2026, 12, 14), time(10), time(12), 60)
    assert [start.strftime("%H:%M") for start, _ in slots] == ["10:00", "10:30", "11:00"]


def test_automatic_availability_is_free_if_any_compatible_room_is_free():
    first = [{"inicio": "18:00+01", "fin": "19:00+01", "libre": False}]
    second = [{"inicio": "18:00+01", "fin": "19:00+01", "libre": True}]
    assert aggregate_availability([first, second]) == [
        {"inicio": "18:00+01", "fin": "19:00+01", "libre": True}
    ]


def test_registration_only_claims_exactly_one_pending_account():
    assert not should_complete_pending_registration(0)
    assert should_complete_pending_registration(1)
    assert not should_complete_pending_registration(2)


def test_client_cancellation_deadline_includes_exact_boundary():
    start = datetime(2026, 12, 15, 12, tzinfo=timezone.utc)
    assert client_can_cancel(start - timedelta(hours=2), start, 2)
    assert not client_can_cancel(start - timedelta(hours=2, seconds=-1), start, 2)


def test_reservation_state_machine_rejects_terminal_and_skipped_states():
    assert valid_transition("PENDIENTE", "CONFIRMADA")
    assert valid_transition("CONFIRMADA", "COMPLETADA")
    assert not valid_transition("PENDIENTE", "COMPLETADA")
    assert not valid_transition("CANCELADA", "CONFIRMADA")
    assert not valid_transition("COMPLETADA", "CANCELADA")
