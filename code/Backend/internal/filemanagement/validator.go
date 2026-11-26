package filemanagement

import (
	"bytes"
	"errors"
	"fmt"
	"net/http"
	"path/filepath"
	"regexp"
	"strings"
	"unicode"
)

var (
	ErrFileTooLarge       = errors.New("file exceeds maximum allowed size")
	ErrProhibitedExt      = errors.New("file extension is dangerous or prohibited")
	ErrUnsupportedExt     = errors.New("file extension is not supported")
	ErrMimeMismatch       = errors.New("file content does not match its declared extension")
	ErrInvalidMagicBytes  = errors.New("file signature or magic bytes are invalid")
	ErrDangerousSignature = errors.New("file contains an executable or script signature")
	ErrEmptyFile          = errors.New("file cannot be empty")
)

// SanitizeFileName cleans the original filename to prevent path traversal, control character injection, and invalid characters
func SanitizeFileName(rawName string) string {
	// Strip any path elements
	clean := filepath.Base(rawName)

	// Remove any null bytes or control characters
	var b strings.Builder
	for _, r := range clean {
		if unicode.IsControl(r) {
			continue
		}
		// Allow alphanumeric, dots, underscores, dashes, and spaces
		if unicode.IsLetter(r) || unicode.IsDigit(r) || r == '.' || r == '_' || r == '-' || r == ' ' {
			b.WriteRune(r)
		} else {
			b.WriteRune('_')
		}
	}
	clean = strings.TrimSpace(b.String())

	// Normalize spaces
	spaceRegex := regexp.MustCompile(`\s+`)
	clean = spaceRegex.ReplaceAllString(clean, "_")

	// Avoid hidden files or empty names
	clean = strings.TrimLeft(clean, ".")
	if clean == "" {
		clean = "unnamed_file"
	}

	// Limit length to 150 characters while preserving extension
	if len(clean) > 150 {
		ext := filepath.Ext(clean)
		base := clean[:150-len(ext)]
		clean = base + ext
	}

	return clean
}

// ValidateFile inspects the file name, size, header bytes, and content for safety and format integrity
func ValidateFile(filename string, size int64, headerBytes []byte, maxAllowedSize int64) (cleanName string, verifiedMime string, err error) {
	if size <= 0 {
		return "", "", ErrEmptyFile
	}

	if size > maxAllowedSize {
		return "", "", fmt.Errorf("%w: max %d MB allowed, received %.2f MB", ErrFileTooLarge, maxAllowedSize/(1024*1024), float64(size)/(1024*1024))
	}

	cleanName = SanitizeFileName(filename)
	ext := strings.ToLower(filepath.Ext(cleanName))
	if ext == "" {
		return "", "", errors.New("file must have a valid extension")
	}

	// Check prohibited extensions
	if ProhibitedExtensions[ext] {
		return "", "", fmt.Errorf("%w: '%s' is not allowed for security reasons", ErrProhibitedExt, ext)
	}

	// Check permitted extensions
	expectedMimes, allowed := AllowedExtensionsMap[ext]
	if !allowed {
		return "", "", fmt.Errorf("%w: '%s'. Permitted formats: PDF, DOCX, DOC, PPTX, PPT, XLSX, XLS, TXT, CSV, JPG, PNG, WEBP, ZIP", ErrUnsupportedExt, ext)
	}

	// Inspect magic bytes & dangerous signatures
	if err := checkDangerousMagicSignatures(headerBytes); err != nil {
		return "", "", err
	}

	// Verify magic bytes for known formats
	if err := verifyMagicBytesForExtension(ext, headerBytes); err != nil {
		return "", "", err
	}

	// Sniff MIME type using standard library http.DetectContentType
	sniffedMime := http.DetectContentType(headerBytes)
	verifiedMime = sniffedMime

	// Ensure sniffed MIME matches expected family
	if !isMimeCompatible(ext, sniffedMime, expectedMimes) {
		// If sniffed is generic octet-stream and magic bytes matched (e.g. zip-based docx/pptx), use canonical
		if strings.HasPrefix(sniffedMime, "application/octet-stream") || strings.HasPrefix(sniffedMime, "application/zip") {
			verifiedMime = expectedMimes[0]
		} else {
			return "", "", fmt.Errorf("%w: detected '%s' for '%s' extension", ErrMimeMismatch, sniffedMime, ext)
		}
	} else {
		// Use canonical MIME for office formats to maintain consistent headers
		verifiedMime = expectedMimes[0]
	}

	return cleanName, verifiedMime, nil
}

// checkDangerousMagicSignatures detects executable/binary headers regardless of filename extension
func checkDangerousMagicSignatures(header []byte) error {
	if len(header) < 2 {
		return nil
	}

	// Windows PE Executable ("MZ")
	if header[0] == 0x4D && header[1] == 0x5A {
		return fmt.Errorf("%w: Windows executable (MZ header) detected", ErrDangerousSignature)
	}

	// Linux ELF Binary
	if len(header) >= 4 && header[0] == 0x7F && header[1] == 'E' && header[2] == 'L' && header[3] == 'F' {
		return fmt.Errorf("%w: Linux ELF binary detected", ErrDangerousSignature)
	}

	// Shell script hashbang ("#!")
	if header[0] == '#' && header[1] == '!' {
		return fmt.Errorf("%w: Script hashbang detected", ErrDangerousSignature)
	}

	// Java class file (0xCAFEBABE)
	if len(header) >= 4 && header[0] == 0xCA && header[1] == 0xFE && header[2] == 0xBA && header[3] == 0xBE {
		return fmt.Errorf("%w: Java class binary detected", ErrDangerousSignature)
	}

	return nil
}

// verifyMagicBytesForExtension validates magic bytes for expected format
func verifyMagicBytesForExtension(ext string, header []byte) error {
	if len(header) < 4 {
		return ErrInvalidMagicBytes
	}

	switch ext {
	case ".pdf":
		// PDF must start with "%PDF-"
		if !bytes.HasPrefix(header, []byte("%PDF-")) {
			return fmt.Errorf("%w: PDF header missing (expected %%PDF-)", ErrInvalidMagicBytes)
		}

	case ".png":
		// PNG: \x89PNG\r\n\x1a\n
		pngHeader := []byte{0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A}
		if len(header) < len(pngHeader) || !bytes.Equal(header[:len(pngHeader)], pngHeader) {
			return fmt.Errorf("%w: PNG signature invalid", ErrInvalidMagicBytes)
		}

	case ".jpg", ".jpeg":
		// JPEG starts with 0xFF 0xD8 0xFF
		if len(header) < 3 || header[0] != 0xFF || header[1] != 0xD8 || header[2] != 0xFF {
			return fmt.Errorf("%w: JPEG signature invalid", ErrInvalidMagicBytes)
		}

	case ".zip", ".docx", ".pptx", ".xlsx":
		// ZIP / OpenXML Office documents start with PK\x03\x04
		if len(header) < 4 || header[0] != 0x50 || header[1] != 0x4B || header[2] != 0x03 || header[3] != 0x04 {
			return fmt.Errorf("%w: ZIP / Office OpenXML signature missing (expected PK archive)", ErrInvalidMagicBytes)
		}

	case ".webp":
		// RIFF....WEBP
		if len(header) < 12 || string(header[:4]) != "RIFF" || string(header[8:12]) != "WEBP" {
			return fmt.Errorf("%w: WebP signature missing", ErrInvalidMagicBytes)
		}

	case ".doc", ".ppt", ".xls":
		// Legacy MS Office (OLE compound document): 0xD0 0xCF 0x11 0xE0
		oleHeader := []byte{0xD0, 0xCF, 0x11, 0xE0}
		if len(header) >= 4 && bytes.Equal(header[:4], oleHeader) {
			return nil
		}
		// Some may also be standard text or binary
		return nil

	case ".txt", ".csv":
		// Text files shouldn't contain null bytes in initial chunk
		if bytes.ContainsRune(header, 0x00) {
			return fmt.Errorf("%w: text/csv contains binary null bytes", ErrInvalidMagicBytes)
		}
	}

	return nil
}

// isMimeCompatible checks if the sniffed MIME type is acceptable for the extension
func isMimeCompatible(ext, sniffed string, expected []string) bool {
	for _, exp := range expected {
		if strings.EqualFold(sniffed, exp) {
			return true
		}
	}

	// Text/CSV flexibility
	if (ext == ".txt" || ext == ".csv") && strings.HasPrefix(sniffed, "text/") {
		return true
	}

	// Office OpenXML formats are often sniffed as application/zip or octet-stream
	if (ext == ".docx" || ext == ".pptx" || ext == ".xlsx" || ext == ".zip") &&
		(strings.Contains(sniffed, "zip") || strings.Contains(sniffed, "octet-stream")) {
		return true
	}

	// Legacy office formats
	if (ext == ".doc" || ext == ".ppt" || ext == ".xls") &&
		(strings.Contains(sniffed, "msword") || strings.Contains(sniffed, "powerpoint") || strings.Contains(sniffed, "excel") || strings.Contains(sniffed, "octet-stream")) {
		return true
	}

	return false
}
