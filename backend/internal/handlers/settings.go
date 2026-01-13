package handlers

import (
	"net/http"

	"railway-dispatcher/internal/database"
	"railway-dispatcher/internal/models"

	"github.com/gin-gonic/gin"
)

func GetSettings(c *gin.Context) {
	var settings models.Settings
	if err := database.DB.First(&settings).Error; err != nil {
		settings = models.Settings{
			MaxWagons:     100,
			MaxSpeed:      400,
			MaxRecurCount: 20,
		}
		database.DB.Create(&settings)
	}
	c.JSON(http.StatusOK, settings)
}

func UpdateSettings(c *gin.Context) {
	var settings models.Settings
	if err := database.DB.First(&settings).Error; err != nil {
		settings = models.Settings{ID: 1}
		database.DB.Create(&settings)
	}

	var req models.Settings
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Неверные данные"})
		return
	}

	if req.MaxWagons > 0 {
		settings.MaxWagons = req.MaxWagons
	}
	if req.MaxSpeed > 0 {
		settings.MaxSpeed = req.MaxSpeed
	}
	if req.MaxRecurCount > 0 {
		settings.MaxRecurCount = req.MaxRecurCount
	}

	database.DB.Save(&settings)
	c.JSON(http.StatusOK, settings)
}

func GetSettingsValue() models.Settings {
	var settings models.Settings
	if err := database.DB.First(&settings).Error; err != nil {
		return models.Settings{
			MaxWagons:     100,
			MaxSpeed:      400,
			MaxRecurCount: 20,
		}
	}
	return settings
}
