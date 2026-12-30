"""Case tracking, consultations, directory review and administration."""
from datetime import date, datetime, timedelta, timezone
from typing import Annotated, Literal
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Path, Query
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

import research
import authorities

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    @field_validator("*", mode="before")
    @classmethod
    def clean(cls, value):
        if isinstance(value, str) and "\x00" in value:
            raise ValueError("Invalid text")
        return value


class Version(Input):
    revision: int = Field(ge=1, le=2147483647)


class Matter(Version):
    title: Title
    body: str = Field(max_length=4000)
    status: Literal["Saved", "Open", "On hold", "Closed"]
    hearing: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")


class RequestMeeting(Version):
    subject: Title
    slot: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}T\d{2}:(00|30)$")


class Decision(Version):
    status: Literal["Accepted", "Declined", "Cancelled", "Completed"]
    reply: str | None = Field(default=None, max_length=1000)


class ClientNote(Version):
    notes: str = Field(max_length=2000)


class Switch(Version):
    active: bool


RecordID = Annotated[int, Path(ge=1, le=9223372036854775807)]
IST = timezone(timedelta(hours=5, minutes=30))
TEMPLATES = {
    "consumer": "Consumer complaint outline",
    "rti": "RTI application outline",
    "notice": "Legal notice outline",
    "brief": "Case brief outline",
}
# Each index version requires a new review. A flag never changes the source text.
SOURCES = {code + "-" + research.REVISION: code for code in research.SOURCES}


EXTRA = {code + "-" + meta["sha256"]: code for code, meta in authorities.MANIFEST.items()}
SOURCES.update(EXTRA)


def source_row(code):
    if code in research.SOURCES:
        return {**research.SOURCES[code], "name": code}
    item = authorities.MANIFEST[code]
    if code in authorities.CASES:
        return {**authorities.case_info(item), "name": item["docket"], "sections": 0, "unit": "judgment"}
    return {**item, "name": code, "unit": "articles" if code == "COI" else "sections"}


def seed(db):
    for key in (*TEMPLATES, *SOURCES):
        db.execute("INSERT INTO catalogue(key,active) VALUES (%s,%s) ON CONFLICT DO NOTHING",
                   (key, key in TEMPLATES))


def conflict():
    return HTTPException(409, "This record has changed. Refresh and try again.")


def audit(db, user, action, target):
    db.execute("INSERT INTO audit_events(actor,action,target) VALUES (%s,%s,%s)",
               (user["id"], action, str(target)))


def snapshot(db, user):
    role, uid = user["role"], user["id"]
    items = {r["key"]: r for r in db.execute("SELECT * FROM catalogue")}
    data = {"templates": [{**items[key], "name": title} for key, title in TEMPLATES.items()
                          if role == "admin" or items[key]["active"]],
            "directory": [], "requests": [], "accounts": [], "sources": [], "events": []}
    if role == "admin":
        data["applications"] = db.execute(
            """SELECT id,name,email,enrollment,profile,revision FROM users
               WHERE role='advocate' AND enabled AND admission='Pending' ORDER BY created_at"""
        ).fetchall()
        data["accounts"] = db.execute(
            "SELECT id,name,role,email,enabled,revision FROM users WHERE admission='Approved' ORDER BY created_at DESC,id"
        ).fetchall()
        data["directory"] = db.execute(
            """SELECT id,profile,listing,revision FROM users WHERE role='advocate' AND enabled
               AND listing IN ('Pending','Approved') ORDER BY listing DESC, name"""
        ).fetchall()
        data["sources"] = [{**items[key], **source_row(code)}
                           for key, code in SOURCES.items()]
        data["events"] = db.execute(
            """SELECT e.id,u.name,e.action,e.target,e.occurred FROM audit_events e
               JOIN users u ON e.actor=u.id ORDER BY e.id DESC LIMIT 100"""
        ).fetchall()
    elif role == "citizen":
        data["directory"] = db.execute(
            """SELECT id,profile,listing,revision FROM users WHERE role='advocate' AND enabled
               AND listing='Approved' ORDER BY profile->>'name',id"""
        ).fetchall()
        data["requests"] = db.execute(
            """SELECT q.id,q.subject,q.slot,q.reply,q.status,q.revision,q.updated,
                      q.display_name AS name,u.enabled
               FROM consultations q JOIN users u ON q.advocate=u.id
               WHERE q.citizen=%s ORDER BY q.updated DESC,q.id DESC""", (uid,)
        ).fetchall()
    else:
        data["own"] = db.execute("SELECT listing,revision,profile FROM users WHERE id=%s",
                                 (uid,)).fetchone()
        data["requests"] = db.execute(
            """SELECT q.id,q.subject,q.slot,q.reply,q.status,q.revision,q.updated,
                      q.notes,u.name,u.id AS client,u.enabled
               FROM consultations q JOIN users u ON q.citizen=u.id
               WHERE q.advocate=%s ORDER BY q.updated DESC,q.id DESC""", (uid,)
        ).fetchall()
    return data


def require(user, role):
    if user["role"] != role:
        raise HTTPException(403, "This action is restricted.")


def submit_request(db, user, advocate, data):
    require(user, "citizen")
    slot = None
    if data.slot:
        try:
            slot = datetime.fromisoformat(data.slot).replace(tzinfo=IST)
        except ValueError:
            raise HTTPException(422, "Choose a valid appointment time.") from None
        if slot <= datetime.now(IST):
            raise HTTPException(422, "Choose a future time in India.")
    listing = db.execute(
        """SELECT profile FROM users WHERE id=%s AND role='advocate' AND listing='Approved'
           AND enabled AND revision=%s FOR SHARE""", (advocate, data.revision)
    ).fetchone()
    if not listing:
        raise HTTPException(409, "Listing unavailable or changed. Refresh the directory.")
    if slot and db.execute(
        """SELECT 1 FROM consultations WHERE slot=%s AND status='Accepted'
           AND (advocate=%s OR citizen=%s)""", (slot, advocate, user["id"])
    ).fetchone():
        raise HTTPException(409, "Time already booked. Choose a different time.")
    try:
        db.execute(
            """INSERT INTO consultations(citizen,advocate,display_name,subject,slot)
               VALUES (%s,%s,%s,%s,%s)""",
            (user["id"], advocate, listing["profile"]["name"], data.subject, slot),
        )
    except psycopg.errors.UniqueViolation:
        raise HTTPException(409, "This inquiry is already pending.") from None


def decide(db, user, record, data):
    citizen = user["role"] == "citizen"
    if citizen and (data.status != "Cancelled" or data.reply is not None):
        raise HTTPException(403, "Only the assigned advocate can respond.")
    if not citizen and not (data.reply or "").strip():
        raise HTTPException(422, "Enter a reply for the citizen.")
    row = db.execute(
        """SELECT * FROM consultations WHERE id=%s AND
           (citizen=%s OR advocate=%s) FOR UPDATE""", (record, user["id"], user["id"])
    ).fetchone()
    if not row:
        raise HTTPException(404, "Inquiry unavailable.")
    allowed = {"Pending": {"Accepted", "Declined", "Cancelled"},
               "Accepted": {"Completed", "Cancelled"}}
    if data.revision != row["revision"] or data.status not in allowed.get(row["status"], set()):
        raise conflict()
    if data.status == "Accepted":
        if row["slot"] and row["slot"] <= datetime.now(IST):
            raise HTTPException(409, "Appointment time has passed. Decline and request a new time.")
        if not db.execute("SELECT 1 FROM users WHERE id=%s AND enabled FOR SHARE",
                          (row["citizen"],)).fetchone():
            raise HTTPException(409, "The citizen account is unavailable.")
    if data.status == "Completed" and row["slot"] and row["slot"] > datetime.now(IST):
        raise HTTPException(409, "The appointment has not started yet.")
    try:
        db.execute(
            """UPDATE consultations SET status=%s, reply=coalesce(%s,reply),
               updated=now(), revision=revision+1 WHERE id=%s""",
            (data.status, data.reply.strip() if data.reply else None, record),
        )
    except psycopg.errors.UniqueViolation:
        raise HTTPException(409, "Time already booked. Decline and propose a different time.") from None


def routes(workspace, personal):
    api = APIRouter(prefix="/api/workspace/{role}")

    @api.get("/portal")
    def refresh(auth=Depends(workspace)):
        return snapshot(*auth)

    @api.put("/cases/{record}")
    def edit_case(record: RecordID, data: Matter, auth=Depends(personal)):
        db, user = auth
        try:
            hearing = date.fromisoformat(data.hearing) if data.hearing else None
        except ValueError:
            raise HTTPException(422, "Choose a valid hearing date.") from None
        row = db.execute(
            """UPDATE activity SET title=%s,body=%s,status=%s,hearing=%s,revision=revision+1
               WHERE id=%s AND owner_id=%s AND kind='Case' AND revision=%s
               RETURNING id,title,kind,body,status,hearing,revision""",
            (data.title, data.body, data.status, hearing, record, user["id"], data.revision),
        ).fetchone()
        if not row:
            raise conflict()
        return row

    @api.delete("/cases/{record}")
    def remove_case(record: RecordID, revision: int = Query(ge=1, le=2147483647),
                    auth=Depends(personal)):
        db, user = auth
        if not db.execute(
            """DELETE FROM activity WHERE id=%s AND owner_id=%s AND kind='Case'
               AND revision=%s""", (record, user["id"], revision)
        ).rowcount:
            raise conflict()
        return {"removed": record}

    @api.post("/listing")
    def listing(data: Switch, auth=Depends(workspace)):
        db, user = auth
        require(user, "advocate")
        status = "Pending" if data.active else "Private"
        if not db.execute(
            """UPDATE users SET listing=%s, revision=revision+1 WHERE id=%s AND enabled
               AND profile IS NOT NULL AND revision=%s AND (listing IN ('Private','Rejected'))=%s""",
            (status, user["id"], data.revision, data.active),
        ).rowcount:
            raise conflict()
        audit(db, user, "Listing " + status.lower(), user["id"])
        return snapshot(*auth)

    @api.post("/requests/{advocate}")
    def request_meeting(advocate: UUID, data: RequestMeeting, auth=Depends(workspace)):
        submit_request(*auth, advocate, data)
        return snapshot(*auth)

    @api.post("/decisions/{record}")
    def decision(record: RecordID, data: Decision, auth=Depends(personal)):
        decide(*auth, record, data)
        return snapshot(*auth)

    @api.post("/notes/{record}")
    def save_notes(record: RecordID, data: ClientNote, auth=Depends(workspace)):
        db, user = auth
        require(user, "advocate")
        if not db.execute(
            """UPDATE consultations SET notes=%s, revision=revision+1
               WHERE id=%s AND advocate=%s AND revision=%s AND status IN ('Accepted','Completed')""",
            (data.notes, record, user["id"], data.revision),
        ).rowcount:
            raise conflict()
        return snapshot(*auth)

    @api.post("/reviews/{target}")
    def review(target: UUID, data: Switch, auth=Depends(workspace)):
        db, user = auth
        require(user, "admin")
        status = "Approved" if data.active else "Rejected"
        if not db.execute(
            """UPDATE users SET listing=%s,revision=revision+1 WHERE id=%s AND role='advocate'
               AND enabled AND revision=%s AND (listing='Pending' OR (listing='Approved' AND NOT %s))""",
            (status, target, data.revision, data.active),
        ).rowcount:
            raise conflict()
        audit(db, user, "Listing " + status.lower(), target)
        return snapshot(*auth)

    @api.post("/applications/{target}")
    def admission(target: UUID, data: Switch, auth=Depends(workspace)):
        db, user = auth
        require(user, "admin")
        status = "Approved" if data.active else "Rejected"
        if not db.execute(
            """UPDATE users SET admission=%s,revision=revision+1
               WHERE id=%s AND role='advocate' AND enabled AND email_verified
               AND admission='Pending' AND revision=%s""",
            (status, target, data.revision),
        ).rowcount:
            raise conflict()
        audit(db, user, "Application " + status.lower(), target)
        return snapshot(*auth)

    @api.post("/accounts/{target}")
    def account(target: UUID, data: Switch, auth=Depends(workspace)):
        db, user = auth
        require(user, "admin")
        if not db.execute(
            """UPDATE users SET enabled=%s,revision=revision+1 WHERE id=%s AND role<>'admin' AND admission='Approved'
               AND revision=%s AND enabled<>%s""", (data.active, target, data.revision, data.active)
        ).rowcount:
            raise conflict()
        if not data.active:
            db.execute("DELETE FROM sessions WHERE owner_id=%s", (target,))
        audit(db, user, "Account " + ("restored" if data.active else "disabled"), target)
        return snapshot(*auth)

    @api.post("/catalogue/{key}")
    def catalogue(key: str, data: Switch, auth=Depends(workspace)):
        db, user = auth
        require(user, "admin")
        if key not in TEMPLATES and key not in SOURCES:
            raise HTTPException(404, "Unknown catalogue entry.")
        if not db.execute(
            """UPDATE catalogue SET active=%s,updated=now(),revision=revision+1
               WHERE key=%s AND revision=%s AND active<>%s""",
            (data.active, key, data.revision, data.active),
        ).rowcount:
            raise conflict()
        action = ("Source reviewed" if data.active else "Source reopened") if key in SOURCES else (
            "Template enabled" if data.active else "Template disabled")
        audit(db, user, action, SOURCES.get(key, key))
        return snapshot(*auth)

    return api
