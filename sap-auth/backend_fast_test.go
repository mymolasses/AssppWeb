package main

import (
	"io"
	"net/http"
	"strings"
	"testing"

	"github.com/majd/ipatool/v2/internal/store"
	apphttp "github.com/majd/ipatool/v2/pkg/http"
)

func TestIsDirectBypassRejectsStructuredCommerceRequests(t *testing.T) {
	entReq := apphttp.Request{
		URL:     "https://p25-buy.itunes.apple.com/WebObjects/MZFinance.woa/wa/ent/download?guid=AABBCCDDEEFF",
		Method:  http.MethodPost,
		Payload: &apphttp.XMLPayload{Content: map[string]any{"guid": "AABBCCDDEEFF", "salableAdamId": "582007913"}},
	}
	if store.IsDirectBypass("api", entReq) {
		t.Fatal("XMLPayload ent/download POST must never bypass AMS emulator")
	}

	catalogPost := apphttp.Request{
		URL:    "https://uclient-api.itunes.apple.com/WebObjects/MZStorePlatform.woa/wa/lookup",
		Method: http.MethodPost,
	}
	if store.IsDirectBypass("api", catalogPost) {
		t.Fatal("POST requests must not bypass AMS emulator")
	}

	catalogGet := apphttp.Request{
		URL:    "https://uclient-api.itunes.apple.com/WebObjects/MZStorePlatform.woa/wa/lookup",
		Method: http.MethodGet,
	}
	if !store.IsDirectBypass("api", catalogGet) {
		t.Fatal("bodyless public catalog GET should use direct bypass")
	}
}

func TestCachedBagFetchSkipsStorefrontScopedAndSetCookieResponses(t *testing.T) {
	calls := 0
	makeResp := func(body string, withCookie bool) *http.Response {
		calls++
		hdr := http.Header{}
		if withCookie {
			hdr.Add("Set-Cookie", "s=1; Path=/")
		}
		return &http.Response{
			StatusCode: http.StatusOK,
			Header:     hdr,
			Body:       io.NopCloser(strings.NewReader(body)),
		}
	}

	scopedReq, _ := http.NewRequest(http.MethodGet, "https://init.itunes.apple.com/bag.xml?ix=6", nil)
	scopedReq.Header.Set("X-Apple-Store-Front", "143441-1,29")
	_, _ = store.CachedBagFetch(scopedReq, func() (*http.Response, error) { return makeResp("us", false), nil })
	_, _ = store.CachedBagFetch(scopedReq, func() (*http.Response, error) { return makeResp("us2", false), nil })
	if calls != 2 {
		t.Fatalf("storefront-scoped bag requests must not be cached, got %d calls", calls)
	}

	unscopedReq, _ := http.NewRequest(http.MethodGet, "https://init.itunes.apple.com/bag.xml?guid=TESTGUID1234", nil)
	_, _ = store.CachedBagFetch(unscopedReq, func() (*http.Response, error) { return makeResp("cookie-bag", true), nil })
	_, _ = store.CachedBagFetch(unscopedReq, func() (*http.Response, error) { return makeResp("clean-bag", false), nil })
	_, _ = store.CachedBagFetch(unscopedReq, func() (*http.Response, error) { return makeResp("should-hit-cache", false), nil })
	if calls != 4 {
		t.Fatalf("expected 4 total fetches (2 scoped + 1 cookie-bearing + 1 cached), got %d", calls)
	}
}
