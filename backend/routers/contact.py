from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, EmailStr, Field

from database.connection import get_db_connection
from security import get_current_admin
from services.rate_limit import client_ip, contact_limiter

router = APIRouter(prefix="/api", tags=["Contact"])


class ContactMessageCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    subject: str = Field(min_length=3, max_length=150)
    message: str = Field(min_length=10, max_length=3000)


@router.post("/contact", status_code=201)
def submit_contact_message(message: ContactMessageCreate, request: Request):
    contact_limiter.hit(client_ip(request))
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            """
            INSERT INTO contact_messages (name, email, subject, message)
            VALUES (%s, %s, %s, %s)
            RETURNING id
            """,
            (
                message.name.strip(),
                str(message.email).strip(),
                message.subject.strip(),
                message.message.strip(),
            ),
        )
        message_id = cur.fetchone()[0]
        conn.commit()
        return {
            "status": "success",
            "message": "Your message was received by the editorial team.",
            "message_id": message_id,
        }
    except Exception as error:
        conn.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to receive your message. Please try again.",
        ) from error
    finally:
        cur.close()
        conn.close()


@router.get("/admin/contact-messages")
def list_contact_messages(current_admin: str = Depends(get_current_admin)):
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            """
            SELECT id, name, email, subject, message, created_at, reviewed_at
            FROM contact_messages
            ORDER BY created_at DESC
            """
        )
        return [
            {
                "id": row[0],
                "name": row[1],
                "email": row[2],
                "subject": row[3],
                "message": row[4],
                "created_at": row[5],
                "reviewed_at": row[6],
            }
            for row in cur.fetchall()
        ]
    finally:
        cur.close()
        conn.close()
