package auth

import (
	"testing"
	"time"
)

func TestPasswordAndJWT(t *testing.T) {
	hash, err := HashPassword("demo1234")
	if err != nil {
		t.Fatalf("HashPassword: %v", err)
	}
	if !CheckPassword(hash, "demo1234") {
		t.Fatal("expected password check to succeed")
	}
	if CheckPassword(hash, "wrong") {
		t.Fatal("expected wrong password check to fail")
	}

	now := time.Now().UTC()
	tok, err := SignAccessToken("super-secret-key-for-testing-only", "u-student-1", "student", now)
	if err != nil {
		t.Fatalf("SignAccessToken: %v", err)
	}
	claims, err := ParseAccessToken("super-secret-key-for-testing-only", tok)
	if err != nil {
		t.Fatalf("ParseAccessToken: %v", err)
	}
	if claims.Subject != "u-student-1" || claims.Role != "student" {
		t.Fatalf("unexpected claims: %+v", claims)
	}
	if _, err := ParseAccessToken("different-secret", tok); err == nil {
		t.Fatal("expected signature error for wrong secret")
	}
}

func TestOpaqueTokenHashing(t *testing.T) {
	p1, h1, err := GenerateOpaqueToken()
	if err != nil || p1 == "" || len(h1) != 64 {
		t.Fatalf("unexpected opaque token: p=%q h=%q err=%v", p1, h1, err)
	}
	if HashToken(p1) != h1 {
		t.Fatal("hash mismatch")
	}
}
