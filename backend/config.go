package main

import (
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/joho/godotenv"
)

type config struct {
	Addr           string
	MongoURI       string
	MongoName      string
	JWTSecret      string
	PasswordPepper string
	SessionTTL     time.Duration
	CookieSecure   bool
	CORSOrigins    []string
}

func loadConfig() (config, error) {
	// Real environment variables win; the files only fill gaps.
	// ../.env is the repo root when the API runs from backend/.
	_ = godotenv.Load("../.env")
	_ = godotenv.Load(".env")

	cfg := config{
		Addr:           env("API_ADDR", ":8000"),
		MongoURI:       os.Getenv("MONGODB_URI"),
		MongoName:      env("MONGODB_NAME", "finanalytics"),
		JWTSecret:      os.Getenv("JWT_SECRET"),
		PasswordPepper: os.Getenv("PASSWORD_PEPPER"),
		CookieSecure:   os.Getenv("COOKIE_SECURE") == "true",
		CORSOrigins:    splitList(env("API_CORS_ORIGINS", "http://localhost:3000")),
	}

	hours, err := strconv.Atoi(env("SESSION_TTL_HOURS", "168"))
	if err != nil || hours <= 0 {
		return cfg, fmt.Errorf("SESSION_TTL_HOURS must be a positive integer")
	}
	cfg.SessionTTL = time.Duration(hours) * time.Hour

	if cfg.MongoURI == "" {
		return cfg, fmt.Errorf("MONGODB_URI is required")
	}
	if len(cfg.JWTSecret) < 32 || len(cfg.PasswordPepper) < 32 {
		return cfg, fmt.Errorf("JWT_SECRET and PASSWORD_PEPPER must each be at least 32 characters")
	}
	return cfg, nil
}

func env(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func splitList(s string) []string {
	var out []string
	for _, part := range strings.Split(s, ",") {
		if p := strings.TrimSpace(part); p != "" {
			out = append(out, p)
		}
	}
	return out
}
