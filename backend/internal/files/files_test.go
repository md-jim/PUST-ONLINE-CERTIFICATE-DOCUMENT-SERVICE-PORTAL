package files

import "testing"

func TestValidateContentMagicBytesAndLimits(t *testing.T) {
	max := int64(2 * 1024 * 1024)

	pdf := []byte("%PDF-1.4\n%test")
	mime, err := ValidateContent("transcript.pdf", pdf, max)
	if err != nil || mime != "application/pdf" {
		t.Fatalf("expected valid pdf, got mime=%q err=%v", mime, err)
	}

	jpg := []byte{0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10}
	mime, err = ValidateContent("id.jpg", jpg, max)
	if err != nil || mime != "image/jpeg" {
		t.Fatalf("expected valid jpg, got mime=%q err=%v", mime, err)
	}

	png := []byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 0, 0, 0, 1}
	mime, err = ValidateContent("doc.png", png, max)
	if err != nil || mime != "image/png" {
		t.Fatalf("expected valid png, got mime=%q err=%v", mime, err)
	}

	// Spoofed extension (.pdf containing text)
	if _, err := ValidateContent("fake.pdf", []byte("not really a pdf"), max); err == nil {
		t.Fatal("expected spoofed pdf to fail")
	}

	// Unsupported extension
	if _, err := ValidateContent("script.exe", []byte("MZ"), max); err == nil {
		t.Fatal("expected exe to fail")
	}

	// Empty file
	if _, err := ValidateContent("empty.pdf", nil, max); err == nil {
		t.Fatal("expected empty file to fail")
	}

	// Oversized
	if _, err := ValidateContent("big.pdf", pdf, 5); err == nil {
		t.Fatal("expected oversized file to fail")
	}
}
