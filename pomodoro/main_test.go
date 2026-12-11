package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestHandler(t *testing.T) {
	tests := []struct {
		path        string
		status      int
		contentType string
		contains    string
	}{
		{"/", http.StatusOK, "text/html", "ポモドーロタイマー"},
		{"/static/style.css", http.StatusOK, "text/css", ".timer"},
		{"/static/app.mjs", http.StatusOK, "javascript", ""},
		{"/static/timer.mjs", http.StatusOK, "javascript", "advanceState"},
		{"/static/storage.mjs", http.StatusOK, "javascript", "loadState"},
		{"/?source=test", http.StatusOK, "text/html", "ポモドーロタイマー"},
		{"/missing", http.StatusNotFound, "text/plain", "404"},
		{"/missing/nested", http.StatusNotFound, "text/plain", "404"},
		{"/static/missing.css", http.StatusNotFound, "text/plain", "404"},
	}

	handler := newHandler()
	for _, tt := range tests {
		t.Run(tt.path, func(t *testing.T) {
			recorder := httptest.NewRecorder()
			request := httptest.NewRequest(http.MethodGet, tt.path, nil)
			handler.ServeHTTP(recorder, request)

			if recorder.Code != tt.status {
				t.Errorf("status = %d, want %d", recorder.Code, tt.status)
			}
			if got := recorder.Header().Get("Content-Type"); !strings.Contains(got, tt.contentType) {
				t.Errorf("Content-Type = %q, want %q", got, tt.contentType)
			}
			if tt.contains != "" {
				if body := recorder.Body.String(); !strings.Contains(body, tt.contains) {
					t.Errorf("response body does not contain %q", tt.contains)
				}
			}
		})
	}
}

func TestHandlerRejectsUnsupportedMethods(t *testing.T) {
	handler := newHandler()
	for _, method := range []string{http.MethodPost, http.MethodPut, http.MethodDelete} {
		for _, path := range []string{"/", "/static/style.css"} {
			t.Run(method+" "+path, func(t *testing.T) {
				recorder := httptest.NewRecorder()
				handler.ServeHTTP(recorder, httptest.NewRequest(method, path, nil))
				if recorder.Code != http.StatusMethodNotAllowed {
					t.Errorf("status = %d, want %d", recorder.Code, http.StatusMethodNotAllowed)
				}
				if got := recorder.Header().Get("Allow"); got != "GET, HEAD" {
					t.Errorf("Allow = %q, want %q", got, "GET, HEAD")
				}
			})
		}
	}
}

func TestHandlerHEAD(t *testing.T) {
	handler := newHandler()
	for _, path := range []string{"/", "/static/style.css", "/static/app.mjs"} {
		t.Run(path, func(t *testing.T) {
			recorder := httptest.NewRecorder()
			handler.ServeHTTP(recorder, httptest.NewRequest(http.MethodHead, path, nil))
			if recorder.Code != http.StatusOK {
				t.Errorf("status = %d, want %d", recorder.Code, http.StatusOK)
			}
			if recorder.Body.Len() != 0 {
				t.Errorf("HEAD response contains %d bytes", recorder.Body.Len())
			}
			if recorder.Header().Get("Content-Type") == "" {
				t.Error("HEAD response missing Content-Type")
			}
		})
	}
}
