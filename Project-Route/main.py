from fastapi import FastAPI, HTTPException, Header
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv
from pydantic import BaseModel
from typing import Any, Dict, List, Optional
from fastapi.middleware.cors import CORSMiddleware
import os
import requests

load_dotenv()

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)



SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", SUPABASE_KEY)
DEFAULT_ROLE_NAME = "client"
SIGNUP_ROLE_NAMES = {"client", "engineer", "company"}

class AuthRequest(BaseModel):
    email: str
    password: str
    full_name: Optional[str] = None
    role_name: Optional[str] = DEFAULT_ROLE_NAME

class LoginRequest(BaseModel):
    email: str
    password: str

class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    display_name: Optional[str] = None
    bio: Optional[str] = None

class RoleUpdateRequest(BaseModel):
    role_name: str

class PostRequest(BaseModel):
    title: str
    description: str
    price: float
    category: str

def supabase_service_headers(prefer: Optional[str] = None):
    headers = {
        "apikey": SUPABASE_SERVICE_ROLE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
        "Content-Type": "application/json"
    }

    if prefer:
        headers["Prefer"] = prefer

    return headers

def get_authenticated_user(authorization: Optional[str]):
    if not authorization:
        raise HTTPException(status_code=401, detail="Authorization header required")

    token = authorization.replace("Bearer ", "")
    url = f"{SUPABASE_URL}/auth/v1/user"
    headers = {"apikey": SUPABASE_KEY, "Authorization": f"Bearer {token}", "Content-Type": "application/json"}

    response = requests.get(url, headers=headers)

    if response.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    return token, response.json()

def get_role_by_name(role_name: str, required: bool = True):
    role_name = role_name.strip().lower()
    role_url = f"{SUPABASE_URL}/rest/v1/roles"
    response = requests.get(
        role_url,
        params={"name": f"eq.{role_name}", "select": "*"},
        headers=supabase_service_headers()
    )

    if response.status_code != 200:
        if not required:
            return None
        raise HTTPException(status_code=400, detail=f"Failed to fetch role: {response.text}")

    roles = response.json()
    return roles[0] if roles else None

def get_profile_access(user_id: str) -> Dict[str, Any]:
    access_url = f"{SUPABASE_URL}/rest/v1/profile_access?id=eq.{user_id}&select=*"
    response = requests.get(access_url, headers=supabase_service_headers())

    if response.status_code != 200:
        raise HTTPException(status_code=400, detail="Failed to fetch profile access")

    profiles = response.json()
    if not profiles:
        return {}

    return profiles[0]

def require_permission(authorization: Optional[str], permission: str):
    token, user_data = get_authenticated_user(authorization)
    user_id = user_data.get("id")
    profile_access = get_profile_access(user_id) if user_id else {}
    permissions: List[str] = profile_access.get("permissions") or []

    if permission not in permissions:
        raise HTTPException(status_code=403, detail=f"Missing permission: {permission}")

    return token, user_data, profile_access

def upsert_profile(user_id: str, email: str, full_name: Optional[str] = None, role_id: Optional[str] = None, role_name: Optional[str] = None):
    profile_url = f"{SUPABASE_URL}/rest/v1/profiles?on_conflict=id"
    profile_payload = {
        "id": user_id,
        "email": email,
        "full_name": full_name,
        "display_name": None,
        "bio": None
    }
    if role_id:
        profile_payload["role_id"] = role_id
    if role_name:
        profile_payload["role"] = role_name

    headers = supabase_service_headers("resolution=merge-duplicates,return=representation")

    response = requests.post(
        profile_url,
        json=profile_payload,
        headers=headers
    )

    if response.status_code not in [200, 201]:
        raise HTTPException(status_code=400, detail=f"Failed to create profile: {response.text}")

    try:
        profiles = response.json()
        return profiles[0] if profiles else profile_payload
    except ValueError:
        return profile_payload

@app.post("/signup")
def signup(user: AuthRequest):
    role_name = user.role_name or DEFAULT_ROLE_NAME
    if role_name not in SIGNUP_ROLE_NAMES:
        raise HTTPException(status_code=400, detail="Invalid signup role")

    role = get_role_by_name(role_name)
    if not role:
        if not os.getenv("SUPABASE_SERVICE_ROLE_KEY"):
            raise HTTPException(
                status_code=400,
                detail="Signup role exists in SQL editor, but the backend cannot read it. Add SUPABASE_SERVICE_ROLE_KEY to .env or allow SELECT on public.roles."
            )
        raise HTTPException(status_code=400, detail=f"Signup role '{role_name}' does not exist in the database")

    url = f"{SUPABASE_URL}/auth/v1/signup"

    headers = {
        "apikey": SUPABASE_KEY,
        "Content-Type": "application/json"
    }

    payload = {
        "email": user.email,
        "password": user.password,
    }

    response = requests.post(url, json=payload, headers=headers)

    if response.status_code != 200:
        raise HTTPException(status_code=400, detail=response.json())

    signup_data = response.json()
    
    user_data = signup_data.get("user")
    if user_data:
        user_id = user_data.get("id")
    else:
        user_id = signup_data.get("id")

    if not user_id:
        raise HTTPException(status_code=400, detail="Failed to sign up. User may already exist or email confirmation is required.")

    profile = None
    if user_id:
        profile = upsert_profile(user_id, user.email, user.full_name, role_id=role["id"], role_name=role_name)
        signup_data["profile"] = profile

    return {
        "message": "User created successfully",
        "user_id": user_id,
        "role": role_name,
        "profile": profile
    }

@app.get("/auth/url")
def get_auth_url(provider: str, redirect_to: str):
    url = f"{SUPABASE_URL}/auth/v1/authorize?provider={provider}&redirect_to={redirect_to}"
    return {"url": url}

@app.post("/login")
def login(user: LoginRequest):
    url = f"{SUPABASE_URL}/auth/v1/token?grant_type=password"
    headers = {"apikey": SUPABASE_KEY, "Content-Type": "application/json"}

    response = requests.post(url, json=user.dict(), headers=headers)

    if response.status_code != 200:
        raise HTTPException(status_code=401, detail=response.json())

    return response.json()

@app.get("/profile")
def get_profile(authorization: Optional[str] = Header(None)):
    _, user_data = get_authenticated_user(authorization)
    user_id = user_data.get("id")
    user_metadata = user_data.get("user_metadata", {})
    profile_data = get_profile_access(user_id) if user_id else {}

    combined_metadata = {**user_metadata, **profile_data}
    
    return {
        "message": "User profile fetched successfully",
        "user": {
            "id": user_id,
            "email": user_data.get("email"),
            "role": profile_data.get("role") or profile_data.get("role_name"),
            "permissions": profile_data.get("permissions", []),
            "user_metadata": combined_metadata,
            "created_at": user_data.get("created_at")
        },
        "profile": profile_data
    }

@app.get("/engineers")
def get_engineers(authorization: Optional[str] = Header(None)):
    get_authenticated_user(authorization)

    return {"engineers": get_profiles_by_role("engineer")}

@app.get("/companies")
def get_companies(authorization: Optional[str] = Header(None)):
    get_authenticated_user(authorization)

    return {"companies": get_profiles_by_role("company")}

def get_profiles_by_role(role_name: str):
    role = get_role_by_name(role_name, required=False)
    profiles_url = f"{SUPABASE_URL}/rest/v1/profiles"
    response = requests.get(
        profiles_url,
        params={
            "select": "*",
            "order": "full_name.asc"
        },
        headers=supabase_service_headers()
    )

    if response.status_code != 200:
        raise HTTPException(status_code=400, detail=f"Failed to fetch {role_name} profiles: {response.text}")

    role_id = role.get("id") if role else None
    return [
        profile for profile in response.json()
        if profile.get("role") == role_name
        or profile.get("role_name") == role_name
        or (role_id and profile.get("role_id") == role_id)
    ]

@app.put("/profile")
def update_profile(profile_data: ProfileUpdateRequest, authorization: Optional[str] = Header(None)):
    token, _user_data, _profile_access = require_permission(authorization, "profile:update")
    url = f"{SUPABASE_URL}/auth/v1/user"
    headers = {"apikey": SUPABASE_KEY, "Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    payload = {"data": profile_data.dict(exclude_unset=True)}

    response = requests.put(url, json=payload, headers=headers)

    if response.status_code != 200:
        raise HTTPException(status_code=400, detail="Failed to update profile")

    updated_user = response.json()
    user_id = updated_user.get("id")

    if user_id:
        profile_url = f"{SUPABASE_URL}/rest/v1/profiles?id=eq.{user_id}"
        profile_headers = {
            "apikey": SUPABASE_KEY,
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json"
        }
        
        profile_update_payload = profile_data.dict(exclude_unset=True)
        requests.patch(profile_url, json=profile_update_payload, headers=profile_headers)

    return {
        "message": "Profile updated successfully",
        "user_metadata": updated_user.get("user_metadata", {})
    }

@app.get("/roles")
def get_roles(authorization: Optional[str] = Header(None)):
    require_permission(authorization, "roles:manage")

    roles_url = f"{SUPABASE_URL}/rest/v1/roles?select=*,role_permissions(permissions(*))&order=name.asc"
    response = requests.get(roles_url, headers=supabase_service_headers())

    if response.status_code != 200:
        raise HTTPException(status_code=400, detail="Failed to fetch roles")

    return {"roles": response.json()}

@app.put("/admin/users/{user_id}/role")
def update_user_role(user_id: str, role_update: RoleUpdateRequest, authorization: Optional[str] = Header(None)):
    require_permission(authorization, "users:manage")

    role = get_role_by_name(role_update.role_name)
    if not role:
        raise HTTPException(status_code=400, detail="Invalid role")

    profile_url = f"{SUPABASE_URL}/rest/v1/profiles?id=eq.{user_id}"
    response = requests.patch(
        profile_url,
        json={"role_id": role["id"]},
        headers=supabase_service_headers("return=representation")
    )

    if response.status_code not in [200, 204]:
        raise HTTPException(status_code=400, detail="Failed to update user role")

    return {
        "message": "User role updated successfully",
        "user_id": user_id,
        "role": role["name"]
    }

# Serve frontend static files
app.mount("/", StaticFiles(directory="frontend", html=True), name="frontend")
