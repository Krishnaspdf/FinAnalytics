package auth

import (
	"sync"
	"time"
)

// failureLimiter blocks login for an email after too many wrong passwords in a window.
// ponytail: in-process memory; move to Redis once the API runs as more than one instance.
type failureLimiter struct {
	mu     sync.Mutex
	hits   map[string][]time.Time
	limit  int
	window time.Duration
}

func newFailureLimiter(limit int, window time.Duration) *failureLimiter {
	return &failureLimiter{hits: map[string][]time.Time{}, limit: limit, window: window}
}

func (l *failureLimiter) Blocked(key string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	return len(l.recent(key)) >= l.limit
}

func (l *failureLimiter) Fail(key string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if len(l.hits) > 10_000 {
		for k := range l.hits {
			l.recent(k)
		}
	}
	l.hits[key] = append(l.recent(key), time.Now())
}

func (l *failureLimiter) Reset(key string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	delete(l.hits, key)
}

// recent drops expired entries for key. Caller holds the lock.
func (l *failureLimiter) recent(key string) []time.Time {
	cutoff := time.Now().Add(-l.window)
	kept := l.hits[key][:0]
	for _, t := range l.hits[key] {
		if t.After(cutoff) {
			kept = append(kept, t)
		}
	}
	if len(kept) == 0 {
		delete(l.hits, key)
		return nil
	}
	l.hits[key] = kept
	return kept
}
