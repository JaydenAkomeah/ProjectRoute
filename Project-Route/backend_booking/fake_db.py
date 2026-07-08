fake_db = {
    "engineers": {
        "E001": {
            "engineer_id": "E001",
            "name": "Sarah Jenkins",
            "email": "s.jenkins@techcorp.com",
            "phone": "+1-555-0101",
            "specialty": "Systems Architecture",
            "available_slots": ["2026-06-01 09:00", "2026-06-01 10:00", "2026-06-02 14:00"],
            "booking_list": ["B001"]
        },
        "E002": {
            "engineer_id": "E002",
            "name": "Marcus Chen",
            "email": "m.chen@devops.io",
            "phone": "+1-555-0102",
            "specialty": "DevOps & Cloud",
            "available_slots": ["2026-06-01 13:00", "2026-06-03 16:00"],
            "booking_list": ["B002"]
        }
    },

    "clients": {
        "C001": {
            "client_id": "C001",
            "name": "Acme Corp",
            "email": "billing@acme.com",  # Standardized to 'email'
            "phone": "+1-555-0999"      # Added to match ClientResponse
        },
        "C002": {
            "client_id": "C002",
            "name": "Globex",
            "email": "ops@globex.com",   # Standardized to 'email'
            "phone": "+1-555-0888"      # Added to match ClientResponse
        }
    },

    "bookings": {
        "B001": {
            "booking_id": "B001",
            "engineer_id": "E001",
            "client_id": "C001",
            "slot": "2026-06-01 11:00",
            "status": "confirmed"
        },
        "B002": {
            "booking_id": "B002",
            "engineer_id": "E002",
            "client_id": "C002",
            "slot": "2026-06-01 09:00",
            "status": "pending"
        }
    }
}