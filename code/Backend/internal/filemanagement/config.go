package filemanagement

import (
	"os"
	"strconv"
	"strings"
)

// AllowedFileCategory defines valid file categories in CSP
const (
	CategoryLectureNotes       = "lecture_notes"
	CategoryStudyMaterial      = "study_material"
	CategorySyllabus           = "syllabus"
	CategoryAssignmentQuestion = "assignment_question"
	CategoryAssignmentSub      = "assignment_submission"
	CategoryGeneralResource    = "general_resource"
)

// Default limits in bytes
const (
	DefaultMaxFileSizeMb           = 50 // 50MB for general educational resources
	DefaultMaxSubmissionFileSizeMb = 25 // 25MB for student submissions
)

// GetMaxFileSize returns the maximum permitted file size in bytes for classroom study materials
func GetMaxFileSize() int64 {
	if val := os.Getenv("MAX_FILE_SIZE_MB"); val != "" {
		if mb, err := strconv.ParseInt(val, 10, 64); err == nil && mb > 0 {
			return mb * 1024 * 1024
		}
	}
	return DefaultMaxFileSizeMb * 1024 * 1024
}

// GetMaxSubmissionFileSize returns the maximum permitted file size in bytes for student submissions
func GetMaxSubmissionFileSize() int64 {
	if val := os.Getenv("MAX_SUBMISSION_FILE_SIZE_MB"); val != "" {
		if mb, err := strconv.ParseInt(val, 10, 64); err == nil && mb > 0 {
			return mb * 1024 * 1024
		}
	}
	return DefaultMaxSubmissionFileSizeMb * 1024 * 1024
}

// AllowedExtensionsMap maps allowed file extensions to their canonical MIME types
var AllowedExtensionsMap = map[string][]string{
	".pdf":  {"application/pdf"},
	".docx": {"application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/zip", "application/octet-stream"},
	".doc":  {"application/msword", "application/octet-stream"},
	".pptx": {"application/vnd.openxmlformats-officedocument.presentationml.presentation", "application/zip", "application/octet-stream"},
	".ppt":  {"application/vnd.ms-powerpoint", "application/octet-stream"},
	".xlsx": {"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/zip", "application/octet-stream"},
	".xls":  {"application/vnd.ms-excel", "application/octet-stream"},
	".txt":  {"text/plain"},
	".csv":  {"text/csv", "text/plain", "application/csv"},
	".jpg":  {"image/jpeg"},
	".jpeg": {"image/jpeg"},
	".png":  {"image/png"},
	".webp": {"image/webp"},
	".zip":  {"application/zip", "application/x-zip-compressed", "application/octet-stream"},
}

// ProhibitedExtensions contains file extensions that are executable, scripting, or dangerous
var ProhibitedExtensions = map[string]bool{
	".exe":   true,
	".dll":   true,
	".bat":   true,
	".cmd":   true,
	".sh":    true,
	".bash":  true,
	".zsh":   true,
	".vbs":   true,
	".js":    true,
	".mjs":   true,
	".py":    true,
	".pyw":   true,
	".php":   true,
	".phtml": true,
	".pl":    true,
	".cgi":   true,
	".jar":   true,
	".war":   true,
	".ear":   true,
	".com":   true,
	".scr":   true,
	".msi":   true,
	".bin":   true,
	".elf":   true,
	".iso":   true,
	".dmg":   true,
	".apk":   true,
	".html":  true,
	".htm":   true,
	".xhtml": true,
	".svg":   true, // Potential SVG-based XSS injection vector
}

// IsCategoryValid validates that the given category string is known
func IsCategoryValid(cat string) bool {
	switch strings.ToLower(cat) {
	case CategoryLectureNotes, CategoryStudyMaterial, CategorySyllabus,
		CategoryAssignmentQuestion, CategoryAssignmentSub, CategoryGeneralResource:
		return true
	default:
		return false
	}
}
