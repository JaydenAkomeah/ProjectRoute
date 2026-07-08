from pydantic import BaseModel
import datetime

class BookingRequest(BaseModel):
    client_id: str
    engineer_id: str
    event_type: str
    date: str
    location: str
    

class EngineerRequest(BaseModel):
    name: str
    email: str
    phone: str
    specialty: str
    

class ClientRequest(BaseModel):
    name: str
    email: str
    phone: str
    
class BookingResponse(BaseModel):
    message: str
    engineer_id: str
    status: str
    created_at: datetime.datetime
    booking_id: str
    location: str
    event_type: str

class EngineerResponse(BaseModel):
    engineer_id: str
    name: str
    email: str
    phone: str
    available_slots: list[str]
    specialty: str

class ClientResponse(BaseModel):
    client_id: str
    name: str
    email: str
    phone: str