package auth

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"net/mail"
	"strings"
	"time"
	"unicode/utf8"

	"finanalytics/internal/store"
)

const CookieName = "fa_session"

type Config struct {
	JWTSecret    string
	Pepper       string
	SessionTTL   time.Duration
	CookieSecure bool
}

type Handler struct {
	users        *store.Users
	hasher       hasher
	sessions     sessions
	cookieSecure bool
	failures     *failureLimiter
	dummyHash    string
}

func New(users *store.Users, cfg Config) (*Handler, error) {
	h := &Handler{
		users:        users,
		hasher:       hasher{pepper: []byte(cfg.Pepper)},
		sessions:     sessions{secret: []byte(cfg.JWTSecret), ttl: cfg.SessionTTL},
		cookieSecure: cfg.CookieSecure,
		failures:     newFailureLimiter(8, 15*time.Minute),
	}
	dummy, err := h.hasher.Hash("finanalytics-timing-equaliser")
	if err != nil {
		return nil, err
	}
	h.dummyHash = dummy
	return h, nil
}

func (h *Handler) Register(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/v1/auth/signup", h.signup)
	mux.HandleFunc("POST /api/v1/auth/login", h.login)
	mux.HandleFunc("POST /api/v1/auth/logout", h.logout)
	mux.HandleFunc("GET /api/v1/auth/me", h.me)
}

// UserID returns the signed-in user's id from the session cookie.
func (h *Handler) UserID(r *http.Request) (string, bool) {
	c, err := r.Cookie(CookieName)
	if err != nil {
		return "", false
	}
	id, err := h.sessions.Parse(c.Value)
	return id, err == nil
}

type signupBody struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

type loginBody struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (h *Handler) signup(w http.ResponseWriter, r *http.Request) {
	var body signupBody
	if !decode(w, r, &body) {
		return
	}
	name := strings.Join(strings.Fields(body.Name), " ")
	email := normalizeEmail(body.Email)

	switch {
	case name == "":
		fieldError(w, "name", "Tell us what to call you.")
		return
	case utf8.RuneCountInString(name) > 80:
		fieldError(w, "name", "Keep your name under 80 characters.")
		return
	case !validEmail(email):
		fieldError(w, "email", "That doesn't look like an email address.")
		return
	case utf8.RuneCountInString(body.Password) < 8:
		fieldError(w, "password", "Use at least 8 characters.")
		return
	case utf8.RuneCountInString(body.Password) > 128:
		fieldError(w, "password", "Keep your password under 128 characters.")
		return
	}

	hash, err := h.hasher.Hash(body.Password)
	if err != nil {
		serverError(w, "hash password", err)
		return
	}
	now := time.Now().UTC()
	user := &store.User{Name: name, Email: email, PasswordHash: hash, CreatedAt: now, LastLoginAt: now}
	if err := h.users.Create(r.Context(), user); err != nil {
		if errors.Is(err, store.ErrEmailTaken) {
			writeJSON(w, http.StatusConflict, apiError{Error: "An account with this email already exists.", Field: "email", Code: "email_taken"})
			return
		}
		serverError(w, "create user", err)
		return
	}
	if !h.startSession(w, user) {
		return
	}
	writeJSON(w, http.StatusCreated, user)
}

func (h *Handler) login(w http.ResponseWriter, r *http.Request) {
	var body loginBody
	if !decode(w, r, &body) {
		return
	}
	email := normalizeEmail(body.Email)
	if !validEmail(email) {
		fieldError(w, "email", "That doesn't look like an email address.")
		return
	}
	if body.Password == "" {
		fieldError(w, "password", "Enter your password.")
		return
	}
	if h.failures.Blocked(email) {
		writeJSON(w, http.StatusTooManyRequests, apiError{Error: "Too many attempts. Try again in a few minutes.", Code: "rate_limited"})
		return
	}

	user, err := h.users.ByEmail(r.Context(), email)
	if err != nil && !errors.Is(err, store.ErrNotFound) {
		serverError(w, "find user", err)
		return
	}
	if user == nil {
		h.hasher.Verify(h.dummyHash, body.Password) // same cost as a real check, so missing accounts can't be detected by timing
		h.failures.Fail(email)
		writeJSON(w, http.StatusUnauthorized, apiError{Error: "Email or password is incorrect.", Code: "bad_credentials"})
		return
	}
	ok, rehash := h.hasher.Verify(user.PasswordHash, body.Password)
	if !ok {
		h.failures.Fail(email)
		writeJSON(w, http.StatusUnauthorized, apiError{Error: "Email or password is incorrect.", Code: "bad_credentials"})
		return
	}
	h.failures.Reset(email)

	newHash := ""
	if rehash {
		if newHash, err = h.hasher.Hash(body.Password); err != nil {
			newHash = ""
		}
	}
	if err := h.users.RecordLogin(r.Context(), user.ID, newHash); err != nil {
		log.Printf("record login: %v", err)
	}
	if !h.startSession(w, user) {
		return
	}
	writeJSON(w, http.StatusOK, user)
}

func (h *Handler) logout(w http.ResponseWriter, _ *http.Request) {
	http.SetCookie(w, &http.Cookie{
		Name: CookieName, Value: "", Path: "/", MaxAge: -1,
		HttpOnly: true, SameSite: http.SameSiteLaxMode, Secure: h.cookieSecure,
	})
	w.WriteHeader(http.StatusNoContent)
}

func (h *Handler) me(w http.ResponseWriter, r *http.Request) {
	id, ok := h.UserID(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, apiError{Error: "Sign in is required.", Code: "unauthenticated"})
		return
	}
	user, err := h.users.ByID(r.Context(), id)
	if errors.Is(err, store.ErrNotFound) {
		writeJSON(w, http.StatusUnauthorized, apiError{Error: "Sign in is required.", Code: "unauthenticated"})
		return
	}
	if err != nil {
		serverError(w, "load user", err)
		return
	}
	writeJSON(w, http.StatusOK, user)
}

func (h *Handler) startSession(w http.ResponseWriter, user *store.User) bool {
	token, exp, err := h.sessions.Issue(user.ID.Hex())
	if err != nil {
		serverError(w, "issue session", err)
		return false
	}
	http.SetCookie(w, &http.Cookie{
		Name: CookieName, Value: token, Path: "/", Expires: exp, MaxAge: int(time.Until(exp).Seconds()),
		HttpOnly: true, SameSite: http.SameSiteLaxMode, Secure: h.cookieSecure,
	})
	return true
}

/* ---------- helpers ---------- */

type apiError struct {
	Error string `json:"error"`
	Field string `json:"field,omitempty"`
	Code  string `json:"code,omitempty"`
}

func normalizeEmail(s string) string { return strings.ToLower(strings.TrimSpace(s)) }

func validEmail(email string) bool {
	if len(email) > 254 {
		return false
	}
	addr, err := mail.ParseAddress(email)
	if err != nil || addr.Address != email {
		return false
	}
	at := strings.LastIndexByte(email, '@')
	return at > 0 && strings.Contains(email[at+1:], ".")
}

func decode(w http.ResponseWriter, r *http.Request, dst any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 16<<10)
	if err := json.NewDecoder(r.Body).Decode(dst); err != nil {
		writeJSON(w, http.StatusBadRequest, apiError{Error: "Request body must be valid JSON.", Code: "bad_json"})
		return false
	}
	return true
}

func fieldError(w http.ResponseWriter, field, msg string) {
	writeJSON(w, http.StatusUnprocessableEntity, apiError{Error: msg, Field: field, Code: "invalid"})
}

func serverError(w http.ResponseWriter, what string, err error) {
	log.Printf("%s: %v", what, err)
	writeJSON(w, http.StatusInternalServerError, apiError{Error: "Something went wrong on our side. Try again.", Code: "server_error"})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
