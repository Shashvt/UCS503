package filemanagement

import (
	models "backend/pkg/model"
	"errors"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
)

type FileHandler struct {
	service *FileService
}

// NewFileHandler initializes the HTTP handlers for file management
func NewFileHandler() *FileHandler {
	return &FileHandler{service: NewFileService()}
}

func getAuthenticatedUser(c *gin.Context) (models.User, bool) {
	val, exists := c.Get("user")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized: user session not found"})
		return models.User{}, false
	}
	user, ok := val.(models.User)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid user context"})
		return models.User{}, false
	}
	return user, true
}

// GetClassroomDetailsHandler returns classroom info and creator details
func (h *FileHandler) GetClassroomDetailsHandler(c *gin.Context) {
	classID := c.Param("id")
	if classID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Classroom ID is required"})
		return
	}

	classroom, err := h.service.GetClassroomDetails(classID)
	if err != nil {
		if errors.Is(err, ErrClassroomNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Classroom not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	user, _ := getAuthenticatedUser(c)
	isTeacher := IsClassTeacher(user, *classroom)

	c.JSON(http.StatusOK, gin.H{
		"classroom": gin.H{
			"id":          classroom.ID,
			"ID":          classroom.ID,
			"name":        classroom.Name,
			"Name":        classroom.Name,
			"stream":      classroom.Stream,
			"Stream":      classroom.Stream,
			"subject":     classroom.Subject,
			"Subject":     classroom.Subject,
			"year":        classroom.Year,
			"Year":        classroom.Year,
			"url":         classroom.URL,
			"URL":         classroom.URL,
			"createdDate": classroom.CreatedDate,
			"CreatedDate": classroom.CreatedDate,
			"teacher": gin.H{
				"id":    classroom.User.ID,
				"ID":    classroom.User.ID,
				"name":  classroom.User.Name,
				"Name":  classroom.User.Name,
				"email": classroom.User.Email,
				"Email": classroom.User.Email,
			},
			"isTeacher": isTeacher,
		},
	})
}

// UploadClassFileHandler allows teachers to upload lecture notes and study materials
func (h *FileHandler) UploadClassFileHandler(c *gin.Context) {
	user, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	classID := c.Param("id")
	if classID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Classroom ID is required"})
		return
	}

	category := c.PostForm("category")
	description := c.PostForm("description")

	fileHeader, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File is required"})
		return
	}

	fileRecord, err := h.service.UploadClassFile(user, classID, category, description, fileHeader)
	if err != nil {
		if errors.Is(err, ErrUnauthorized) {
			c.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
			return
		}
		if errors.Is(err, ErrFileTooLarge) || errors.Is(err, ErrProhibitedExt) ||
			errors.Is(err, ErrUnsupportedExt) || errors.Is(err, ErrMimeMismatch) ||
			errors.Is(err, ErrInvalidMagicBytes) || errors.Is(err, ErrDangerousSignature) ||
			errors.Is(err, ErrFileScanRejected) {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "File uploaded successfully",
		"file":    formatFileRecordResponse(*fileRecord),
	})
}

// ListClassFilesHandler lists files in a classroom, with optional category filter
func (h *FileHandler) ListClassFilesHandler(c *gin.Context) {
	classID := c.Param("id")
	category := c.Query("category")

	files, err := h.service.ListClassFiles(classID, category)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	formatted := make([]gin.H, len(files))
	for i, f := range files {
		formatted[i] = formatFileRecordResponse(f)
	}

	c.JSON(http.StatusOK, gin.H{
		"files": formatted,
		"count": len(formatted),
	})
}

// GetDownloadURLHandler generates an authorized, temporary presigned download URL
func (h *FileHandler) GetDownloadURLHandler(c *gin.Context) {
	user, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	fileID := c.Param("fileId")
	if fileID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File ID is required"})
		return
	}

	url, filename, err := h.service.GetDownloadURL(user, fileID)
	if err != nil {
		if errors.Is(err, ErrUnauthorized) {
			c.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
			return
		}
		if errors.Is(err, ErrNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "File not found"})
			return
		}
		if errors.Is(err, ErrFileScanRejected) || errors.Is(err, ErrFileScanPending) {
			c.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"downloadUrl": url,
		"fileName":    filename,
		"expiresIn":   "15 minutes",
	})
}

// DeleteFileHandler deletes a file record and frees physical storage if unreferenced
func (h *FileHandler) DeleteFileHandler(c *gin.Context) {
	user, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	fileID := c.Param("fileId")
	if fileID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File ID is required"})
		return
	}

	if err := h.service.DeleteFile(user, fileID); err != nil {
		if errors.Is(err, ErrUnauthorized) {
			c.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
			return
		}
		if errors.Is(err, ErrNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "File not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "File deleted successfully"})
}

// CreateAssignmentHandler allows teachers to create assignments
func (h *FileHandler) CreateAssignmentHandler(c *gin.Context) {
	user, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	classID := c.Param("id")
	var req struct {
		Title       string `json:"title" binding:"required"`
		Description string `json:"description"`
		DueDate     string `json:"dueDate"` // ISO string
		MaxScore    int    `json:"maxScore"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var parsedDueDate time.Time
	if req.DueDate != "" {
		if t, err := time.Parse(time.RFC3339, req.DueDate); err == nil {
			parsedDueDate = t
		} else if t, err := time.Parse("2006-01-02", req.DueDate); err == nil {
			parsedDueDate = t
		}
	}

	assignment, err := h.service.CreateAssignment(user, classID, req.Title, req.Description, parsedDueDate, req.MaxScore)
	if err != nil {
		if errors.Is(err, ErrUnauthorized) {
			c.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
			return
		}
		if errors.Is(err, ErrClassroomNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Classroom not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message":    "Assignment created successfully",
		"assignment": formatAssignmentResponse(*assignment),
	})
}

// ListAssignmentsHandler lists all assignments for a classroom
func (h *FileHandler) ListAssignmentsHandler(c *gin.Context) {
	classID := c.Param("id")
	assignments, err := h.service.ListAssignments(classID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	formatted := make([]gin.H, len(assignments))
	for i, a := range assignments {
		formatted[i] = formatAssignmentResponse(a)
	}

	c.JSON(http.StatusOK, gin.H{
		"assignments": formatted,
		"count":       len(formatted),
	})
}

// SubmitAssignmentHandler handles student assignment uploads with validation and deduplication
func (h *FileHandler) SubmitAssignmentHandler(c *gin.Context) {
	user, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	assignmentID := c.Param("assignmentId")
	notes := c.PostForm("notes")

	fileHeader, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Submission file is required"})
		return
	}

	submission, err := h.service.SubmitAssignment(user, assignmentID, notes, fileHeader)
	if err != nil {
		if errors.Is(err, ErrUnauthorized) {
			c.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
			return
		}
		if errors.Is(err, ErrAssignmentNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Assignment not found"})
			return
		}
		if errors.Is(err, ErrFileTooLarge) || errors.Is(err, ErrProhibitedExt) ||
			errors.Is(err, ErrUnsupportedExt) || errors.Is(err, ErrMimeMismatch) ||
			errors.Is(err, ErrInvalidMagicBytes) || errors.Is(err, ErrDangerousSignature) ||
			errors.Is(err, ErrFileScanRejected) {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":    "Assignment submitted successfully",
		"submission": formatSubmissionResponse(*submission),
	})
}

// GetAssignmentSubmissionsHandler returns submissions
// Teachers see all student submissions; Students see only their own submission & history
func (h *FileHandler) GetAssignmentSubmissionsHandler(c *gin.Context) {
	user, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	assignmentID := c.Param("assignmentId")
	submissions, err := h.service.GetAssignmentSubmissions(user, assignmentID)
	if err != nil {
		if errors.Is(err, ErrAssignmentNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Assignment not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	formatted := make([]gin.H, len(submissions))
	for i, s := range submissions {
		formatted[i] = formatSubmissionResponse(s)
	}

	c.JSON(http.StatusOK, gin.H{
		"submissions": formatted,
		"count":       len(formatted),
	})
}

// GetUploadLimitsHandler returns the server's configured upload limits and permitted formats
func (h *FileHandler) GetUploadLimitsHandler(c *gin.Context) {
	var allowed []string
	for ext := range AllowedExtensionsMap {
		allowed = append(allowed, ext)
	}

	c.JSON(http.StatusOK, gin.H{
		"maxFileSizeBytes":           GetMaxFileSize(),
		"maxFileSizeMb":              GetMaxFileSize() / (1024 * 1024),
		"maxSubmissionFileSizeBytes": GetMaxSubmissionFileSize(),
		"maxSubmissionFileSizeMb":    GetMaxSubmissionFileSize() / (1024 * 1024),
		"allowedExtensions":          allowed,
		"categories": []gin.H{
			{"id": CategoryLectureNotes, "name": "Lecture Notes"},
			{"id": CategoryStudyMaterial, "name": "Study Material"},
			{"id": CategorySyllabus, "name": "Syllabus"},
			{"id": CategoryAssignmentQuestion, "name": "Assignment Question"},
			{"id": CategoryGeneralResource, "name": "General Resource"},
		},
	})
}

// FormatFileSize helper to return human readable string
func FormatFileSize(bytes int64) string {
	const unit = 1024
	if bytes < unit {
		return strconv.FormatInt(bytes, 10) + " B"
	}
	div, exp := int64(unit), 0
	for n := bytes / unit; n >= unit; n /= unit {
		div *= unit
		exp++
	}
	return strconv.FormatFloat(float64(bytes)/float64(div), 'f', 1, 64) + " " + string("KMGTPE"[exp]) + "B"
}

// Format helpers supporting dual key casing (camelCase and PascalCase)
func formatFileRecordResponse(f models.FileRecord) gin.H {
	return gin.H{
		"id":           f.ID,
		"ID":           f.ID,
		"storedFileId": f.StoredFileID,
		"StoredFileID": f.StoredFileID,
		"storedFile": gin.H{
			"id":         f.StoredFile.ID,
			"ID":         f.StoredFile.ID,
			"sha256Hash": f.StoredFile.SHA256Hash,
			"SHA256Hash": f.StoredFile.SHA256Hash,
			"storageKey": f.StoredFile.StorageKey,
			"StorageKey": f.StoredFile.StorageKey,
			"sizeBytes":  f.StoredFile.SizeBytes,
			"SizeBytes":  f.StoredFile.SizeBytes,
			"mimeType":   f.StoredFile.MimeType,
			"MimeType":   f.StoredFile.MimeType,
			"scanStatus": f.StoredFile.ScanStatus,
			"ScanStatus": f.StoredFile.ScanStatus,
			"refCount":   f.StoredFile.RefCount,
			"RefCount":   f.StoredFile.RefCount,
			"createdAt":  f.StoredFile.CreatedAt,
			"CreatedAt":  f.StoredFile.CreatedAt,
		},
		"StoredFile": gin.H{
			"id":         f.StoredFile.ID,
			"ID":         f.StoredFile.ID,
			"sha256Hash": f.StoredFile.SHA256Hash,
			"SHA256Hash": f.StoredFile.SHA256Hash,
			"storageKey": f.StoredFile.StorageKey,
			"StorageKey": f.StoredFile.StorageKey,
			"sizeBytes":  f.StoredFile.SizeBytes,
			"SizeBytes":  f.StoredFile.SizeBytes,
			"mimeType":   f.StoredFile.MimeType,
			"MimeType":   f.StoredFile.MimeType,
			"scanStatus": f.StoredFile.ScanStatus,
			"ScanStatus": f.StoredFile.ScanStatus,
			"refCount":   f.StoredFile.RefCount,
			"RefCount":   f.StoredFile.RefCount,
			"createdAt":  f.StoredFile.CreatedAt,
			"CreatedAt":  f.StoredFile.CreatedAt,
		},
		"classroomId":  f.ClassroomID,
		"ClassroomID":  f.ClassroomID,
		"assignmentId": f.AssignmentID,
		"AssignmentID": f.AssignmentID,
		"userId":       f.UserID,
		"UserID":       f.UserID,
		"user": gin.H{
			"id":    f.User.ID,
			"ID":    f.User.ID,
			"name":  f.User.Name,
			"Name":  f.User.Name,
			"email": f.User.Email,
			"Email": f.User.Email,
			"role":  f.User.Role,
			"Role":  f.User.Role,
		},
		"User": gin.H{
			"id":    f.User.ID,
			"ID":    f.User.ID,
			"name":  f.User.Name,
			"Name":  f.User.Name,
			"email": f.User.Email,
			"Email": f.User.Email,
			"role":  f.User.Role,
			"Role":  f.User.Role,
		},
		"fileName":    f.FileName,
		"FileName":    f.FileName,
		"category":    f.Category,
		"Category":    f.Category,
		"description": f.Description,
		"Description": f.Description,
		"role":        f.Role,
		"Role":        f.Role,
		"version":     f.Version,
		"Version":     f.Version,
		"isActive":    f.IsActive,
		"IsActive":    f.IsActive,
		"createdAt":   f.CreatedAt,
		"CreatedAt":   f.CreatedAt,
		"updatedAt":   f.UpdatedAt,
		"UpdatedAt":   f.UpdatedAt,
	}
}

func formatAssignmentResponse(a models.Assignment) gin.H {
	return gin.H{
		"id":          a.ID,
		"ID":          a.ID,
		"classroomId": a.ClassroomID,
		"ClassroomID": a.ClassroomID,
		"userId":      a.UserID,
		"UserID":      a.UserID,
		"user": gin.H{
			"id":    a.User.ID,
			"ID":    a.User.ID,
			"name":  a.User.Name,
			"Name":  a.User.Name,
			"email": a.User.Email,
			"Email": a.User.Email,
		},
		"User": gin.H{
			"id":    a.User.ID,
			"ID":    a.User.ID,
			"name":  a.User.Name,
			"Name":  a.User.Name,
			"email": a.User.Email,
			"Email": a.User.Email,
		},
		"title":       a.Title,
		"Title":       a.Title,
		"description": a.Description,
		"Description": a.Description,
		"dueDate":     a.DueDate,
		"DueDate":     a.DueDate,
		"maxScore":    a.MaxScore,
		"MaxScore":    a.MaxScore,
		"createdAt":   a.CreatedAt,
		"CreatedAt":   a.CreatedAt,
		"updatedAt":   a.UpdatedAt,
		"UpdatedAt":   a.UpdatedAt,
	}
}

func formatSubmissionResponse(s models.AssignmentSubmission) gin.H {
	var fileRecordGin gin.H
	if s.FileRecord.ID != "" {
		fileRecordGin = formatFileRecordResponse(s.FileRecord)
	}
	return gin.H{
		"id":              s.ID,
		"ID":              s.ID,
		"assignmentId":    s.AssignmentID,
		"AssignmentID":    s.AssignmentID,
		"userId":          s.UserID,
		"UserID":          s.UserID,
		"user": gin.H{
			"id":    s.User.ID,
			"ID":    s.User.ID,
			"name":  s.User.Name,
			"Name":  s.User.Name,
			"email": s.User.Email,
			"Email": s.User.Email,
		},
		"User": gin.H{
			"id":    s.User.ID,
			"ID":    s.User.ID,
			"name":  s.User.Name,
			"Name":  s.User.Name,
			"email": s.User.Email,
			"Email": s.User.Email,
		},
		"fileRecordId":    s.FileRecordID,
		"FileRecordID":    s.FileRecordID,
		"fileRecord":      fileRecordGin,
		"FileRecord":      fileRecordGin,
		"submissionNotes": s.SubmissionNotes,
		"SubmissionNotes": s.SubmissionNotes,
		"version":         s.Version,
		"Version":         s.Version,
		"status":          s.Status,
		"Status":          s.Status,
		"submittedAt":     s.SubmittedAt,
		"SubmittedAt":     s.SubmittedAt,
		"updatedAt":       s.UpdatedAt,
		"UpdatedAt":       s.UpdatedAt,
	}
}
