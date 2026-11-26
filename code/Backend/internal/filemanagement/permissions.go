package filemanagement

import (
	models "backend/pkg/model"
	"strings"
)

// IsClassTeacher returns true if the user has the teacher role or is the creator/owner of the classroom
func IsClassTeacher(user models.User, classroom models.Classroom) bool {
	if strings.EqualFold(user.Role, "teacher") {
		return true
	}
	if classroom.UserID != "" && user.ID == classroom.UserID {
		return true
	}
	return false
}

// CanUploadMaterial checks if the user is authorized to upload educational materials to the classroom
func CanUploadMaterial(user models.User, classroom models.Classroom) bool {
	// Only teachers or classroom creators may upload class materials
	return IsClassTeacher(user, classroom)
}

// CanCreateAssignment checks if the user can create assignments in the classroom
func CanCreateAssignment(user models.User, classroom models.Classroom) bool {
	return IsClassTeacher(user, classroom)
}

// CanSubmitAssignment checks if the user can submit an assignment
func CanSubmitAssignment(user models.User, classroom models.Classroom) bool {
	// Any authenticated user who is NOT the teacher/owner of this class can submit assignments
	return user.ID != classroom.UserID
}

// CanDeleteFile checks if the user is authorized to delete a file record
func CanDeleteFile(user models.User, fileRecord models.FileRecord, classroom models.Classroom) bool {
	// The uploader can delete their file, or the classroom teacher can manage/delete it
	if user.ID == fileRecord.UserID {
		return true
	}
	if IsClassTeacher(user, classroom) {
		return true
	}
	return false
}

// CanDownloadFile checks if the user is authorized to download the given file
func CanDownloadFile(user models.User, fileRecord models.FileRecord, classroom models.Classroom, submission *models.AssignmentSubmission) bool {
	// If it's a student submission, only the submitting student or the classroom teacher can download it
	if fileRecord.Category == CategoryAssignmentSub {
		if fileRecord.UserID == user.ID {
			return true
		}
		if IsClassTeacher(user, classroom) {
			return true
		}
		if submission != nil && submission.UserID == user.ID {
			return true
		}
		return false
	}

	// For general educational materials, any authenticated user can download
	return true
}

// CanViewSubmissions checks if the user can view all submissions for an assignment
func CanViewSubmissions(user models.User, classroom models.Classroom) bool {
	return IsClassTeacher(user, classroom)
}
