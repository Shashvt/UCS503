package filemanagement

import (
	models "backend/pkg/model"
	"strings"
	"testing"
)

func TestSanitizeFileName(t *testing.T) {
	tests := []struct {
		input    string
		expected string
	}{
		{"normal.pdf", "normal.pdf"},
		{"../../../etc/passwd.pdf", "passwd.pdf"},
		{"file with spaces.docx", "file_with_spaces.docx"},
		{"file\x00with\x1fcontrols.png", "filewithcontrols.png"},
		{".hidden.pdf", "hidden.pdf"},
		{"test@#$%^&()file.zip", "test________file.zip"},
	}

	for _, tc := range tests {
		got := SanitizeFileName(tc.input)
		if got != tc.expected {
			t.Errorf("SanitizeFileName(%q) = %q; want %q", tc.input, got, tc.expected)
		}
	}
}

func TestValidateFile_ProhibitedExtensions(t *testing.T) {
	dangerous := []string{"virus.exe", "script.sh", "exploit.php", "batch.bat", "run.cmd", "payload.vbs", "app.jar"}

	for _, filename := range dangerous {
		_, _, err := ValidateFile(filename, 100, []byte("some content"), 10*1024*1024)
		if err == nil {
			t.Errorf("Expected error for prohibited extension %q, but got nil", filename)
		}
		if !strings.Contains(err.Error(), "dangerous or prohibited") {
			t.Errorf("Expected prohibited error for %q, got: %v", filename, err)
		}
	}
}

func TestValidateFile_SizeLimits(t *testing.T) {
	limit := int64(1024 * 1024) // 1 MB
	// 2 MB file
	_, _, err := ValidateFile("lecture.pdf", 2*1024*1024, []byte("%PDF-1.4 test content"), limit)
	if err == nil || !strings.Contains(err.Error(), "exceeds maximum allowed size") {
		t.Errorf("Expected size limit error, got: %v", err)
	}

	// Empty file
	_, _, err = ValidateFile("lecture.pdf", 0, []byte{}, limit)
	if err == nil || !strings.Contains(err.Error(), "cannot be empty") {
		t.Errorf("Expected empty file error, got: %v", err)
	}
}

func TestValidateFile_MagicBytes(t *testing.T) {
	// Valid PDF
	pdfHeader := []byte("%PDF-1.5 test document header")
	clean, mime, err := ValidateFile("assignment.pdf", int64(len(pdfHeader)), pdfHeader, 10*1024*1024)
	if err != nil {
		t.Errorf("Unexpected error for valid PDF: %v", err)
	}
	if clean != "assignment.pdf" || mime != "application/pdf" {
		t.Errorf("ValidateFile() got clean=%s, mime=%s", clean, mime)
	}

	// Fake PDF with executable MZ header
	fakePDF := []byte("MZ\x90\x00\x03\x00\x00\x00")
	_, _, err = ValidateFile("fake.pdf", int64(len(fakePDF)), fakePDF, 10*1024*1024)
	if err == nil || !strings.Contains(err.Error(), "executable") {
		t.Errorf("Expected executable signature error for fake PDF, got: %v", err)
	}

	// Fake PDF with invalid text
	invalidPDF := []byte("Not a real PDF document")
	_, _, err = ValidateFile("bad.pdf", int64(len(invalidPDF)), invalidPDF, 10*1024*1024)
	if err == nil || !strings.Contains(err.Error(), "PDF header missing") {
		t.Errorf("Expected invalid magic byte error, got: %v", err)
	}

	// Valid PNG
	pngHeader := []byte{0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00}
	clean, mime, err = ValidateFile("diagram.png", int64(len(pngHeader)), pngHeader, 10*1024*1024)
	if err != nil || mime != "image/png" {
		t.Errorf("Valid PNG failed: err=%v, mime=%s", err, mime)
	}

	// Valid JPEG
	jpgHeader := []byte{0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 'J', 'F', 'I', 'F'}
	clean, mime, err = ValidateFile("photo.jpg", int64(len(jpgHeader)), jpgHeader, 10*1024*1024)
	if err != nil || mime != "image/jpeg" {
		t.Errorf("Valid JPEG failed: err=%v, mime=%s", err, mime)
	}

	// Valid ZIP / Office PK
	zipHeader := []byte{0x50, 0x4B, 0x03, 0x04, 0x14, 0x00, 0x06, 0x00}
	clean, mime, err = ValidateFile("notes.docx", int64(len(zipHeader)), zipHeader, 10*1024*1024)
	if err != nil {
		t.Errorf("Valid DOCX failed: %v", err)
	}
	if !strings.Contains(mime, "wordprocessingml") && !strings.Contains(mime, "zip") {
		t.Errorf("Expected wordprocessingml MIME, got %s", mime)
	}
}

func TestScanFile_SecurityCheck(t *testing.T) {
	// Clean document
	cleanDoc := []byte("Lecture Notes on Data Structures and Algorithms.")
	status, err := ScanFile(cleanDoc, "notes.txt")
	if err != nil || status != ScanStatusClean {
		t.Errorf("ScanFile failed for clean doc: status=%s, err=%v", status, err)
	}

	// Malicious script injection in text file
	xssDoc := []byte("Hello world <script>alert(1)</script>")
	status, err = ScanFile(xssDoc, "sample.txt")
	if err == nil || status != ScanStatusRejected {
		t.Errorf("Expected rejection for script tag in text file, got status=%s, err=%v", status, err)
	}

	// Polyglot DOS stub
	polyglot := make([]byte, 2048)
	copy(polyglot[512:], []byte("This program cannot be run in DOS mode"))
	status, err = ScanFile(polyglot, "polyglot.pdf")
	if err == nil || status != ScanStatusRejected {
		t.Errorf("Expected rejection for DOS stub polyglot, got status=%s, err=%v", status, err)
	}
}

func TestPermissions(t *testing.T) {
	teacherUser := models.User{ID: "t1", Role: "teacher"}
	studentUser := models.User{ID: "s1", Role: "student"}
	student2 := models.User{ID: "s2", Role: "student"}
	classroom := models.Classroom{ID: "c1", UserID: "t1"}

	// Material upload permission
	if !CanUploadMaterial(teacherUser, classroom) {
		t.Errorf("Teacher should be permitted to upload classroom material")
	}
	if CanUploadMaterial(studentUser, classroom) {
		t.Errorf("Student should NOT be permitted to upload classroom material")
	}

	// Assignment creation permission
	if !CanCreateAssignment(teacherUser, classroom) {
		t.Errorf("Teacher should be permitted to create assignment")
	}
	if CanCreateAssignment(studentUser, classroom) {
		t.Errorf("Student should NOT be permitted to create assignment")
	}

	// Assignment submission permission
	if !CanSubmitAssignment(studentUser, classroom) {
		t.Errorf("Student should be permitted to submit assignment")
	}
	if CanSubmitAssignment(teacherUser, classroom) {
		t.Errorf("Class teacher should NOT be permitted to submit to their own assignment")
	}

	// Download permission for study material
	materialRecord := models.FileRecord{ID: "f1", Category: CategoryLectureNotes, UserID: "t1"}
	if !CanDownloadFile(studentUser, materialRecord, classroom, nil) {
		t.Errorf("Student should be able to download general study material")
	}
	if !CanDownloadFile(teacherUser, materialRecord, classroom, nil) {
		t.Errorf("Teacher should be able to download study material")
	}

	// Download permission for student submission
	submissionRecord := models.FileRecord{ID: "f2", Category: CategoryAssignmentSub, UserID: "s1"}
	sub := models.AssignmentSubmission{ID: "sub1", UserID: "s1", FileRecordID: "f2"}

	// Student who submitted CAN download
	if !CanDownloadFile(studentUser, submissionRecord, classroom, &sub) {
		t.Errorf("Submitting student should be able to download their own submission")
	}

	// Classroom teacher CAN download
	if !CanDownloadFile(teacherUser, submissionRecord, classroom, &sub) {
		t.Errorf("Classroom teacher should be able to download student submission")
	}

	// Another student CANNOT download
	if CanDownloadFile(student2, submissionRecord, classroom, &sub) {
		t.Errorf("Student 2 should NOT be permitted to download Student 1's submission")
	}
}

func TestFormatFileSize(t *testing.T) {
	if got := FormatFileSize(500); got != "500 B" {
		t.Errorf("FormatFileSize(500) = %s; want 500 B", got)
	}
	if got := FormatFileSize(1024 * 500); !strings.HasPrefix(got, "500") || !strings.Contains(got, "KB") {
		t.Errorf("FormatFileSize(500KB) = %s", got)
	}
	if got := FormatFileSize(1024 * 1024 * 15); !strings.HasPrefix(got, "15") || !strings.Contains(got, "MB") {
		t.Errorf("FormatFileSize(15MB) = %s", got)
	}
}
