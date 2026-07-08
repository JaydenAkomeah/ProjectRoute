from fastapi import APIRouter, HTTPException
from backend_booking.schemas import EngineerResponse
from backend_booking.fake_db import fake_db

router = APIRouter() #creating an instance of apirouter

@router.get("/engineers", response_model=list[EngineerResponse])
def get_engineers():
    engineers = []
    for engineer in fake_db["engineers"].values():
        engineers.append(engineer)

    return engineers

@router.get("/engineers/{engineer_id}", response_model=EngineerResponse)
def get_engineer_id(engineer_id: str):
    if engineer_id not in fake_db["engineers"]:
        raise HTTPException(status_code=404, detail="ID not found")

    return fake_db["engineers"][engineer_id]

@router.get("/engineers/{engineer_id}/slots", response_model=list[str])
def get_slots(engineer_id: str):
    if engineer_id not in fake_db["engineers"]:
        raise HTTPException(status_code=404, detail="ID not found")

    slot_list = list(fake_db["engineers"][engineer_id]["available_slots"])

    return slot_list