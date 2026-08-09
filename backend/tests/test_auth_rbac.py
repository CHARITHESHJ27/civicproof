import pytest

def test_auth_registration_and_login(client):
    # 1. Register new citizen
    reg_data = {
        "email": "test_citizen@civicproof.org",
        "username": "test_citizen",
        "password": "SecurePassword123!",
        "full_name": "Citizen Test User",
        "role": "citizen"
    }
    res = client.post("/api/v1/auth/register", json=reg_data)
    assert res.status_code == 200
    user_info = res.json()
    assert user_info["email"] == reg_data["email"]

    # 2. Public registration trying to register as reviewer must fail with 403 Forbidden
    reviewer_reg_data = {
        "email": "hacker_reviewer@civicproof.org",
        "username": "hacker_reviewer",
        "password": "SecurePassword123!",
        "full_name": "Fake Reviewer",
        "role": "reviewer"
    }
    res_reviewer_attempt = client.post("/api/v1/auth/register", json=reviewer_reg_data)
    assert res_reviewer_attempt.status_code == 403

    # 3. Login as citizen
    login_data = {"username": "test_citizen", "password": "SecurePassword123!"}
    login_res = client.post("/api/v1/auth/login", json=login_data)
    assert login_res.status_code == 200
    token_info = login_res.json()
    assert "access_token" in token_info
    assert "refresh_token" in token_info
    assert token_info["role"] == "citizen"

    # 4. Test refresh token rotation
    ref_res = client.post("/api/v1/auth/refresh", json={"refresh_token": token_info["refresh_token"]})
    assert ref_res.status_code == 200
    ref_data = ref_res.json()
    assert "access_token" in ref_data
    assert "refresh_token" in ref_data

    # 5. Test authenticated /me
    me_res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {ref_data['access_token']}"})
    assert me_res.status_code == 200
    assert me_res.json()["username"] == "test_citizen"

def test_rbac_reviewer_queue_access(client, citizen_token, reviewer_token):
    # Citizen trying to access reviewer queue should get 403 Forbidden
    res_citizen = client.get("/api/v1/moderation/queue", headers={"Authorization": f"Bearer {citizen_token}"})
    assert res_citizen.status_code == 403

    # Reviewer accessing reviewer queue should get 200 OK
    res_reviewer = client.get("/api/v1/moderation/queue", headers={"Authorization": f"Bearer {reviewer_token}"})
    assert res_reviewer.status_code == 200
    assert isinstance(res_reviewer.json(), list)
