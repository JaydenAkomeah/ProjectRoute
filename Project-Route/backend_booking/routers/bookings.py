from fastapi import APIRouter, HTTPException
from backend_booking.fake_db import fake_db
from backend_booking.schemas import BookingRequest
import uuid

router = APIRouter()

@router.post("/bookings")
def create_booking(booking: BookingRequest):
    normalized_date = booking.date.replace("T", " ")

    if booking.engineer_id not in fake_db["engineers"] or normalized_date not in fake_db["engineers"][booking.engineer_id]["available_slots"]:
        raise HTTPException(status_code=404, detail="Details not found")

    booking_id = str(uuid.uuid4())

    fake_db["bookings"][booking_id] = {"booking_id": booking_id,
                                       "engineer_id": booking.engineer_id,
                                       "client_id": booking.client_id,
                                       "slot": normalized_date,
                                       "status": "confirmed"
                                        }
    
    fake_db["engineers"][booking.engineer_id]["available_slots"].remove(normalized_date)

    fake_db["engineers"][booking.engineer_id]["booking_list"].append(booking_id)

    return {"message": "Booking created successfully!",
            "engineer_id": booking.engineer_id,
            "status": "Completed",
            "creation_date": normalized_date,
            "booking_id": booking_id,
            "location": booking.location,
            "event_type": booking.event_type}

@router.get("/bookings/{booking_id}")
def get_booking_id(booking_id: str):
    if booking_id not in fake_db["bookings"]:
        raise HTTPException(status_code=404, detail="ID not found")

    return fake_db["bookings"][booking_id]

@router.delete("/bookings/{booking_id}")
def delete_booking(booking_id: str):
    if booking_id not in fake_db["bookings"]:
        raise HTTPException(status_code=404, detail="ID not found")
    
    #getting booking records
    booking_record = fake_db["bookings"][booking_id]

    engineer_id = fake_db["bookings"][booking_id]["engineer_id"]

    slot = fake_db["bookings"][booking_id]["slot"]

    fake_db["engineers"][engineer_id]["available_slots"].append(slot)

    fake_db["engineers"][engineer_id]["booking_list"].remove(booking_id)

    del fake_db["bookings"][booking_id]

    return {"message": "Booking deleted successfully!"}

    
