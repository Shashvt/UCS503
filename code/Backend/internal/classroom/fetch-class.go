package classroom

import (
	config "backend/internal/db-config"
	middleware "backend/internal/middlewares"
	models "backend/pkg/model"

	"github.com/gin-gonic/gin"
)

func FetchClassForUser(c *gin.Context) {
	// Get the user ID from the cookie or Authorization token
	userID := middleware.ExtractUserID(c)
	if userID == "" {
		c.JSON(401, gin.H{"error": "User not authenticated"})
		return
	}

	db := config.GetDB()

	// Create a slice to store the classrooms
	var classrooms []models.Classroom
	result := db.Where("user_id = ?", userID).Find(&classrooms)

	if result.Error != nil {
		c.JSON(500, gin.H{"error": "Failed to fetch classrooms"})
		return
	}

	c.JSON(200, gin.H{"classrooms": classrooms})
}

func FetchClassBySubject(c *gin.Context){
	// Retrieve from body in JSON
	var requestBody struct {
		Subject string `json:"subject"`
		Stream  string `json:"stream"`
		Year    int    `json:"year"`
	}

	if err := c.ShouldBindJSON(&requestBody); err != nil {
		c.JSON(400, gin.H{"error": "Invalid request"})
		return
	}

	db := config.GetDB()

	// Query classrooms filtered by subject, and optionally stream and year
	query := db.Where("subject = ?", requestBody.Subject)
	if requestBody.Stream != "" && requestBody.Stream != "undefined" && requestBody.Stream != "null" {
		query = query.Where("stream = ?", requestBody.Stream)
	}
	if requestBody.Year > 0 {
		query = query.Where("year = ?", requestBody.Year)
	}

	var classrooms []models.Classroom
	result := query.Find(&classrooms)

	if result.Error != nil {
		c.JSON(500, gin.H{"error": "Failed to fetch classrooms"})
		return
	}

	c.JSON(200, gin.H{"classrooms": classrooms})
}