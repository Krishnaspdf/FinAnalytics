package auth

import (
	"strings"
	"testing"
	"time"
)

func TestPasswordHashing(t *testing.T) {
	h := hasher{pepper: []byte(strings.Repeat("p", 32))}

	a, err := h.Hash("correct horse battery")
	if err != nil {
		t.Fatal(err)
	}
	b, _ := h.Hash("correct horse battery")
	if a == b {
		t.Fatal("two hashes of the same password must differ (per-password salt)")
	}
	if ok, rehash := h.Verify(a, "correct horse battery"); !ok || rehash {
		t.Fatalf("expected match without rehash, got ok=%v rehash=%v", ok, rehash)
	}
	if ok, _ := h.Verify(a, "wrong password"); ok {
		t.Fatal("wrong password verified")
	}
	other := hasher{pepper: []byte(strings.Repeat("q", 32))}
	if ok, _ := other.Verify(a, "correct horse battery"); ok {
		t.Fatal("hash verified with a different pepper")
	}
	if ok, _ := h.Verify("not-a-hash", "x"); ok {
		t.Fatal("garbage hash verified")
	}
}

func TestSessions(t *testing.T) {
	s := sessions{secret: []byte(strings.Repeat("s", 32)), ttl: time.Hour}
	tok, _, err := s.Issue("abc123")
	if err != nil {
		t.Fatal(err)
	}
	if id, err := s.Parse(tok); err != nil || id != "abc123" {
		t.Fatalf("round trip failed: id=%q err=%v", id, err)
	}
	if _, err := (sessions{secret: []byte(strings.Repeat("x", 32))}).Parse(tok); err == nil {
		t.Fatal("token verified with the wrong secret")
	}
	expired, _, _ := sessions{secret: s.secret, ttl: -time.Minute}.Issue("abc123")
	if _, err := s.Parse(expired); err == nil {
		t.Fatal("expired token accepted")
	}
}

func TestEmailValidation(t *testing.T) {
	for email, want := range map[string]bool{
		"rishab@finanalytics.in": true,
		"a.b+tag@mail.co":        true,
		"no-at-sign":             false,
		"name@localhost":         false,
		"Bob <bob@x.com>":        false,
		"":                       false,
	} {
		if got := validEmail(email); got != want {
			t.Errorf("validEmail(%q) = %v, want %v", email, got, want)
		}
	}
}
