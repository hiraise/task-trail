package apitest

import (
	"context"
	"net/http"
	"net/http/httptest"
	"net/url"
)

// Stream opens a real streaming request with the current session cookies. The caller controls its
// lifetime with ctx and reads a bounded number of frames from the response body.
func (s *Server) Stream(ctx context.Context, path string) (*http.Request, *http.Response, error) {
	s.t.Helper()
	ts := httptest.NewTLSServer(s.engine)
	s.t.Cleanup(ts.Close)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, ts.URL+path, nil)
	if err != nil {
		return nil, nil, err
	}
	base, err := url.Parse(BaseURL + path)
	if err != nil {
		return nil, nil, err
	}
	for _, cookie := range s.Jar.Cookies(base) {
		req.AddCookie(cookie)
	}
	res, err := ts.Client().Do(req)
	if err != nil {
		return req, nil, err
	}
	s.t.Cleanup(func() { _ = res.Body.Close() })
	return req, res, nil
}
