package routes

import (
	"backend/internal/auth"
	"backend/internal/classroom"
	fetchrequests "backend/internal/fetch-requests"
	"backend/internal/filemanagement"
	file_upload "backend/internal/fileupload"
	middleware "backend/internal/middlewares"

	"github.com/gin-gonic/gin"
)

func Routes(r *gin.Engine) {
	apiRouter := r.Group("/api/v1")
	r.POST("/signup", auth.SignUp)
	r.POST("/signin", auth.SignIn)

	fileHandler := filemanagement.NewFileHandler()

	// Endpoints accessible with optional auth (viewing classroom info, materials, assignments)
	optionalGroup := apiRouter.Group("")
	optionalGroup.Use(middleware.OptionalAuthMiddleware())
	{
		optionalGroup.GET("/classroom/:id", fileHandler.GetClassroomDetailsHandler)
		optionalGroup.GET("/classes/:id", fileHandler.GetClassroomDetailsHandler)
		optionalGroup.GET("/classroom/:id/files", fileHandler.ListClassFilesHandler)
		optionalGroup.GET("/classes/:id/files", fileHandler.ListClassFilesHandler)
		optionalGroup.GET("/classroom/:id/assignments", fileHandler.ListAssignmentsHandler)
		optionalGroup.GET("/classes/:id/assignments", fileHandler.ListAssignmentsHandler)
		optionalGroup.GET("/file-limits", fileHandler.GetUploadLimitsHandler)
	}

	// Strictly authenticated endpoints
	authGroup := apiRouter.Group("")
	authGroup.Use(middleware.AuthMiddleware())
	{
		// Existing Endpoints (Fully Preserved)
		authGroup.POST("/file-upload", file_upload.FileUpload)
		authGroup.POST("/previous-year-upload", file_upload.PreviousYearUpload)
		authGroup.POST("/upload-book", file_upload.BookRequest)
		authGroup.POST("/view-notes", fetchrequests.FetchNotes)
		authGroup.POST("/view-pyqs", fetchrequests.FetchPYQS)
		authGroup.POST("/create-class", classroom.CreateClass)
		authGroup.GET("/fetch-class", classroom.FetchClassForUser)
		authGroup.POST("/fetch-class-subject", classroom.FetchClassBySubject)
		authGroup.POST("/fetch-subjects-notes", fetchrequests.FetchSubjectsForNotes)
		authGroup.POST("/fetch-subjects-pyqs", fetchrequests.FetchSubjectsForPapers)
		authGroup.POST("/fetch-subjects-class", fetchrequests.FetchSubjectsForClasses)
		authGroup.GET("/view-books", fetchrequests.ViewBooks)

		// Protected File Management Actions
		authGroup.POST("/classroom/:id/files", fileHandler.UploadClassFileHandler)
		authGroup.POST("/classes/:id/files", fileHandler.UploadClassFileHandler)
		authGroup.GET("/files/:fileId/download", fileHandler.GetDownloadURLHandler)
		authGroup.DELETE("/files/:fileId", fileHandler.DeleteFileHandler)

		// Protected Assignment & Submission Actions
		authGroup.POST("/classroom/:id/assignments", fileHandler.CreateAssignmentHandler)
		authGroup.POST("/classes/:id/assignments", fileHandler.CreateAssignmentHandler)
		authGroup.POST("/assignments/:assignmentId/submit", fileHandler.SubmitAssignmentHandler)
		authGroup.GET("/assignments/:assignmentId/submissions", fileHandler.GetAssignmentSubmissionsHandler)
	}
}
