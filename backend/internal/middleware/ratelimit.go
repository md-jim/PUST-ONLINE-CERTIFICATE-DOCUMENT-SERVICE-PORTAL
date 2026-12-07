package middleware

import (
	"net"
	"net/http"
	"strings"
	"sync"
	"time"

	"pust-portal/backend/internal/httputil"
)

type bucket struct {
	count   int
	resetAt time.Time
}

// RateLimit enforces a per-IP fixed-window request limit.
func RateLimit(maxRequests int, window time.Duration) func(http.Handler) http.Handler {
	var mu sync.Mutex
	clients := make(map[string]bucket)

	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			ip := clientIP(r)
			now := time.Now()

			mu.Lock()
			if len(clients) > 4096 {
				for k, b := range clients {
					if now.After(b.resetAt) {
						delete(clients, k)
					}
				}
			}
			b, ok := clients[ip]
			if !ok || now.After(b.resetAt) {
				b = bucket{count: 0, resetAt: now.Add(window)}
			}
			b.count++
			clients[ip] = b
			allowed := b.count <= maxRequests
			mu.Unlock()

			if !allowed {
				httputil.WriteError(w, http.StatusTooManyRequests, "rate_limited", "Too many requests. Please try again shortly.", nil)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

func clientIP(r *http.Request) string {
	if xff := strings.TrimSpace(r.Header.Get("X-Forwarded-For")); xff != "" {
		if i := strings.IndexByte(xff, ','); i >= 0 {
			return strings.TrimSpace(xff[:i])
		}
		return xff
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err == nil && host != "" {
		return host
	}
	return r.RemoteAddr
}
