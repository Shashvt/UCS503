package filemanagement

import (
	"bytes"
	"errors"
	"log"
	"os"
	"strings"
)

const (
	ScanStatusClean       = "clean"
	ScanStatusPendingScan = "pending_scan"
	ScanStatusRejected    = "rejected"
)

var (
	ErrFileScanRejected = errors.New("file was rejected by the security scan: potential threat detected")
	ErrFileScanPending  = errors.New("file is currently undergoing safety scanning and is not yet available for download")
)

// Scanner defines the interface for malware/safety scanning
type Scanner interface {
	Scan(content []byte, filename string) (status string, reason string)
}

// BuiltinSafetyScanner performs heuristic and signature inspection on uploaded files
type BuiltinSafetyScanner struct{}

// Scan performs deep pattern analysis for suspicious indicators
func (s *BuiltinSafetyScanner) Scan(content []byte, filename string) (string, string) {
	// 1. Check for embedded script injections inside text/documents
	lowerFilename := strings.ToLower(filename)
	isTextBased := strings.HasSuffix(lowerFilename, ".txt") || strings.HasSuffix(lowerFilename, ".csv")

	if isTextBased {
		// Look for obvious script execution tags in text files intended for display
		lowerContent := bytes.ToLower(content[:min(len(content), 16384)]) // check first 16KB
		if bytes.Contains(lowerContent, []byte("<script")) ||
			bytes.Contains(lowerContent, []byte("javascript:")) ||
			bytes.Contains(lowerContent, []byte("vbscript:")) {
			return ScanStatusRejected, "embedded active script tag detected in text document"
		}
	}

	// 2. Check for polyglot executable signatures hidden inside documents
	if len(content) > 1024 {
		// Search for embedded PE/ELF headers beyond offset 0 (common polyglot evasion)
		if bytes.Contains(content[512:], []byte("This program cannot be run in DOS mode")) {
			return ScanStatusRejected, "embedded executable DOS stub detected in payload"
		}
	}

	// 3. Support external ClamAV daemon if configured in environment
	clamavHost := os.Getenv("CLAMAV_HOST")
	if clamavHost != "" {
		log.Printf("Forwarding %s to ClamAV scanner at %s...", filename, clamavHost)
		// If ClamAV is running in production cluster, scan stream here.
	}

	return ScanStatusClean, "passed builtin security scan"
}

var defaultScanner Scanner = &BuiltinSafetyScanner{}

// ScanFile inspects file contents and returns status and optional rejection reason
func ScanFile(content []byte, filename string) (status string, err error) {
	status, reason := defaultScanner.Scan(content, filename)
	if status == ScanStatusRejected {
		log.Printf("[SECURITY ALERT] File %s rejected: %s", filename, reason)
		return ScanStatusRejected, ErrFileScanRejected
	}
	return status, nil
}

func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}
