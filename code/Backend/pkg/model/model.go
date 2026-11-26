package models

import (
	"time"
)

type User struct {
    ID                    string                 `gorm:"primaryKey;default:gen_random_uuid()"` // Using PostgreSQL's gen_random_uuid() for UUIDs
    Name                  string
    Password              string                 `json:"-"`
    Email                 string                 `gorm:"uniqueIndex"`
    Role                  string
    DateJoined           time.Time
    Notes                []Note                  `gorm:"foreignKey:UserID" json:"-"`
    Books                []Book                  `gorm:"foreignKey:UserID" json:"-"`
    PreviousYearQuestions []PreviousYearQuestion  `gorm:"foreignKey:UserID" json:"-"`
    Classrooms           []Classroom             `gorm:"foreignKey:UserID" json:"-"`
    FileRecords           []FileRecord           `gorm:"foreignKey:UserID" json:"-"`
    Assignments           []Assignment           `gorm:"foreignKey:UserID" json:"-"`
    AssignmentSubmissions []AssignmentSubmission `gorm:"foreignKey:UserID" json:"-"`
}

type Note struct {
    ID          string     `gorm:"primaryKey;default:gen_random_uuid()"`
    Title       string
    Description string
    Content     string
    Status      string
    Stream      string
    Subject     string
    Year        int
    UploadDate  time.Time
    UserID      string     `gorm:"index"`
    User        User       `gorm:"foreignKey:UserID;references:ID"`
}

type PreviousYearQuestion struct {
    ID         string     `gorm:"primaryKey;default:gen_random_uuid()"`
    Title      string
    Subject    string
    Stream     string
    Year       int
    DatePosted time.Time
    UserID     string     `gorm:"index"`
    Content    string
    User       User       `gorm:"foreignKey:UserID;references:ID"`
}

type Book struct {
    ID          string     `gorm:"primaryKey;default:gen_random_uuid()"`
    Title       string
    Author      string
    Description string
    Price       float64
    Image       string
    Status      string
    UserID      string     `gorm:"index"`
    User        User       `gorm:"foreignKey:UserID;references:ID"`
}

type Classroom struct {
    ID          string       `gorm:"primaryKey;default:gen_random_uuid()" json:"id"`
    Name        string       `json:"name"`
    Stream      string       `json:"stream"`
    Subject     string       `json:"subject"`
    Year        int          `json:"year"`
    URL         string       `json:"url"`
    CreatedDate time.Time    `json:"createdDate"`
    UserID      string       `gorm:"index" json:"userId"`
    User        User         `gorm:"foreignKey:UserID;references:ID" json:"user,omitempty"`
    Files       []FileRecord `gorm:"foreignKey:ClassroomID" json:"files,omitempty"`
    Assignments []Assignment `gorm:"foreignKey:ClassroomID" json:"assignments,omitempty"`
}

// StoredFile represents a physical deduplicated file stored in AWS S3.
type StoredFile struct {
    ID         string    `gorm:"primaryKey;default:gen_random_uuid()" json:"id"`
    SHA256Hash string    `gorm:"uniqueIndex;size:64;not null" json:"sha256Hash"`
    StorageKey string    `gorm:"not null" json:"storageKey"` // S3 object key
    SizeBytes  int64     `gorm:"not null" json:"sizeBytes"`
    MimeType   string    `gorm:"size:128;not null" json:"mimeType"`
    ScanStatus string    `gorm:"size:32;default:'clean'" json:"scanStatus"` // "clean", "pending_scan", "rejected"
    RefCount   int       `gorm:"default:1" json:"refCount"`               // Active references pointing to this physical file
    CreatedAt  time.Time `json:"createdAt"`
    UpdatedAt  time.Time `json:"updatedAt"`
}

// FileRecord represents a logical file reference attached to a classroom or assignment.
type FileRecord struct {
    ID           string      `gorm:"primaryKey;default:gen_random_uuid()" json:"id"`
    StoredFileID string      `gorm:"index;not null" json:"storedFileId"`
    StoredFile   StoredFile  `gorm:"foreignKey:StoredFileID;references:ID;constraint:OnDelete:CASCADE" json:"storedFile,omitempty"`
    ClassroomID  string      `gorm:"index;not null" json:"classroomId"`
    Classroom    Classroom   `gorm:"foreignKey:ClassroomID;references:ID" json:"-"`
    AssignmentID *string     `gorm:"index" json:"assignmentId,omitempty"` // Nullable: only set if attached to an assignment
    UserID       string      `gorm:"index;not null" json:"userId"` // Uploader
    User         User        `gorm:"foreignKey:UserID;references:ID" json:"user,omitempty"`
    FileName     string      `gorm:"not null" json:"fileName"` // Sanitized original file name
    Category     string      `gorm:"size:64;not null" json:"category"` // "lecture_notes", "study_material", "assignment_question", "assignment_submission", "general_resource"
    Description  string      `json:"description"`
    Role         string      `gorm:"size:32;not null" json:"role"` // "teacher" or "student"
    Version      int         `gorm:"default:1" json:"version"`
    IsActive     bool        `gorm:"default:true" json:"isActive"`
    CreatedAt    time.Time   `json:"createdAt"`
    UpdatedAt    time.Time   `json:"updatedAt"`
}

// Assignment represents an assignment created inside a Classroom by a teacher.
type Assignment struct {
    ID          string       `gorm:"primaryKey;default:gen_random_uuid()" json:"id"`
    ClassroomID string       `gorm:"index;not null" json:"classroomId"`
    Classroom   Classroom    `gorm:"foreignKey:ClassroomID;references:ID" json:"-"`
    UserID      string       `gorm:"index;not null" json:"userId"` // Teacher who created it
    User        User         `gorm:"foreignKey:UserID;references:ID" json:"user,omitempty"`
    Title       string       `gorm:"not null" json:"title"`
    Description string       `json:"description"`
    DueDate     time.Time    `json:"dueDate"`
    MaxScore    int          `gorm:"default:100" json:"maxScore"`
    Resources   []FileRecord `gorm:"foreignKey:AssignmentID" json:"resources,omitempty"`
    CreatedAt   time.Time    `json:"createdAt"`
    UpdatedAt   time.Time    `json:"updatedAt"`
}

// AssignmentSubmission represents a student's submission for an assignment.
type AssignmentSubmission struct {
    ID              string     `gorm:"primaryKey;default:gen_random_uuid()" json:"id"`
    AssignmentID    string     `gorm:"index;not null" json:"assignmentId"`
    Assignment      Assignment `gorm:"foreignKey:AssignmentID;references:ID" json:"-"`
    UserID          string     `gorm:"index;not null" json:"userId"` // Student who submitted
    User            User       `gorm:"foreignKey:UserID;references:ID" json:"user,omitempty"`
    FileRecordID    string     `gorm:"index;not null" json:"fileRecordId"`
    FileRecord      FileRecord `gorm:"foreignKey:FileRecordID;references:ID" json:"fileRecord,omitempty"`
    SubmissionNotes string     `json:"submissionNotes"`
    Version         int        `gorm:"default:1" json:"version"`
    Status          string     `gorm:"size:32;default:'submitted'" json:"status"` // "submitted", "late", "graded"
    SubmittedAt     time.Time  `json:"submittedAt"`
    UpdatedAt       time.Time  `json:"updatedAt"`
}
