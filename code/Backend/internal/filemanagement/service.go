package filemanagement

import (
	config "backend/internal/db-config"
	file_upload "backend/internal/fileupload"
	models "backend/pkg/model"
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"log"
	"mime/multipart"
	"strings"
	"time"

	"github.com/aws/aws-sdk-go/aws"
	"github.com/aws/aws-sdk-go/service/s3"
	"gorm.io/gorm"
)

var (
	ErrNotFound          = errors.New("requested resource not found")
	ErrUnauthorized      = errors.New("you do not have permission to perform this action")
	ErrClassroomNotFound = errors.New("classroom not found")
	ErrAssignmentNotFound = errors.New("assignment not found")
)

// FileService handles business logic for file uploads, deduplication, S3 storage, assignments, and permissions
type FileService struct {
	db *gorm.DB
}

// NewFileService creates a new FileService instance
func NewFileService() *FileService {
	svc := &FileService{}
	defer func() {
		_ = recover()
	}()
	svc.db = config.GetDB()
	return svc
}

func (s *FileService) getDB() *gorm.DB {
	if s.db != nil {
		return s.db
	}
	s.db = config.GetDB()
	return s.db
}

// UploadClassFile handles teacher/material uploads with validation, scanning, and SHA-256 deduplication
func (s *FileService) UploadClassFile(user models.User, classroomID string, category, description string, fileHeader *multipart.FileHeader) (*models.FileRecord, error) {
	// 1. Verify Classroom exists
	var classroom models.Classroom
	if err := s.getDB().Where("id = ?", classroomID).First(&classroom).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrClassroomNotFound
		}
		return nil, err
	}

	// 2. Verify Teacher / Owner Permission
	if !CanUploadMaterial(user, classroom) {
		return nil, fmt.Errorf("%w: only teachers or classroom owners may upload classroom study materials", ErrUnauthorized)
	}

	// 3. Validate Category
	if category == "" {
		category = CategoryStudyMaterial
	}
	if !IsCategoryValid(category) || category == CategoryAssignmentSub {
		return nil, errors.New("invalid category for classroom material")
	}

	// 4. Read File Bytes & Header
	file, err := fileHeader.Open()
	if err != nil {
		return nil, fmt.Errorf("failed to open uploaded file: %w", err)
	}
	defer file.Close()

	content, err := io.ReadAll(file)
	if err != nil {
		return nil, fmt.Errorf("failed to read file content: %w", err)
	}

	// Read first 512 bytes for sniffing/magic bytes
	headerBytes := content[:min(len(content), 512)]

	// 5. Validate File format, size, extensions, magic bytes
	cleanName, verifiedMime, err := ValidateFile(fileHeader.Filename, int64(len(content)), headerBytes, GetMaxFileSize())
	if err != nil {
		return nil, err
	}

	// 6. Malware & Safety Scan
	scanStatus, err := ScanFile(content, cleanName)
	if err != nil {
		return nil, err
	}

	// 7. Calculate SHA-256 for Deduplication
	hash := sha256.Sum256(content)
	hashHex := hex.EncodeToString(hash[:])
	fileSize := int64(len(content))

	// 8. Transactional S3 Deduplication & DB Persistence
	var fileRecord models.FileRecord

	err = s.getDB().Transaction(func(tx *gorm.DB) error {
		var storedFile models.StoredFile
		findErr := tx.Where("sha256_hash = ? AND size_bytes = ?", hashHex, fileSize).First(&storedFile).Error

		if findErr == nil {
			// Duplicate content detected! Reuse existing physical file in S3
			log.Printf("[DEDUPLICATION] Content with hash %s already exists in S3 (Key: %s). Reusing storage.", hashHex, storedFile.StorageKey)
			if err := tx.Model(&storedFile).Update("ref_count", storedFile.RefCount+1).Error; err != nil {
				return err
			}
		} else if errors.Is(findErr, gorm.ErrRecordNotFound) {
			// New unique file: upload to AWS S3
			svc, bucket, err := file_upload.GetS3Config()
			if err != nil {
				return fmt.Errorf("failed to initialize AWS S3 session: %w", err)
			}

			storageKey := fmt.Sprintf("classroom-files/%s/%s_%s", classroomID, hashHex[:16], cleanName)

			_, putErr := svc.PutObject(&s3.PutObjectInput{
				Bucket:               aws.String(bucket),
				Key:                  aws.String(storageKey),
				Body:                 bytes.NewReader(content),
				ContentType:          aws.String(verifiedMime),
				ServerSideEncryption: aws.String("AES256"),
			})
			if putErr != nil {
				return fmt.Errorf("AWS S3 PutObject failed: %w", putErr)
			}

			storedFile = models.StoredFile{
				SHA256Hash: hashHex,
				StorageKey: storageKey,
				SizeBytes:  fileSize,
				MimeType:   verifiedMime,
				ScanStatus: scanStatus,
				RefCount:   1,
				CreatedAt:  time.Now(),
				UpdatedAt:  time.Now(),
			}
			if err := tx.Create(&storedFile).Error; err != nil {
				return err
			}
		} else {
			return findErr
		}

		// Create logical file record
		fileRecord = models.FileRecord{
			StoredFileID: storedFile.ID,
			ClassroomID:  classroomID,
			UserID:       user.ID,
			FileName:     cleanName,
			Category:     category,
			Description:  description,
			Role:         "teacher",
			Version:      1,
			IsActive:     true,
			CreatedAt:    time.Now(),
			UpdatedAt:    time.Now(),
		}

		return tx.Create(&fileRecord).Error
	})

	if err != nil {
		return nil, err
	}

	// Preload StoredFile and User for response
	s.getDB().Preload("StoredFile").Preload("User").First(&fileRecord, "id = ?", fileRecord.ID)
	return &fileRecord, nil
}

// CreateAssignment allows a teacher to create an assignment inside a classroom
func (s *FileService) CreateAssignment(user models.User, classroomID string, title, description string, dueDate time.Time, maxScore int) (*models.Assignment, error) {
	var classroom models.Classroom
	if err := s.getDB().Where("id = ?", classroomID).First(&classroom).Error; err != nil {
		return nil, ErrClassroomNotFound
	}

	if !CanCreateAssignment(user, classroom) {
		return nil, fmt.Errorf("%w: only teachers or classroom owners may create assignments", ErrUnauthorized)
	}

	if strings.TrimSpace(title) == "" {
		return nil, errors.New("assignment title is required")
	}

	if maxScore <= 0 {
		maxScore = 100
	}

	assignment := models.Assignment{
		ClassroomID: classroomID,
		UserID:      user.ID,
		Title:       title,
		Description: description,
		DueDate:     dueDate,
		MaxScore:    maxScore,
		CreatedAt:   time.Now(),
		UpdatedAt:   time.Now(),
	}

	if err := s.getDB().Create(&assignment).Error; err != nil {
		return nil, err
	}

	return &assignment, nil
}

// SubmitAssignment allows a student to upload/update an assignment submission
func (s *FileService) SubmitAssignment(user models.User, assignmentID string, notes string, fileHeader *multipart.FileHeader) (*models.AssignmentSubmission, error) {
	var assignment models.Assignment
	if err := s.getDB().Preload("Classroom").Where("id = ?", assignmentID).First(&assignment).Error; err != nil {
		return nil, ErrAssignmentNotFound
	}

	if !CanSubmitAssignment(user, assignment.Classroom) {
		return nil, fmt.Errorf("%w: class teachers cannot submit to their own assignments", ErrUnauthorized)
	}

	// Read file content
	file, err := fileHeader.Open()
	if err != nil {
		return nil, fmt.Errorf("failed to open uploaded file: %w", err)
	}
	defer file.Close()

	content, err := io.ReadAll(file)
	if err != nil {
		return nil, fmt.Errorf("failed to read submission content: %w", err)
	}

	headerBytes := content[:min(len(content), 512)]

	// Validate submission (respects submission max size limit)
	cleanName, verifiedMime, err := ValidateFile(fileHeader.Filename, int64(len(content)), headerBytes, GetMaxSubmissionFileSize())
	if err != nil {
		return nil, err
	}

	// Security scan
	scanStatus, err := ScanFile(content, cleanName)
	if err != nil {
		return nil, err
	}

	// Compute hash for deduplication
	hash := sha256.Sum256(content)
	hashHex := hex.EncodeToString(hash[:])
	fileSize := int64(len(content))

	status := "submitted"
	if !assignment.DueDate.IsZero() && time.Now().After(assignment.DueDate) {
		status = "late"
	}

	var submission models.AssignmentSubmission

	err = s.getDB().Transaction(func(tx *gorm.DB) error {
		var storedFile models.StoredFile
		findErr := tx.Where("sha256_hash = ? AND size_bytes = ?", hashHex, fileSize).First(&storedFile).Error

		if findErr == nil {
			log.Printf("[DEDUPLICATION] Submission content with hash %s already exists in S3. Reusing storage.", hashHex)
			if err := tx.Model(&storedFile).Update("ref_count", storedFile.RefCount+1).Error; err != nil {
				return err
			}
		} else if errors.Is(findErr, gorm.ErrRecordNotFound) {
			svc, bucket, err := file_upload.GetS3Config()
			if err != nil {
				return fmt.Errorf("failed to initialize AWS S3 session: %w", err)
			}

			storageKey := fmt.Sprintf("submissions/%s/%s/%s_%s", assignmentID, user.ID, hashHex[:16], cleanName)

			_, putErr := svc.PutObject(&s3.PutObjectInput{
				Bucket:               aws.String(bucket),
				Key:                  aws.String(storageKey),
				Body:                 bytes.NewReader(content),
				ContentType:          aws.String(verifiedMime),
				ServerSideEncryption: aws.String("AES256"),
			})
			if putErr != nil {
				return fmt.Errorf("AWS S3 PutObject failed: %w", putErr)
			}

			storedFile = models.StoredFile{
				SHA256Hash: hashHex,
				StorageKey: storageKey,
				SizeBytes:  fileSize,
				MimeType:   verifiedMime,
				ScanStatus: scanStatus,
				RefCount:   1,
				CreatedAt:  time.Now(),
				UpdatedAt:  time.Now(),
			}
			if err := tx.Create(&storedFile).Error; err != nil {
				return err
			}
		} else {
			return findErr
		}

		// Check for existing submission by this student
		var existingSubmission models.AssignmentSubmission
		hasExisting := tx.Where("assignment_id = ? AND user_id = ?", assignmentID, user.ID).First(&existingSubmission).Error == nil

		version := 1
		if hasExisting {
			version = existingSubmission.Version + 1
		}

		// Create file record for submission
		fileRecord := models.FileRecord{
			StoredFileID: storedFile.ID,
			ClassroomID:  assignment.ClassroomID,
			AssignmentID: &assignmentID,
			UserID:       user.ID,
			FileName:     cleanName,
			Category:     CategoryAssignmentSub,
			Description:  fmt.Sprintf("Submission v%d for assignment %s", version, assignment.Title),
			Role:         "student",
			Version:      version,
			IsActive:     true,
			CreatedAt:    time.Now(),
			UpdatedAt:    time.Now(),
		}
		if err := tx.Create(&fileRecord).Error; err != nil {
			return err
		}

		if hasExisting {
			// Update submission record to latest version
			existingSubmission.FileRecordID = fileRecord.ID
			existingSubmission.SubmissionNotes = notes
			existingSubmission.Version = version
			existingSubmission.Status = status
			existingSubmission.UpdatedAt = time.Now()
			if err := tx.Save(&existingSubmission).Error; err != nil {
				return err
			}
			submission = existingSubmission
		} else {
			// Create first submission
			submission = models.AssignmentSubmission{
				AssignmentID:    assignmentID,
				UserID:          user.ID,
				FileRecordID:    fileRecord.ID,
				SubmissionNotes: notes,
				Version:         1,
				Status:          status,
				SubmittedAt:     time.Now(),
				UpdatedAt:       time.Now(),
			}
			if err := tx.Create(&submission).Error; err != nil {
				return err
			}
		}

		return nil
	})

	if err != nil {
		return nil, err
	}

	s.getDB().Preload("FileRecord").Preload("FileRecord.StoredFile").Preload("User").First(&submission, "id = ?", submission.ID)
	return &submission, nil
}

// GetDownloadURL generates an authorized, secure short-lived presigned GET URL for a file
func (s *FileService) GetDownloadURL(user models.User, fileRecordID string) (string, string, error) {
	var fileRecord models.FileRecord
	if err := s.getDB().Preload("StoredFile").Preload("Classroom").First(&fileRecord, "id = ?", fileRecordID).Error; err != nil {
		return "", "", ErrNotFound
	}

	// Verify scan safety
	if fileRecord.StoredFile.ScanStatus == ScanStatusRejected {
		return "", "", ErrFileScanRejected
	}
	if fileRecord.StoredFile.ScanStatus == ScanStatusPendingScan {
		return "", "", ErrFileScanPending
	}

	// Verify download permissions
	var submission *models.AssignmentSubmission
	if fileRecord.Category == CategoryAssignmentSub {
		var sub models.AssignmentSubmission
		if err := s.getDB().Where("file_record_id = ?", fileRecord.ID).First(&sub).Error; err == nil {
			submission = &sub
		}
	}

	if !CanDownloadFile(user, fileRecord, fileRecord.Classroom, submission) {
		return "", "", fmt.Errorf("%w: you are not authorized to download this file", ErrUnauthorized)
	}

	svc, bucket, err := file_upload.GetS3Config()
	if err != nil {
		return "", "", fmt.Errorf("failed to initialize AWS S3 session: %w", err)
	}

	// Generate 15-minute presigned GET URL with Content-Disposition attachment header
	disposition := fmt.Sprintf("attachment; filename=\"%s\"", fileRecord.FileName)
	getReq, _ := svc.GetObjectRequest(&s3.GetObjectInput{
		Bucket:                     aws.String(bucket),
		Key:                        aws.String(fileRecord.StoredFile.StorageKey),
		ResponseContentDisposition: aws.String(disposition),
	})

	downloadURL, err := getReq.Presign(15 * time.Minute)
	if err != nil {
		return "", "", fmt.Errorf("failed to sign download request: %w", err)
	}

	return downloadURL, fileRecord.FileName, nil
}

// DeleteFile deletes a file record and cleans up S3 storage if no other records reference the physical file
func (s *FileService) DeleteFile(user models.User, fileRecordID string) error {
	var fileRecord models.FileRecord
	if err := s.getDB().Preload("StoredFile").Preload("Classroom").First(&fileRecord, "id = ?", fileRecordID).Error; err != nil {
		return ErrNotFound
	}

	if !CanDeleteFile(user, fileRecord, fileRecord.Classroom) {
		return fmt.Errorf("%w: you do not have permission to delete this file", ErrUnauthorized)
	}

	return s.getDB().Transaction(func(tx *gorm.DB) error {
		// Delete logical file record
		if err := tx.Delete(&fileRecord).Error; err != nil {
			return err
		}

		// Decrement RefCount on StoredFile
		var storedFile models.StoredFile
		if err := tx.First(&storedFile, "id = ?", fileRecord.StoredFileID).Error; err != nil {
			return nil
		}

		newRefCount := storedFile.RefCount - 1
		if newRefCount <= 0 {
			// No more references: safe to permanently remove physical file from S3 and DB
			log.Printf("[CLEANUP] RefCount reached 0 for %s. Deleting physical object from S3.", storedFile.StorageKey)
			svc, bucket, err := file_upload.GetS3Config()
			if err == nil {
				_, _ = svc.DeleteObject(&s3.DeleteObjectInput{
					Bucket: aws.String(bucket),
					Key:    aws.String(storedFile.StorageKey),
				})
			}
			return tx.Delete(&storedFile).Error
		}

		return tx.Model(&storedFile).Update("ref_count", newRefCount).Error
	})
}

// ListClassFiles retrieves all active materials for a classroom, optionally filtered by category
func (s *FileService) ListClassFiles(classroomID, category string) ([]models.FileRecord, error) {
	var files []models.FileRecord
	query := s.getDB().Preload("StoredFile").Preload("User").Where("classroom_id = ? AND category != ?", classroomID, CategoryAssignmentSub)

	if category != "" && category != "all" {
		query = query.Where("category = ?", category)
	}

	if err := query.Order("created_at desc").Find(&files).Error; err != nil {
		return nil, err
	}
	return files, nil
}

// ListAssignments returns all assignments in a classroom
func (s *FileService) ListAssignments(classroomID string) ([]models.Assignment, error) {
	var assignments []models.Assignment
	if err := s.getDB().Preload("User").Preload("Resources").Preload("Resources.StoredFile").
		Where("classroom_id = ?", classroomID).Order("due_date asc, created_at desc").Find(&assignments).Error; err != nil {
		return nil, err
	}
	return assignments, nil
}

// GetAssignmentSubmissions retrieves submissions for an assignment
// - If user is Teacher/Owner: returns all student submissions
// - If user is Student: returns only their own submission history
func (s *FileService) GetAssignmentSubmissions(user models.User, assignmentID string) ([]models.AssignmentSubmission, error) {
	var assignment models.Assignment
	if err := s.getDB().Preload("Classroom").Where("id = ?", assignmentID).First(&assignment).Error; err != nil {
		return nil, ErrAssignmentNotFound
	}

	var submissions []models.AssignmentSubmission
	query := s.getDB().Preload("User").Preload("FileRecord").Preload("FileRecord.StoredFile").Where("assignment_id = ?", assignmentID)

	if !IsClassTeacher(user, assignment.Classroom) {
		// Student can only see their own submission
		query = query.Where("user_id = ?", user.ID)
	}

	if err := query.Order("submitted_at desc").Find(&submissions).Error; err != nil {
		return nil, err
	}
	return submissions, nil
}

// GetClassroomDetails fetches complete classroom information including creator
func (s *FileService) GetClassroomDetails(classroomID string) (*models.Classroom, error) {
	if classroomID == "" || classroomID == "undefined" || classroomID == "null" {
		return nil, ErrClassroomNotFound
	}

	var classroom models.Classroom
	if err := s.getDB().Where("id = ?", classroomID).First(&classroom).Error; err != nil {
		return nil, ErrClassroomNotFound
	}

	// Safely retrieve creator details if UserID is present
	if classroom.UserID != "" {
		_ = s.getDB().Where("id = ?", classroom.UserID).First(&classroom.User).Error
	}

	return &classroom, nil
}
