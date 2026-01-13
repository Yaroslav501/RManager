package services

import (
	"errors"
	"time"

	"railway-dispatcher/internal/database"
	"railway-dispatcher/internal/models"

	"gorm.io/gorm"
)

type ScheduleValidator struct{}

func (v *ScheduleValidator) ValidateSchedule(schedule *models.Schedule) error {
	var conflicting models.Schedule
	now := time.Now()
	// Строгое неравенство: разрешаем рейсы впритык (14:00-16:00 после 12:00-14:00)
	err := database.DB.Where(
		"track_number = ? AND id != ? AND deleted_at IS NULL AND status NOT IN (?, ?) AND arrival_time > ? AND ((departure_time < ? AND arrival_time > ?) OR (departure_time < ? AND arrival_time > ?) OR (departure_time >= ? AND arrival_time <= ?))",
		schedule.TrackNumber,
		schedule.ID,
		models.StatusCompleted,
		models.StatusCancelled,
		now,
		schedule.DepartureTime, schedule.DepartureTime,
		schedule.ArrivalTime, schedule.ArrivalTime,
		schedule.DepartureTime, schedule.ArrivalTime,
	).First(&conflicting).Error

	if err == nil {
		return errors.New("коллизия: путь уже занят в указанное время")
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		return err
	}

	return nil
}

type TimeSlot struct {
	TrackNumber   int       `json:"track_number"`
	DepartureTime time.Time `json:"departure_time"`
	ArrivalTime   time.Time `json:"arrival_time"`
}

func (v *ScheduleValidator) FindAlternativeSlots(trackNumber int, duration time.Duration, nearTime time.Time) []TimeSlot {
	var slots []TimeSlot
	var schedules []models.Schedule

	database.DB.Where("track_number = ? AND deleted_at IS NULL AND status != ?", trackNumber, models.StatusCompleted).
		Order("departure_time ASC").Find(&schedules)

	now := time.Now()
	if nearTime.Before(now) {
		nearTime = now
	}

	searchStart := nearTime

	for i := 0; i <= len(schedules) && len(slots) < 3; i++ {
		var slotStart, slotEnd time.Time

		if i == 0 {
			if len(schedules) == 0 {
				slotStart = searchStart
				slotEnd = searchStart.Add(24 * time.Hour)
			} else {
				slotStart = searchStart
				slotEnd = schedules[0].DepartureTime
			}
		} else if i == len(schedules) {
			slotStart = schedules[i-1].ArrivalTime
			slotEnd = slotStart.Add(24 * time.Hour)
		} else {
			slotStart = schedules[i-1].ArrivalTime
			slotEnd = schedules[i].DepartureTime
		}

		if slotStart.Before(now) {
			slotStart = now
		}

		availableDuration := slotEnd.Sub(slotStart)
		if availableDuration >= duration {
			slots = append(slots, TimeSlot{
				TrackNumber:   trackNumber,
				DepartureTime: slotStart,
				ArrivalTime:   slotStart.Add(duration),
			})
		}
	}

	return slots
}
